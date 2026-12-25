package librarysvc

import (
	"context"
	"errors"
	"os"

	"light-launcher/core/internal/downloads"
)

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
	if err := s.installer.InstallArchive(in.GameID, in.Path); err != nil {
		return okResult{}, err
	}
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
