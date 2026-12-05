package appsvc

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"path/filepath"
	"runtime"
	"sync"
	"sync/atomic"

	"light-launcher/core/internal/config"
	"light-launcher/core/internal/logger"
	"light-launcher/core/internal/types"
)

// ============================
// Config
// ============================

const homeScanChannel = "home.scan"

// maxParallelScans caps how many watched folders are scanned at once.
const maxParallelScans = 4

// scanBatchSize is how many games of one folder are sent to the UI before the folder is done.
const scanBatchSize = 8

// ============================
// State
// ============================

// scanCache keeps the last auto-scan result until a folder or game changes.
// digest identifies that result; syncedDigest is the digest last saved to the library.
var scanCache struct {
	mu           sync.Mutex
	valid        bool
	groups       []types.ScannedFolderGroup
	digest       string
	syncedDigest string
}

// ============================
// Helpers
// ============================

func resetScanCache() {
	scanCache.mu.Lock()
	defer scanCache.mu.Unlock()
	scanCache.valid = false
	scanCache.groups = nil
	scanCache.digest = ""
	scanCache.syncedDigest = ""
}

// scanWorkerCount is how many folders are scanned at once: at most maxParallelScans and the CPU count.
func scanWorkerCount(folders int) int {
	return max(1, min(maxParallelScans, runtime.NumCPU(), folders))
}

// forEachIndex calls fn for every index below count, using at most workers goroutines.
// No new index starts after the first error, and that error is returned.
func forEachIndex(count, workers int, fn func(int) error) error {
	var (
		next     atomic.Int64
		failed   atomic.Bool
		errOnce  sync.Once
		firstErr error
		wg       sync.WaitGroup
	)
	for range workers {
		wg.Go(func() {
			for {
				i := int(next.Add(1) - 1)
				if i >= count || failed.Load() {
					return
				}
				if err := fn(i); err != nil {
					errOnce.Do(func() { firstErr = err })
					failed.Store(true)
					return
				}
			}
		})
	}
	wg.Wait()
	return firstErr
}

// scanRun counts the progress of one scan. Its events are sent under mu, so they stay in order.
type scanRun struct {
	svc   *service
	mu    sync.Mutex
	total int
	done  int
	found int
}

func (r *scanRun) start(folder string) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.svc.reportScan(types.HomeScanRunning, r.done, r.total, r.found, folder)
}

func (r *scanRun) addGame(folder string) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.found++
	r.svc.reportScan(types.HomeScanRunning, r.done, r.total, r.found, folder)
}

// addBatch sends the games found so far in a folder that is still scanning.
func (r *scanRun) addBatch(folder string, group types.ScannedFolderGroup) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.svc.emitScanGroup(r.done, r.total, r.found, folder, group, true)
}

func (r *scanRun) finishFolder(folder string, group types.ScannedFolderGroup) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.done++
	r.svc.emitScanGroup(r.done, r.total, r.found, folder, group, false)
}

func (r *scanRun) finish() {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.svc.reportScan(types.HomeScanDone, r.total, r.total, r.found, "")
}

// ============================
// Main logic
// ============================

// getAutoScannedGames is scanAutoGroups without the digest.
func (s *service) getAutoScannedGames(force bool) ([]types.ScannedFolderGroup, error) {
	groups, _, err := s.scanAutoGroups(force)
	return groups, err
}

// scanAutoGroups scans every watched folder in parallel. Executables without a config get one created.
// The result keeps the settings order of the folders. It also returns the digest of the result.
func (s *service) scanAutoGroups(force bool) ([]types.ScannedFolderGroup, string, error) {
	if !force {
		if groups, digest, ok := cachedScanGroups(); ok {
			return groups, digest, nil
		}
	}

	settings := s.settings.Load()
	folders := settings.ScanFolderConfigs
	index := newScanIndex(settings.ScanFolders, s.games.List(), s.preferences.Preferred())
	blacklist := blacklistSet(settings.Blacklist)
	run := &scanRun{svc: s, total: len(folders)}
	defer run.finish()

	groups := make([]types.ScannedFolderGroup, len(folders))
	err := forEachIndex(len(folders), scanWorkerCount(len(folders)), func(i int) error {
		group, err := s.scanFolder(run, index, blacklist, folders[i])
		if err != nil {
			return err
		}
		groups[i] = group
		return nil
	})
	if err != nil {
		return nil, "", err
	}

	digest := scanDigest(groups)
	storeScanGroups(groups, digest)
	return groups, digest, nil
}

// syncScanned saves a scan result in the library. A result that was already saved is skipped.
func (s *service) syncScanned(ctx context.Context, groups []types.ScannedFolderGroup, digest string) {
	if s.scanSink == nil || !scanNeedsSync(digest) {
		return
	}
	if err := s.scanSink(ctx, groups); err != nil {
		logger.Warn("appsvc", "could not save scanned games in the library: %v", err)
		return
	}
	markScanSynced(digest)
}

// scanFolder scans one watched folder and reports its progress through run.
func (s *service) scanFolder(run *scanRun, index *scanIndex, blacklist map[string]bool, folderCfg types.ScanFolderConfig) (types.ScannedFolderGroup, error) {
	current := filepath.Base(folderCfg.Path)
	run.start(current)
	group, err := s.scanFolderGroup(folderCfg, index, blacklist, scanHooks{
		onGame:  func() { run.addGame(current) },
		onBatch: func(group types.ScannedFolderGroup) { run.addBatch(current, group) },
	})
	if err != nil {
		return types.ScannedFolderGroup{}, err
	}
	run.finishFolder(current, group)
	return group, nil
}

// reportScan sends folder scan progress as home.scan. A scan with no folders sends nothing.
func (s *service) reportScan(state string, done, total, found int, current string) {
	s.emitScan(types.HomeScanEvent{
		State:   state,
		Done:    done,
		Total:   total,
		Found:   found,
		Current: current,
	})
}

// emitScanGroup sends games of a folder as one home.scan event. A partial group is a batch
// of a folder still being scanned; the folder's final group replaces it.
func (s *service) emitScanGroup(done, total, found int, current string, group types.ScannedFolderGroup, partial bool) {
	s.emitScan(types.HomeScanEvent{
		State:   types.HomeScanRunning,
		Done:    done,
		Total:   total,
		Found:   found,
		Current: current,
		Group:   &group,
		Partial: partial,
	})
}

func (s *service) emitScan(event types.HomeScanEvent) {
	if s.events == nil || event.Total == 0 {
		return
	}
	s.events.Emit(homeScanChannel, event)
}

// scanDigest identifies a scan result by its content. An empty digest never matches a saved result.
func scanDigest(groups []types.ScannedFolderGroup) string {
	raw, err := json.Marshal(groups)
	if err != nil {
		return ""
	}
	sum := sha256.Sum256(raw)
	return hex.EncodeToString(sum[:])
}

func cachedScanGroups() ([]types.ScannedFolderGroup, string, bool) {
	scanCache.mu.Lock()
	defer scanCache.mu.Unlock()
	return scanCache.groups, scanCache.digest, scanCache.valid
}

func storeScanGroups(groups []types.ScannedFolderGroup, digest string) {
	scanCache.mu.Lock()
	defer scanCache.mu.Unlock()
	scanCache.valid = true
	scanCache.groups = groups
	scanCache.digest = digest
}

func scanNeedsSync(digest string) bool {
	scanCache.mu.Lock()
	defer scanCache.mu.Unlock()
	return digest == "" || digest != scanCache.syncedDigest
}

func markScanSynced(digest string) {
	scanCache.mu.Lock()
	defer scanCache.mu.Unlock()
	scanCache.syncedDigest = digest
}

// scanIndex answers "which config belongs to this executable" during a scan.
// Folders are scanned in parallel, so mu guards configsByPath while configs are created.
type scanIndex struct {
	mu            sync.Mutex
	manualPaths   map[string]bool
	configsByPath map[string]types.LaunchOptions
	remembered    map[string]string
}

// newScanIndex records configs added by hand, which are never auto-scanned twice.
// remembered maps each game folder to the launcher the user chose.
func newScanIndex(scanFolders []string, configs []types.LaunchOptions, remembered map[string]string) *scanIndex {
	index := &scanIndex{
		manualPaths:   map[string]bool{},
		configsByPath: map[string]types.LaunchOptions{},
		remembered:    remembered,
	}
	for _, cfg := range configs {
		p := config.CleanPath(config.FirstNonEmpty(cfg.LauncherPath, cfg.GamePath))
		if p != "" && !isInAnyFolder(scanFolders, p) {
			index.manualPaths[config.PathKey(p)] = true
		}
		if cfg.GamePath != "" {
			index.configsByPath[config.PathKey(cfg.GamePath)] = cfg
		}
		if cfg.LauncherPath != "" {
			index.configsByPath[config.PathKey(cfg.LauncherPath)] = cfg
		}
	}
	return index
}

func blacklistSet(blacklist []string) map[string]bool {
	set := map[string]bool{}
	for _, p := range blacklist {
		set[config.PathKey(p)] = true
	}
	return set
}

// scanHooks receive a folder's progress while it is still being scanned.
type scanHooks struct {
	onGame  func()
	onBatch func(types.ScannedFolderGroup)
}

func (s *service) scanFolderGroup(folderCfg types.ScanFolderConfig, index *scanIndex, blacklist map[string]bool, hooks scanHooks) (types.ScannedFolderGroup, error) {
	folder := config.CleanPath(folderCfg.Path)
	excludeNames := folderCfg.ExcludeNames
	if excludeNames == nil {
		excludeNames = config.DefaultScanExcludeNames()
	}

	exes := keepScannable(scanExecutables(folder, folderCfg.Depth, excludeNames), blacklist, index)
	games := []types.GameInfo{}
	var batch []types.GameInfo
	for _, root := range groupGameRoots(folder, exes, index.remembered) {
		game, err := s.scannedGame(root, index)
		if err != nil {
			return types.ScannedFolderGroup{}, err
		}
		games = append(games, game)
		batch = append(batch, game)
		hooks.onGame()
		if len(batch) == scanBatchSize {
			hooks.onBatch(folderBatch(folder, batch))
			batch = nil
		}
	}
	if len(batch) > 0 {
		hooks.onBatch(folderBatch(folder, batch))
	}

	return types.ScannedFolderGroup{
		FolderPath: folder,
		FolderName: config.BaseName(folder),
		Games:      games,
	}, nil
}

// folderBatch names the folder of a batch of games, so the UI can place it.
func folderBatch(folder string, games []types.GameInfo) types.ScannedFolderGroup {
	return types.ScannedFolderGroup{FolderPath: folder, FolderName: config.BaseName(folder), Games: games}
}

// keepScannable drops executables the user blacklisted or added by hand.
func keepScannable(exes []scannedFile, blacklist map[string]bool, index *scanIndex) []scannedFile {
	kept := make([]scannedFile, 0, len(exes))
	for _, exe := range exes {
		normalized := config.PathKey(exe.Path)
		if blacklist[normalized] || index.manualPaths[normalized] {
			continue
		}
		kept = append(kept, exe)
	}
	return kept
}

// scannedGame returns the card for one game root. Every launcher keeps its own config.
func (s *service) scannedGame(root gameRoot, index *scanIndex) (types.GameInfo, error) {
	var primaryConfig types.LaunchOptions
	for _, launcher := range root.launchers {
		cfg, err := s.launcherConfig(launcher.Path, index)
		if err != nil {
			return types.GameInfo{}, err
		}
		if launcher.Primary {
			primaryConfig = cfg
		}
	}
	primary := primaryLauncher(root)
	return types.GameInfo{
		Name:          gameName(root, primaryConfig.Name),
		Path:          primary.Path,
		Icon:          "",
		Config:        primaryConfig,
		IsRecent:      false,
		IsAutoScanned: true,
		Folder:        root.folder,
		Launchers:     root.launchers,
		LauncherCount: len(root.launchers),
	}, nil
}

// launcherConfig returns the config of one executable, saving a default config the first time it is seen.
// The lock covers the save too, so two folders that reach the same executable create only one config.
func (s *service) launcherConfig(exePath string, index *scanIndex) (types.LaunchOptions, error) {
	index.mu.Lock()
	defer index.mu.Unlock()
	normalized := config.PathKey(exePath)
	if cfg, known := index.configsByPath[normalized]; known {
		return cfg, nil
	}
	cfg := newDefaultGameConfig(config.NameWithoutExt(exePath), exePath)
	if err := s.games.Save(&cfg); err != nil {
		return types.LaunchOptions{}, err
	}
	index.configsByPath[normalized] = cfg
	return cfg, nil
}
