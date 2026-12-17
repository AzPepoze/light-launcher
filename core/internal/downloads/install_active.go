package downloads

import (
	"errors"

	"light-launcher/core/internal/logger"
)

// ErrAlreadyInstalling means an install for the same download row or game is still running.
var ErrAlreadyInstalling = errors.New("already installing")

// InstallArchive installs a picked archive file into a game. It runs in the background and never moves
// or deletes the file. A second install for the same game is refused while the first runs.
func (m *Manager) InstallArchive(gameID int64, path string) error {
	if gameID <= 0 {
		return ErrNoGame
	}
	job := InstallJob{GameID: gameID, Archive: path}
	m.mu.Lock()
	defer m.mu.Unlock()
	if err := m.reserveInstallLocked(job); err != nil {
		return err
	}
	m.launchInstall(job, nil)
	return nil
}

// sameInstall reports whether two installs come from the same download row or unpack into the same game.
func sameInstall(a, b InstallJob) bool {
	sameRow := a.DownloadID > 0 && a.DownloadID == b.DownloadID
	sameGame := a.GameID > 0 && a.GameID == b.GameID
	return sameRow || sameGame
}

// reserveInstallLocked records a job as running. It refuses a job that clashes with one already running.
func (m *Manager) reserveInstallLocked(job InstallJob) error {
	if m.closed {
		return ErrShuttingDown
	}
	if m.installer == nil {
		return ErrNoInstaller
	}
	for _, active := range m.activeInstalls {
		if sameInstall(active, job) {
			return ErrAlreadyInstalling
		}
	}
	m.activeInstalls = append(m.activeInstalls, job)
	return nil
}

// releaseInstallLocked forgets a job that is no longer running.
func (m *Manager) releaseInstallLocked(job InstallJob) {
	for i, active := range m.activeInstalls {
		if active == job {
			m.activeInstalls = append(m.activeInstalls[:i], m.activeInstalls[i+1:]...)
			return
		}
	}
}

// launchInstall runs a reserved job on its own goroutine. The installs wait group lets Shutdown wait for it.
// cleanup, when set, runs after a successful install.
func (m *Manager) launchInstall(job InstallJob, cleanup func()) {
	m.installs.Add(1)
	go func() {
		defer m.installs.Done()
		defer m.releaseJob(job)
		if err := m.installer.Install(m.ctx, job); err != nil {
			logger.Warn(logCategory, "install for game %d (download %d) failed: %v", job.GameID, job.DownloadID, err)
			return
		}
		if cleanup != nil {
			cleanup()
		}
	}()
}

// releaseJob takes the lock and forgets a finished job.
func (m *Manager) releaseJob(job InstallJob) {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.releaseInstallLocked(job)
}
