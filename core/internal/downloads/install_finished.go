package downloads

import (
	"context"
	"errors"
)

var (
	ErrNotFinished  = errors.New("download is not finished")
	ErrNoGame       = errors.New("pick a game first")
	ErrArchiveGone  = errors.New("the downloaded file is gone")
	ErrNoInstaller  = errors.New("installs are not available")
	ErrShuttingDown = errors.New("downloads are shutting down")
)

// InstallFinished installs a finished download into a game. A non-zero gameID links the row to that game
// first. The install runs in the background, like the install after a download.
func (m *Manager) InstallFinished(ctx context.Context, id, gameID int64) error {
	d, err := m.store.Get(ctx, id)
	if err != nil {
		return err
	}
	if d.State != StateDone {
		return ErrNotFinished
	}
	if gameID > 0 {
		d.GameID = gameID
	}
	if d.GameID <= 0 {
		return ErrNoGame
	}
	if !fileExists(d.Dest) {
		return ErrArchiveGone
	}
	return m.startFinishedInstall(ctx, d, gameID)
}

// startFinishedInstall reserves the row's install, saves the game and install flag on the row, then starts the install.
func (m *Manager) startFinishedInstall(ctx context.Context, d Download, gameID int64) error {
	job := rowInstallJob(d)
	m.mu.Lock()
	defer m.mu.Unlock()
	if err := m.reserveInstallLocked(job); err != nil {
		return err
	}
	install := true
	patch := Patch{Install: &install}
	if gameID > 0 {
		patch.GameID = &gameID
	}
	if err := m.updateLocked(ctx, d.ID, patch); err != nil {
		m.releaseInstallLocked(job)
		return err
	}
	d.Install = true
	m.launchInstall(job, func() {
		if !m.keepArchive(d) {
			removeFiles(d.Dest)
		}
	})
	return nil
}
