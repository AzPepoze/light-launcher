package library

import (
	"context"
	"encoding/json"
	"path/filepath"
	"testing"

	"light-launcher/core/internal/config"
	"light-launcher/core/internal/types"
)

func localConfig(id, name, exe string) types.LaunchOptions {
	return types.LaunchOptions{
		ID:           id,
		Name:         name,
		LauncherPath: exe,
		GamePath:     filepath.Dir(exe),
		CustomArgs:   "-windowed",
	}
}

func TestBackfillLocalImportsOneRowPerGameFolder(t *testing.T) {
	lib := openTestLibrary(t, Options{})
	root := filepath.Join(t.TempDir(), "Harbor")
	first := localConfig("one", "Harbor", filepath.Join(root, "Harbor.exe"))
	second := localConfig("two", "Harbor Config", filepath.Join(root, "Config.exe"))
	written, err := lib.BackfillLocal(context.Background(), LocalBackfillInput{
		Configs:     []types.LaunchOptions{first, second},
		ScanFolders: []string{filepath.Dir(root)},
		Activity: []types.GameActivity{{
			GamePath: first.LauncherPath, TotalPlaytimeSeconds: 120, LastPlayedAt: 1_700_000_000,
		}},
	})
	if err != nil {
		t.Fatalf("BackfillLocal: %v", err)
	}
	if written != 1 {
		t.Fatalf("written = %d, want 1", written)
	}

	page, err := lib.List(context.Background(), Filter{Source: "manual"})
	if err != nil {
		t.Fatal(err)
	}
	if totalOf(page) != 1 {
		t.Fatalf("total = %d, want 1", totalOf(page))
	}
	game := page.Items[0]
	if game.Origin != "scan" || game.SourceKind != "local" {
		t.Errorf("origin/sourceKind = %q/%q, want scan/local", game.Origin, game.SourceKind)
	}
	if game.Pinned != 0 {
		t.Errorf("pinned = %d, want 0 for a scanned config", game.Pinned)
	}
	if game.LocalConfig == nil || game.LocalConfig.ID != "one" {
		t.Errorf("local config = %+v, want the first config", game.LocalConfig)
	}
	if game.PlaytimeS != 120 {
		t.Errorf("playtime = %d, want 120", game.PlaytimeS)
	}
	if game.FolderPath == nil || *game.FolderPath != root {
		t.Errorf("folder = %v, want %s", game.FolderPath, root)
	}
	launchers, err := lib.Launchers(context.Background(), game.ID)
	if err != nil {
		t.Fatal(err)
	}
	if len(launchers) != 2 || !launchers[0].Primary {
		t.Fatalf("launchers = %+v, want two with a primary first", launchers)
	}
}

func TestBackfillLocalIsIdempotentAndSkipsBlacklist(t *testing.T) {
	lib := openTestLibrary(t, Options{})
	root := filepath.Join(t.TempDir(), "Harbor")
	config := localConfig("one", "Harbor", filepath.Join(root, "Harbor.exe"))
	_, err := lib.BackfillLocal(context.Background(), LocalBackfillInput{
		Configs:   []types.LaunchOptions{config},
		Blacklist: []string{config.LauncherPath},
	})
	if err != nil {
		t.Fatal(err)
	}
	page, err := lib.List(context.Background(), Filter{Source: "manual"})
	if err != nil {
		t.Fatal(err)
	}
	if totalOf(page) != 0 {
		t.Fatalf("blacklisted game was imported: %d rows", totalOf(page))
	}
	if again, err := lib.BackfillLocal(context.Background(), LocalBackfillInput{Configs: []types.LaunchOptions{config}}); err != nil || again != 0 {
		t.Fatalf("second backfill = %d, %v; want 0, nil", again, err)
	}
}

func TestSyncScannedAddsUpdatesAndSweeps(t *testing.T) {
	lib := openTestLibrary(t, Options{})
	root := filepath.Join(t.TempDir(), "Library")
	gameRoot := filepath.Join(root, "Game")
	game := types.GameInfo{
		Name:   "Game",
		Path:   filepath.Join(gameRoot, "Game.exe"),
		Folder: gameRoot,
		Config: localConfig("scan", "Game", filepath.Join(gameRoot, "Game.exe")),
		Launchers: []types.Launcher{{
			Name: "Game", Path: filepath.Join(gameRoot, "Game.exe"), Kind: types.LauncherMain, Primary: true,
		}},
	}
	groups := []types.ScannedFolderGroup{{FolderPath: root, FolderName: "Library", Games: []types.GameInfo{game}}}
	result, err := lib.SyncScanned(context.Background(), groups)
	if err != nil {
		t.Fatal(err)
	}
	if result.Added != 1 {
		t.Fatalf("added = %d, want 1", result.Added)
	}
	page, err := lib.List(context.Background(), Filter{Source: "manual"})
	if err != nil {
		t.Fatal(err)
	}
	if totalOf(page) != 1 {
		t.Fatalf("total = %d, want 1", totalOf(page))
	}
	if page.Items[0].Origin != "scan" || page.Items[0].ScanFolder == nil {
		t.Errorf("row = %+v, want a scanned row with a scan folder", page.Items[0])
	}

	result, err = lib.SyncScanned(context.Background(), groups)
	if err != nil {
		t.Fatal(err)
	}
	if result.Updated != 1 || result.Added != 0 {
		t.Fatalf("second sync = %+v, want one update", result)
	}

	empty := []types.ScannedFolderGroup{{FolderPath: root, FolderName: "Library"}}
	result, err = lib.SyncScanned(context.Background(), empty)
	if err != nil {
		t.Fatal(err)
	}
	if result.Missing != 1 || result.Removed != 0 {
		t.Fatalf("first sweep = %+v, want one missing", result)
	}
	result, err = lib.SyncScanned(context.Background(), empty)
	if err != nil {
		t.Fatal(err)
	}
	if result.Removed != 1 {
		t.Fatalf("second sweep = %+v, want one removed", result)
	}
	page, err = lib.List(context.Background(), Filter{Source: "manual"})
	if err != nil {
		t.Fatal(err)
	}
	if totalOf(page) != 0 {
		t.Fatalf("swept game remains: %d rows", totalOf(page))
	}
}

func TestSweepScanFolderKeepsPinnedRows(t *testing.T) {
	lib := openTestLibrary(t, Options{})
	root := filepath.Join(t.TempDir(), "Library")
	gameRoot := filepath.Join(root, "Game")
	exe := filepath.Join(gameRoot, "Game.exe")
	config := localConfig("one", "Game", exe)
	_, err := lib.BackfillLocal(context.Background(), LocalBackfillInput{
		Configs:     []types.LaunchOptions{config},
		ScanFolders: []string{root},
	})
	if err != nil {
		t.Fatal(err)
	}
	// Editing a scanned game pins it, so a later sweep must keep it.
	if err := lib.SaveLocalConfig(context.Background(), config); err != nil {
		t.Fatal(err)
	}
	removed, err := lib.SweepScanFolder(context.Background(), root)
	if err != nil {
		t.Fatal(err)
	}
	if removed != 0 {
		t.Fatalf("removed pinned rows: %d", removed)
	}
}

func TestSweepUnwatchedScanFoldersRemovesPinnedScanRows(t *testing.T) {
	lib := openTestLibrary(t, Options{})
	ctx := context.Background()
	base := t.TempDir()
	folderA := filepath.Join(base, "Watched")
	folderB := filepath.Join(base, "Unwatched")
	scanned := func(name, scanFolder string) types.GameInfo {
		gameRoot := filepath.Join(scanFolder, name)
		exe := filepath.Join(gameRoot, name+".exe")
		return types.GameInfo{
			Name:   name,
			Path:   exe,
			Folder: gameRoot,
			Config: localConfig("scan-"+name, name, exe),
			Launchers: []types.Launcher{{
				Name: name, Path: exe, Kind: types.LauncherMain, Primary: true,
			}},
		}
	}
	gameA := scanned("GameA", folderA)
	gameB1 := scanned("GameB1", folderB)
	gameB2 := scanned("GameB2", folderB)
	if _, err := lib.SyncScanned(ctx, []types.ScannedFolderGroup{
		{FolderPath: folderA, FolderName: "Watched", Games: []types.GameInfo{gameA}},
		{FolderPath: folderB, FolderName: "Unwatched", Games: []types.GameInfo{gameB1, gameB2}},
	}); err != nil {
		t.Fatal(err)
	}
	// Editing a scanned game pins it, as in TestSweepScanFolderKeepsPinnedRows.
	if err := lib.SaveLocalConfig(ctx, gameB1.Config); err != nil {
		t.Fatal(err)
	}
	page, err := lib.List(ctx, Filter{Source: "manual"})
	if err != nil {
		t.Fatal(err)
	}
	if totalOf(page) != 3 {
		t.Fatalf("total before sweep = %d, want 3", totalOf(page))
	}
	pinnedFound := false
	for _, item := range page.Items {
		if item.Title == "GameB1" {
			pinnedFound = item.Pinned == 1
		}
	}
	if !pinnedFound {
		t.Fatalf("GameB1 is not pinned before sweep: %+v", page.Items)
	}

	removed, err := lib.SweepUnwatchedScanFolders(ctx, []string{folderA})
	if err != nil {
		t.Fatal(err)
	}
	if removed != 2 {
		t.Fatalf("removed = %d, want 2 (both unwatched scan rows, pinned included)", removed)
	}
	page, err = lib.List(ctx, Filter{Source: "manual"})
	if err != nil {
		t.Fatal(err)
	}
	if totalOf(page) != 1 || len(page.Items) != 1 || page.Items[0].Title != "GameA" {
		t.Fatalf("rows after sweep = %+v, want only GameA", page.Items)
	}
	var history int
	if err := lib.db.QueryRowContext(ctx, `select count(*) from deleted_games`).Scan(&history); err != nil {
		t.Fatal(err)
	}
	if history != 2 {
		t.Fatalf("deleted_games history = %d, want 2", history)
	}
}

type recordingConfigLauncher struct {
	config types.LaunchOptions
	done   chan struct{}
}

func (r *recordingConfigLauncher) LaunchConfig(_ context.Context, config types.LaunchOptions) error {
	r.config = config
	close(r.done)
	return nil
}

func TestLaunchLocalUsesSavedConfig(t *testing.T) {
	launcher := &recordingConfigLauncher{done: make(chan struct{})}
	lib := openTestLibrary(t, Options{ConfigLauncher: launcher})
	root := filepath.Join(t.TempDir(), "Harbor")
	config := localConfig("one", "Harbor", filepath.Join(root, "Harbor.exe"))
	config.PrefixPath = "/prefixes/harbor"
	if _, err := lib.BackfillLocal(context.Background(), LocalBackfillInput{Configs: []types.LaunchOptions{config}}); err != nil {
		t.Fatal(err)
	}
	page, err := lib.List(context.Background(), Filter{Source: "manual"})
	if err != nil {
		t.Fatal(err)
	}
	if totalOf(page) != 1 {
		t.Fatalf("total = %d, want 1", totalOf(page))
	}
	result, err := lib.Launch(context.Background(), page.Items[0].ID)
	if err != nil {
		t.Fatalf("Launch: %v", err)
	}
	if !result.Started {
		t.Error("Launch did not start")
	}
	<-launcher.done
	if launcher.config.PrefixPath != "/prefixes/harbor" {
		t.Errorf("prefix = %q, want the saved prefix", launcher.config.PrefixPath)
	}
	game, err := lib.Get(context.Background(), page.Items[0].ID)
	if err != nil {
		t.Fatal(err)
	}
	if game.LastPlayedAt == nil {
		t.Error("last played was not recorded")
	}
}

func TestLocalGamesCarryCoverFields(t *testing.T) {
	ctx := context.Background()
	lib := openTestLibrary(t, Options{})
	root := filepath.Join(t.TempDir(), "Harbor")
	config := localConfig("one", "Harbor", filepath.Join(root, "Harbor.exe"))
	if _, err := lib.BackfillLocal(ctx, LocalBackfillInput{
		Configs:     []types.LaunchOptions{config},
		ScanFolders: []string{filepath.Dir(root)},
	}); err != nil {
		t.Fatalf("BackfillLocal: %v", err)
	}
	page, err := lib.List(ctx, Filter{Source: "manual"})
	if err != nil || len(page.Items) != 1 {
		t.Fatalf("list = %d items, err %v; want 1", len(page.Items), err)
	}
	coverPath := "covers/harbor.jpg"
	coverURL := "https://example.test/harbor.jpg"
	if _, err := lib.Patch(ctx, page.Items[0].ID, Patch{CoverPath: &coverPath, CoverURL: &coverURL}); err != nil {
		t.Fatalf("Patch: %v", err)
	}

	games, err := lib.LocalGames(ctx)
	if err != nil {
		t.Fatalf("LocalGames: %v", err)
	}
	if len(games) != 1 {
		t.Fatalf("games = %d, want 1", len(games))
	}
	game := games[0]
	if game.ID != page.Items[0].ID {
		t.Errorf("id = %d, want %d", game.ID, page.Items[0].ID)
	}
	if game.Cover != coverURL {
		t.Errorf("cover = %q, want %q", game.Cover, coverURL)
	}
	if want := "covers/harbor.jpg"; game.CoverLocal != want {
		t.Errorf("coverLocal = %q, want %q", game.CoverLocal, want)
	}
}

func TestLocalConfigPicksNewestRowForSameExe(t *testing.T) {
	lib := openTestLibrary(t, Options{})
	exe := filepath.Join(t.TempDir(), "Harbor", "Harbor.exe")
	ctx := context.Background()
	for _, row := range []struct {
		sourceID, name, updated string
	}{
		{"old", "Old", "2026-01-01T00:00:00.000Z"},
		{"new", "New", "2026-06-01T00:00:00.000Z"},
	} {
		cfg := localConfig(row.sourceID, row.name, exe)
		raw, err := json.Marshal(cfg)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := lib.db.ExecContext(ctx,
			`insert into games (source, source_id, url, title, added_at, updated_at, origin, source_kind, exe_key, root_key, local_config)
			 values ('manual', ?, '', ?, ?, ?, 'scan', 'local', ?, ?, ?)`,
			"config:"+row.sourceID, row.name, row.updated, row.updated, config.PathKey(exe), "root-"+row.sourceID, string(raw)); err != nil {
			t.Fatal(err)
		}
	}

	got := lib.LocalConfig(ctx, exe)
	if got == nil || got.ID != "new" {
		t.Fatalf("local config = %+v, want the newest row (id new)", got)
	}
}
