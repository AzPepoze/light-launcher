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

// startFinishedInstall saves the game and install flag on the row, then starts the install.
func (m *Manager) startFinishedInstall(ctx context.Context, d Download, gameID int64) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.closed {
		return ErrShuttingDown
	}
	if m.installer == nil {
		return ErrNoInstaller
	}
	install := true
	patch := Patch{Install: &install}
	if gameID > 0 {
		patch.GameID = &gameID
	}
	if err := m.updateLocked(ctx, d.ID, patch); err != nil {
		return err
	}
	d.Install = true
	m.startInstall(d)
	return nil
}
