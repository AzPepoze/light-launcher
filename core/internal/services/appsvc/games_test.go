package appsvc

import (
	"context"
	"errors"
	"fmt"
	"path/filepath"
	"slices"
	"sync"
	"sync/atomic"
	"testing"

	"light-launcher/core/internal/config"
	"light-launcher/core/internal/types"
)

type scanEventRecorder struct {
	mu     sync.Mutex
	events []types.HomeScanEvent
}

func (r *scanEventRecorder) Emit(channel string, data any) {
	if channel == homeScanChannel {
		r.mu.Lock()
		defer r.mu.Unlock()
		r.events = append(r.events, data.(types.HomeScanEvent))
	}
}

// progressEvents drops the per-folder group events, leaving only progress.
func progressEvents(events []types.HomeScanEvent) []types.HomeScanEvent {
	progress := make([]types.HomeScanEvent, 0, len(events))
	for _, event := range events {
		if event.Group == nil {
			progress = append(progress, event)
		}
	}
	return progress
}

func TestGetAutoScannedGamesReportsFolderProgress(t *testing.T) {
	svc := newTestService(t)
	for range 2 {
		folder := config.CleanPath(t.TempDir())
		mustWrite(t, filepath.Join(folder, "game.exe"))
		if err := svc.addScanFolder(folder); err != nil {
			t.Fatalf("addScanFolder: %v", err)
		}
	}
	recorder := &scanEventRecorder{}
	svc.events = recorder

	if _, err := svc.getAutoScannedGames(true); err != nil {
		t.Fatalf("getAutoScannedGames: %v", err)
	}
	progress := progressEvents(recorder.events)
	// Two folder starts, two games and the done event. Folder group events are not progress.
	if len(progress) != 5 {
		t.Fatalf("progress events = %d, want 5: %+v", len(progress), progress)
	}
	last := progress[len(progress)-1]
	if want := (types.HomeScanEvent{State: types.HomeScanDone, Done: 2, Total: 2, Found: 2}); last != want {
		t.Fatalf("last progress event = %+v, want %+v", last, want)
	}
	for i := 1; i < len(progress); i++ {
		if progress[i].Found < progress[i-1].Found || progress[i].Done < progress[i-1].Done {
			t.Fatalf("progress went backwards at event %d: %+v then %+v", i, progress[i-1], progress[i])
		}
	}
}

func TestGetAutoScannedGamesSendsGroupPerFolderBeforeDone(t *testing.T) {
	svc := newTestService(t)
	folders := make([]string, 0, 2)
	for range 2 {
		folder := config.CleanPath(t.TempDir())
		folders = append(folders, folder)
		mustWrite(t, filepath.Join(folder, "game.exe"))
		if err := svc.addScanFolder(folder); err != nil {
			t.Fatalf("addScanFolder: %v", err)
		}
	}
	recorder := &scanEventRecorder{}
	svc.events = recorder

	if _, err := svc.getAutoScannedGames(true); err != nil {
		t.Fatalf("getAutoScannedGames: %v", err)
	}
	events := recorder.events
	last := len(events) - 1
	if events[last].State != types.HomeScanDone {
		t.Fatalf("last scan event = %+v, want done", events[last])
	}
	var groupFolders []string
	for i, event := range events[:last] {
		if event.Group == nil || event.Partial {
			continue
		}
		if event.State != types.HomeScanRunning || event.Done < 1 || event.Done > len(folders) {
			t.Fatalf("group event %d = %+v, want running with done between 1 and %d", i, event, len(folders))
		}
		groupFolders = append(groupFolders, event.Group.FolderPath)
	}
	slices.Sort(groupFolders)
	if want := slices.Sorted(slices.Values(folders)); !slices.Equal(groupFolders, want) {
		t.Fatalf("group folders = %v, want %v", groupFolders, want)
	}
}

func TestGetAutoScannedGamesReportsFoundWithinOneFolder(t *testing.T) {
	svc := newTestService(t)
	folder := config.CleanPath(t.TempDir())
	for _, name := range []string{"first", "second"} {
		mustWrite(t, filepath.Join(folder, name, name+".exe"))
	}
	if err := svc.addScanFolder(folder); err != nil {
		t.Fatalf("addScanFolder: %v", err)
	}
	recorder := &scanEventRecorder{}
	svc.events = recorder

	if _, err := svc.getAutoScannedGames(true); err != nil {
		t.Fatalf("getAutoScannedGames: %v", err)
	}
	want := []types.HomeScanEvent{
		{State: types.HomeScanRunning, Done: 0, Total: 1, Found: 0, Current: filepath.Base(folder)},
		{State: types.HomeScanRunning, Done: 0, Total: 1, Found: 1, Current: filepath.Base(folder)},
		{State: types.HomeScanRunning, Done: 0, Total: 1, Found: 2, Current: filepath.Base(folder)},
		{State: types.HomeScanDone, Done: 1, Total: 1, Found: 2},
	}
	if got := progressEvents(recorder.events); !slices.Equal(got, want) {
		t.Fatalf("scan events = %+v, want %+v", got, want)
	}
}

func TestGetAutoScannedGamesWithoutFoldersReportsNoEvents(t *testing.T) {
	svc := newTestService(t)
	recorder := &scanEventRecorder{}
	svc.events = recorder

	if _, err := svc.getAutoScannedGames(true); err != nil {
		t.Fatalf("getAutoScannedGames: %v", err)
	}
	if len(recorder.events) != 0 {
		t.Fatalf("scan events = %+v, want none", recorder.events)
	}
}

func TestAddScanFolderSavesDefaultConfig(t *testing.T) {
	svc := newTestService(t)
	folder := config.CleanPath(t.TempDir())
	if err := svc.addScanFolder(folder); err != nil {
		t.Fatalf("addScanFolder: %v", err)
	}
	settings := svc.settings.Load()
	if !containsCleanPath(settings.ScanFolders, folder) {
		t.Fatalf("ScanFolders = %v, want %s", settings.ScanFolders, folder)
	}
	cfg := svc.getScanFolderConfig(folder)
	if cfg.Depth != 2 || len(cfg.ExcludeNames) != len(config.DefaultScanExcludeNames()) {
		t.Fatalf("default scan config = %+v", cfg)
	}
}

func TestRenameScanFolderRemapsBlacklist(t *testing.T) {
	svc := newTestService(t)
	oldFolder := config.CleanPath(t.TempDir())
	newFolder := config.CleanPath(t.TempDir())
	if err := svc.addScanFolder(oldFolder); err != nil {
		t.Fatalf("addScanFolder: %v", err)
	}
	blacklisted := filepath.Join(oldFolder, "sub", "game.exe")
	if err := svc.blacklistGame(blacklisted); err != nil {
		t.Fatalf("blacklistGame: %v", err)
	}

	renamed, err := svc.renameScanFolder(oldFolder, newFolder, 3, []string{"Steam.exe"})
	if err != nil {
		t.Fatalf("renameScanFolder: %v", err)
	}
	if renamed != newFolder {
		t.Fatalf("renamed = %q, want %q", renamed, newFolder)
	}
	settings := svc.settings.Load()
	want := filepath.Join(newFolder, "sub", "game.exe")
	if len(settings.Blacklist) != 1 || settings.Blacklist[0] != want {
		t.Fatalf("Blacklist = %v, want [%s]", settings.Blacklist, want)
	}
	if got := svc.getScanFolderConfig(newFolder); got.Depth != 3 || len(got.ExcludeNames) != 1 {
		t.Fatalf("renamed folder config = %+v", got)
	}
}

func TestGetAutoScannedGamesCreatesConfigForNewExecutable(t *testing.T) {
	svc := newTestService(t)
	folder := config.CleanPath(t.TempDir())
	mustWrite(t, filepath.Join(folder, "game.exe"))
	mustWrite(t, filepath.Join(folder, "Steam.exe"))
	if err := svc.addScanFolder(folder); err != nil {
		t.Fatalf("addScanFolder: %v", err)
	}

	groups, err := svc.getAutoScannedGames(true)
	if err != nil {
		t.Fatalf("getAutoScannedGames: %v", err)
	}
	if len(groups) != 1 || len(groups[0].Games) != 1 {
		t.Fatalf("groups = %+v, want one game (Steam.exe is excluded)", groups)
	}
	game := groups[0].Games[0]
	if game.Name != "game" || !game.IsAutoScanned {
		t.Fatalf("game = %+v", game)
	}
	if len(svc.games.List()) != 1 {
		t.Fatal("expected a saved config for the scanned executable")
	}
}

func TestGetAutoScannedGamesKeepsSettingsOrderAcrossParallelFolders(t *testing.T) {
	svc := newTestService(t)
	const folderCount = 9
	var folders []string
	wantFound := 0
	for i := range folderCount {
		folder := config.CleanPath(t.TempDir())
		folders = append(folders, folder)
		for g := range i%3 + 1 {
			mustWrite(t, filepath.Join(folder, fmt.Sprintf("g%d", g), fmt.Sprintf("g%d.exe", g)))
			wantFound++
		}
		if err := svc.addScanFolder(folder); err != nil {
			t.Fatalf("addScanFolder: %v", err)
		}
	}
	recorder := &scanEventRecorder{}
	svc.events = recorder

	groups, err := svc.getAutoScannedGames(true)
	if err != nil {
		t.Fatalf("getAutoScannedGames: %v", err)
	}
	if len(groups) != folderCount {
		t.Fatalf("groups = %d, want %d", len(groups), folderCount)
	}
	for i, group := range groups {
		if group.FolderPath != folders[i] || len(group.Games) != i%3+1 {
			t.Fatalf("group %d = %s with %d games, want %s with %d", i, group.FolderPath, len(group.Games), folders[i], i%3+1)
		}
	}
	var groupEvents, doneEvents, found int
	for _, event := range recorder.events {
		if event.Group != nil && !event.Partial {
			groupEvents++
		}
		if event.State == types.HomeScanDone {
			doneEvents++
			found = event.Found
		}
	}
	if groupEvents != folderCount || doneEvents != 1 || found != wantFound {
		t.Fatalf("group events = %d, done events = %d, found = %d; want %d, 1, %d", groupEvents, doneEvents, found, folderCount, wantFound)
	}
}

func TestForEachIndexStopsAfterFirstError(t *testing.T) {
	boom := errors.New("boom")
	var calls atomic.Int64
	err := forEachIndex(100000, 4, func(i int) error {
		calls.Add(1)
		if i == 0 {
			return boom
		}
		return nil
	})
	if !errors.Is(err, boom) {
		t.Fatalf("forEachIndex error = %v, want %v", err, boom)
	}
	if calls.Load() >= 100000 {
		t.Fatalf("forEachIndex ran all %d calls after an error", calls.Load())
	}
}

func TestScanWorkerCountIsBounded(t *testing.T) {
	if got := scanWorkerCount(0); got != 1 {
		t.Fatalf("scanWorkerCount(0) = %d, want 1", got)
	}
	if got := scanWorkerCount(100); got < 1 || got > maxParallelScans {
		t.Fatalf("scanWorkerCount(100) = %d, want 1 to %d", got, maxParallelScans)
	}
}

func TestGetAutoScannedGamesSendsPartialBatchesBeforeFolderGroup(t *testing.T) {
	svc := newTestService(t)
	folder := config.CleanPath(t.TempDir())
	total := 2*scanBatchSize + 1
	for i := range total {
		name := fmt.Sprintf("game%02d", i)
		mustWrite(t, filepath.Join(folder, name, name+".exe"))
	}
	if err := svc.addScanFolder(folder); err != nil {
		t.Fatalf("addScanFolder: %v", err)
	}
	recorder := &scanEventRecorder{}
	svc.events = recorder

	if _, err := svc.getAutoScannedGames(true); err != nil {
		t.Fatalf("getAutoScannedGames: %v", err)
	}
	var batchSizes []int
	batchedGames := 0
	for _, event := range recorder.events {
		if event.Group == nil || !event.Partial {
			continue
		}
		if event.Group.FolderPath != folder {
			t.Fatalf("batch folder = %q, want %q", event.Group.FolderPath, folder)
		}
		batchSizes = append(batchSizes, len(event.Group.Games))
		batchedGames += len(event.Group.Games)
	}
	if want := []int{scanBatchSize, scanBatchSize, 1}; !slices.Equal(batchSizes, want) {
		t.Fatalf("batch sizes = %v, want %v", batchSizes, want)
	}
	if batchedGames != total {
		t.Fatalf("batched games = %d, want %d", batchedGames, total)
	}
	final := recorder.events[len(recorder.events)-2]
	if final.Partial || final.Group == nil || len(final.Group.Games) != total {
		t.Fatalf("folder event = %+v, want a full group of %d games", final, total)
	}
}

func TestSyncScannedSkipsCachedAndUnchangedResults(t *testing.T) {
	svc := newTestService(t)
	folder := config.CleanPath(t.TempDir())
	mustWrite(t, filepath.Join(folder, "game.exe"))
	if err := svc.addScanFolder(folder); err != nil {
		t.Fatalf("addScanFolder: %v", err)
	}
	syncs := 0
	svc.scanSink = func(context.Context, []types.ScannedFolderGroup) error {
		syncs++
		return nil
	}
	ctx := context.Background()

	groups, digest, err := svc.scanAutoGroups(true)
	if err != nil {
		t.Fatalf("scanAutoGroups: %v", err)
	}
	svc.syncScanned(ctx, groups, digest)
	if syncs != 1 {
		t.Fatalf("syncs after first scan = %d, want 1", syncs)
	}

	groups, digest, err = svc.scanAutoGroups(false)
	if err != nil {
		t.Fatalf("cached scanAutoGroups: %v", err)
	}
	svc.syncScanned(ctx, groups, digest)
	if _, digest, err = svc.scanAutoGroups(true); err != nil {
		t.Fatalf("forced scanAutoGroups: %v", err)
	}
	svc.syncScanned(ctx, groups, digest)
	if syncs != 1 {
		t.Fatalf("syncs after cache hit and unchanged scan = %d, want 1", syncs)
	}

	mustWrite(t, filepath.Join(folder, "other", "other.exe"))
	groups, digest, err = svc.scanAutoGroups(true)
	if err != nil {
		t.Fatalf("changed scanAutoGroups: %v", err)
	}
	svc.syncScanned(ctx, groups, digest)
	if syncs != 2 {
		t.Fatalf("syncs after a changed scan = %d, want 2", syncs)
	}
}

func TestSyncScannedRetriesAfterSinkError(t *testing.T) {
	svc := newTestService(t)
	folder := config.CleanPath(t.TempDir())
	mustWrite(t, filepath.Join(folder, "game.exe"))
	if err := svc.addScanFolder(folder); err != nil {
		t.Fatalf("addScanFolder: %v", err)
	}
	attempts := 0
	svc.scanSink = func(context.Context, []types.ScannedFolderGroup) error {
		attempts++
		if attempts == 1 {
			return errors.New("library locked")
		}
		return nil
	}
	groups, digest, err := svc.scanAutoGroups(true)
	if err != nil {
		t.Fatalf("scanAutoGroups: %v", err)
	}
	svc.syncScanned(context.Background(), groups, digest)
	svc.syncScanned(context.Background(), groups, digest)
	svc.syncScanned(context.Background(), groups, digest)
	if attempts != 2 {
		t.Fatalf("sink attempts = %d, want 2: the failed sync is retried once, then skipped", attempts)
	}
}
