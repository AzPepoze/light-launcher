package librarysvc

import (
	"context"
	"errors"
	"os"
	"path/filepath"

	"light-launcher/core/internal/downloads"
	"light-launcher/core/internal/logger"
)

const installLogCategory = "library"

var (
	errFileMissing        = errors.New("the picked file is missing")
	errUnsupportedArchive = errors.New("that file is not an archive the installer can unpack")
)

// installFilePayload names an archive the person picked for a game.
type installFilePayload struct {
	GameID int64  `json:"gameId"`
	Path   string `json:"path"`
}

// installFile starts an install of the picked archive and returns at once. The file is read, never moved or deleted.
func (s *service) installFile(ctx context.Context, in installFilePayload) (okResult, error) {
	if err := s.checkInstallFile(ctx, in); err != nil {
		return okResult{}, err
	}
	go s.runInstallFile(downloads.InstallJob{GameID: in.GameID, Archive: in.Path})
	return okResult{OK: true}, nil
}

// checkInstallFile confirms the game exists and the path is an archive file the installer can unpack.
func (s *service) checkInstallFile(ctx context.Context, in installFilePayload) error {
	if _, err := s.lib.Get(ctx, in.GameID); err != nil {
		return err
	}
	if !downloads.IsArchiveName(in.Path) {
		return errUnsupportedArchive
	}
	info, err := os.Stat(in.Path)
	if err != nil || !info.Mode().IsRegular() {
		return errFileMissing
	}
	return nil
}

// runInstallFile runs the install in the background. Progress reaches the UI as install events.
func (s *service) runInstallFile(job downloads.InstallJob) {
	if err := s.installer.Install(context.Background(), job); err != nil {
		logger.Warn(installLogCategory, "install %s for game %d: %v", filepath.Base(job.Archive), job.GameID, err)
	}
}
