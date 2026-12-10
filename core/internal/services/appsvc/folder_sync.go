package appsvc

import (
	"context"
	"sync"

	"light-launcher/core/internal/logger"
	"light-launcher/core/internal/types"
)

// ============================
// Types
// ============================

// folderSync saves each finished folder to the library while the scan is still running. The scan
// never waits for it; only the reply of GetAutoScannedGames waits for the last folder to be saved.
type folderSync struct {
	svc    *service
	ctx    context.Context
	jobs   chan types.ScannedFolderGroup
	closed sync.WaitGroup
}

// ============================
// Main logic
// ============================

// scanAndSync scans the watched folders and saves them to the library. A cached result is returned as it is.
func (s *service) scanAndSync(ctx context.Context, force bool) ([]types.ScannedFolderGroup, error) {
	syncer := s.startFolderSync(ctx)
	groups, err := s.scanAutoGroups(force, syncer.add)
	syncer.finish()
	if s.localView != nil {
		configs := s.settings.Load().ScanFolderConfigs
		watchedPaths := make([]string, 0, len(configs))
		for _, cfg := range configs {
			watchedPaths = append(watchedPaths, cfg.Path)
		}
		if _, err := s.localView.SweepUnwatchedScanFolders(ctx, watchedPaths); err != nil {
			logger.Warn("appsvc", "could not sweep unwatched scan folders: %v", err)
		}
	}
	return groups, err
}

// startFolderSync starts the goroutine that saves folders one transaction at a time.
func (s *service) startFolderSync(ctx context.Context) *folderSync {
	folders := len(s.settings.Load().ScanFolderConfigs)
	syncer := &folderSync{svc: s, ctx: ctx, jobs: make(chan types.ScannedFolderGroup, folders)}
	syncer.closed.Add(1)
	go func() {
		defer syncer.closed.Done()
		for group := range syncer.jobs {
			syncer.svc.syncFolder(syncer.ctx, group)
		}
	}()
	return syncer
}

// add queues a finished folder. The queue holds every folder, so it never blocks the scan.
func (f *folderSync) add(group types.ScannedFolderGroup) {
	if f.svc.scanSink != nil {
		f.jobs <- group
	}
}

// finish waits until every queued folder is saved.
func (f *folderSync) finish() {
	close(f.jobs)
	f.closed.Wait()
}

// syncFolder saves one folder unless the same non-empty result was saved before; empty results always sync so a missing folder reaches its second miss. A failed save is logged and retried on the next scan.
func (s *service) syncFolder(ctx context.Context, group types.ScannedFolderGroup) {
	if s.scanSink == nil {
		return
	}
	digest := scanDigest(group)
	if len(group.Games) > 0 && !scanNeedsSync(group.FolderPath, digest) {
		return
	}
	if err := s.scanSink(ctx, []types.ScannedFolderGroup{group}); err != nil {
		logger.Warn("appsvc", "could not save scanned games in the library: %v", err)
		return
	}
	markScanSynced(group.FolderPath, digest)
}
