package library

import (
	"context"
	"database/sql"
	"fmt"
	"path/filepath"
	"slices"
	"strings"
	"testing"

	"light-launcher/core/internal/config"
	"light-launcher/core/internal/types"
)

// scanFixture builds folders scanned folders with gamesPerFolder game folders each. Every game
// has a main launcher and a 32-bit launcher, as the scanner reports them.
func scanFixture(folders, gamesPerFolder int) []types.ScannedFolderGroup {
	groups := make([]types.ScannedFolderGroup, 0, folders)
	for f := range folders {
		root := filepath.Join("games", fmt.Sprintf("Category%02d", f))
		group := types.ScannedFolderGroup{FolderPath: root, FolderName: filepath.Base(root)}
		for g := range gamesPerFolder {
			group.Games = append(group.Games, fixtureGame(root, f, g))
		}
		groups = append(groups, group)
	}
	return groups
}

func fixtureGame(root string, folder, index int) types.GameInfo {
	name := fmt.Sprintf("Game%02d-%03d", folder, index)
	gameRoot := filepath.Join(root, name)
	exe := filepath.Join(gameRoot, name+".exe")
	exe32 := filepath.Join(gameRoot, name+"32.exe")
	return types.GameInfo{
		Name:   name,
		Path:   exe,
		Folder: gameRoot,
		Config: localConfig("scan:"+name, name, exe),
		Launchers: []types.Launcher{
			{Name: name, Path: exe, Kind: types.LauncherMain, Primary: true},
			{Name: name + "32", Path: exe32, Kind: types.LauncherMain},
		},
	}
}

func BenchmarkSyncScanned500Games(b *testing.B) {
	lib := openTestLibrary(b, Options{})
	groups := scanFixture(4, 125)
	ctx := context.Background()
	if _, err := lib.SyncScanned(ctx, groups); err != nil {
		b.Fatal(err)
	}
	b.ResetTimer()
	for range b.N {
		if _, err := lib.SyncScanned(ctx, groups); err != nil {
			b.Fatal(err)
		}
	}
}

// legacySyncScanned is the sync before the batched version: one lookup and one launcher write per
// game. It is the reference for the rows a scan must leave behind. It never stored the launchers
// of a scanned game, because the row id it passed on was always zero.
func legacySyncScanned(ctx context.Context, l *Library, groups []types.ScannedFolderGroup) (ScanSyncResult, error) {
	tx, err := l.db.BeginTx(ctx, nil)
	if err != nil {
		return ScanSyncResult{}, err
	}
	defer tx.Rollback()

	now := nowStamp()
	result := ScanSyncResult{}
	for _, group := range groups {
		scanFolder := config.CleanPath(group.FolderPath)
		scanKey := config.PathKey(scanFolder)
		seen := map[string]bool{}
		for _, game := range group.Games {
			row, ok := localRowFromGame(game, scanFolder, now)
			if !ok {
				continue
			}
			seen[row.RootKey] = true
			if ignored, err := isIgnoredTx(ctx, tx, row.RootKey, row.ExeKey, row.InstallDirKey); err != nil {
				return ScanSyncResult{}, err
			} else if ignored {
				continue
			}
			outcome, err := legacyUpsertScannedTx(ctx, tx, row)
			if err != nil {
				return ScanSyncResult{}, err
			}
			switch outcome {
			case "added":
				result.Added++
			case "adopted":
				result.Adopted++
			default:
				result.Updated++
			}
			if err := replaceLaunchersTx(ctx, tx, row.ID, game.Launchers); err != nil {
				return ScanSyncResult{}, err
			}
		}
		missing, removed, err := sweepScanFolderTx(ctx, tx, scanKey, seen, now)
		if err != nil {
			return ScanSyncResult{}, err
		}
		result.Missing += missing
		result.Removed += removed
	}
	if err := tx.Commit(); err != nil {
		return ScanSyncResult{}, err
	}
	return result, nil
}

func legacyUpsertScannedTx(ctx context.Context, tx *sql.Tx, row localRow) (string, error) {
	var id int64
	var pinned int
	err := tx.QueryRowContext(ctx,
		`select id, pinned from games where root_key = ? and source_kind = 'local'`, row.RootKey).
		Scan(&id, &pinned)
	if err == nil {
		if err := updateScannedTx(ctx, tx, id, row); err != nil {
			return "", err
		}
		return "updated", nil
	}
	if err != sql.ErrNoRows {
		return "", err
	}
	err = tx.QueryRowContext(ctx,
		`select id, pinned from games where exe_key = ? and source_kind = 'local'`, row.ExeKey).
		Scan(&id, &pinned)
	if err == nil {
		if err := updateScannedTx(ctx, tx, id, row); err != nil {
			return "", err
		}
		return "adopted", nil
	}
	if err != sql.ErrNoRows {
		return "", err
	}
	if _, err := insertScannedTx(ctx, tx, row); err != nil {
		return "", err
	}
	return "added", nil
}

// seedScanRows adds one ignored executable and one hand-added row that shares an executable with a scanned game.
func seedScanRows(t *testing.T, lib *Library, ignoredExe, handExe string) {
	t.Helper()
	ctx := context.Background()
	tx, err := lib.db.BeginTx(ctx, nil)
	if err != nil {
		t.Fatal(err)
	}
	defer tx.Rollback()
	if err := insertIgnoredTx(ctx, tx, []string{ignoredExe}, "blacklist", nowStamp()); err != nil {
		t.Fatal(err)
	}
	if _, err := upsertLocalTx(ctx, tx, localRow{
		SourceID: "config:hand", Title: "Hand", FolderPath: "hand", RootKey: "hand-root",
		ExeKey: config.PathKey(handExe), InstallDirKey: "hand-root", InstallDir: "hand",
		ExePath: handExe, Origin: "hand", LocalConfig: []byte("{}"),
	}, true); err != nil {
		t.Fatal(err)
	}
	if err := tx.Commit(); err != nil {
		t.Fatal(err)
	}
}

// gameRows lists the local rows a scan decides, without timestamps or ids.
func gameRows(t *testing.T, lib *Library) []string {
	t.Helper()
	rows, err := lib.db.QueryContext(context.Background(), `select coalesce(root_key, ''), coalesce(exe_key, ''),
		title, install_dir, exe_path, coalesce(exe_args, ''), origin, coalesce(folder_path, ''),
		coalesce(scan_folder_key, ''), pinned, missing_since is null, miss_count
		from games where source_kind = 'local' order by root_key, exe_key`)
	if err != nil {
		t.Fatal(err)
	}
	defer rows.Close()
	var out []string
	for rows.Next() {
		var root, exe, title, installDir, exePath, args, origin, folder, scanKey string
		var pinned, notMissing, misses int
		if err := rows.Scan(&root, &exe, &title, &installDir, &exePath, &args, &origin, &folder, &scanKey, &pinned, &notMissing, &misses); err != nil {
			t.Fatal(err)
		}
		out = append(out, strings.Join([]string{root, exe, title, installDir, exePath, args, origin, folder, scanKey,
			fmt.Sprint(pinned, notMissing, misses)}, "|"))
	}
	if err := rows.Err(); err != nil {
		t.Fatal(err)
	}
	return out
}

func launcherRowCount(t *testing.T, lib *Library, name string) int {
	t.Helper()
	var count int
	if err := lib.db.QueryRowContext(context.Background(),
		`select count(*) from game_launchers where name = ?`, name).Scan(&count); err != nil {
		t.Fatal(err)
	}
	return count
}

func TestSyncScannedMatchesLegacyRows(t *testing.T) {
	ctx := context.Background()
	batched := openTestLibrary(t, Options{})
	legacy := openTestLibrary(t, Options{})
	ignoredExe := filepath.Join("games", "Category01", "Game01-002", "Game01-002.exe")
	handExe := filepath.Join("games", "Category00", "Game00-000", "Game00-000.exe")
	seedScanRows(t, batched, ignoredExe, handExe)
	seedScanRows(t, legacy, ignoredExe, handExe)

	full := scanFixture(2, 5)
	renamed := scanFixture(2, 5)
	renamed[0].Games[1].Launchers[1].Name = "Renamed"
	renamed[1].Games[1].Launchers = nil
	renamed[0].Games = renamed[0].Games[:3]
	withoutSecond := []types.ScannedFolderGroup{renamed[0], {FolderPath: renamed[1].FolderPath, FolderName: renamed[1].FolderName}}
	steps := []struct {
		name   string
		groups []types.ScannedFolderGroup
		syncs  int
	}{
		{"first scan adopts and ignores", full, 1},
		{"same scan again", full, 1},
		{"changed launchers and removed games", renamed, 1},
		{"removed games swept on the second scan", renamed, 1},
		{"folder empty", withoutSecond, 2},
	}
	for _, step := range steps {
		var wantResult, gotResult ScanSyncResult
		var err error
		for range step.syncs {
			if wantResult, err = legacySyncScanned(ctx, legacy, step.groups); err != nil {
				t.Fatalf("%s: legacy sync: %v", step.name, err)
			}
			if gotResult, err = batched.SyncScanned(ctx, step.groups); err != nil {
				t.Fatalf("%s: batched sync: %v", step.name, err)
			}
		}
		if gotResult != wantResult {
			t.Fatalf("%s: result = %+v, want %+v", step.name, gotResult, wantResult)
		}
		if got, want := gameRows(t, batched), gameRows(t, legacy); !slices.Equal(got, want) {
			t.Fatalf("%s: rows differ\nbatched: %v\nlegacy:  %v", step.name, got, want)
		}
	}
	if got := launcherRowCount(t, batched, "Renamed"); got != 1 {
		t.Fatalf("renamed launcher rows = %d, want 1: the changed launcher was not stored", got)
	}
}

func TestSyncScannedStoresLaunchersOfScannedGames(t *testing.T) {
	lib := openTestLibrary(t, Options{})
	groups := scanFixture(1, 3)
	if _, err := lib.SyncScanned(context.Background(), groups); err != nil {
		t.Fatal(err)
	}
	var count int
	if err := lib.db.QueryRowContext(context.Background(), `select count(*) from game_launchers`).Scan(&count); err != nil {
		t.Fatal(err)
	}
	if count != 6 {
		t.Fatalf("launcher rows = %d, want 6 (two per game)", count)
	}
}
