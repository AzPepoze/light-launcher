package library

import (
	"context"
	"os"
	"path/filepath"
	"strings"

	"light-launcher/core/internal/config"
	"light-launcher/core/internal/logger"
)

// RemoveGame removes a game from the library and keeps a history entry.
// With deleteFiles, its install folder is deleted too, unless a guard protects it.
// It returns whether the folder was deleted.
func (l *Library) RemoveGame(ctx context.Context, id int64, deleteFiles bool) (bool, error) {
	game, err := l.Get(ctx, id)
	if err != nil {
		return false, err
	}
	deleted := false
	if deleteFiles && game.InstallDir != nil {
		deleted, err = l.deleteInstallDir(ctx, game)
		if err != nil {
			return false, err
		}
	}
	input := deletedInputOf(game)
	input.DeletedFiles = deleted
	if _, err := l.AddDeleted(ctx, input); err != nil {
		return false, err
	}
	if err := l.Remove(ctx, id); err != nil {
		return false, err
	}
	return deleted, nil
}

// deleteInstallDir deletes the game's install folder when none of the guards protect it.
func (l *Library) deleteInstallDir(ctx context.Context, game Game) (bool, error) {
	dir := *game.InstallDir
	if l.deletionBlocked(ctx, game, dir) {
		logger.Warn(logCategory, "kept the files of %s: %s is protected", game.Title, dir)
		return false, nil
	}
	if err := os.RemoveAll(dir); err != nil {
		return false, err
	}
	logger.Info(logCategory, "deleted the files of %s from %s", game.Title, dir)
	return true, nil
}

// deletionBlocked reports whether deleting dir could damage the launcher or another game.
// It only ever looks at the game's own stored folder, never at a path from the UI.
func (l *Library) deletionBlocked(ctx context.Context, game Game, dir string) bool {
	if dir == "" {
		return true
	}
	resolved := resolvePath(dir)
	if filepath.Dir(resolved) == resolved {
		return true
	}
	target := config.PathKey(resolved)
	if home, err := os.UserHomeDir(); err == nil && home != "" {
		if target == config.PathKey(resolvePath(home)) || isInsideFolder(dir, home) {
			return true
		}
	}
	protected := []string{
		filepath.Dir(l.opts.DBPath),
		l.opts.MediaDir,
		l.opts.DownloadsDir,
		l.watchFolder(),
	}
	if l.opts.GamesDir != nil {
		protected = append(protected, l.opts.GamesDir())
	}
	if game.ScanFolder != nil {
		protected = append(protected, *game.ScanFolder)
	}
	for _, folder := range protected {
		if folder == "" {
			continue
		}
		if target == config.PathKey(resolvePath(folder)) || isInsideFolder(dir, folder) {
			return true
		}
	}
	return l.folderHoldsAnotherGame(ctx, game.ID, dir)
}

// folderHoldsAnotherGame reports whether another library row lives inside dir.
func (l *Library) folderHoldsAnotherGame(ctx context.Context, id int64, dir string) bool {
	rows, err := l.db.QueryContext(ctx, `select install_dir from games where id <> ? and install_dir is not null`, id)
	if err != nil {
		// Without the list of other folders, this one cannot be proven safe to delete.
		logger.Warn(logCategory, "could not read the other game folders: %v", err)
		return true
	}
	defer rows.Close()
	for rows.Next() {
		var other string
		if err := rows.Scan(&other); err != nil {
			logger.Warn(logCategory, "could not read another game folder: %v", err)
			return true
		}
		if isInsideFolder(dir, other) {
			return true
		}
	}
	if err := rows.Err(); err != nil {
		logger.Warn(logCategory, "could not read the other game folders: %v", err)
		return true
	}
	return false
}

// isInsideFolder reports whether target is a folder strictly inside root. Symbolic links are resolved first.
func isInsideFolder(root, target string) bool {
	if root == "" || target == "" {
		return false
	}
	rootPath := resolvePath(root)
	targetPath := resolvePath(target)
	rel, err := filepath.Rel(rootPath, targetPath)
	if err != nil || rel == "." || rel == ".." || filepath.IsAbs(rel) {
		return false
	}
	return !strings.HasPrefix(rel, ".."+string(filepath.Separator))
}

// resolvePath returns the absolute, cleaned path, with symbolic links resolved when the path exists.
func resolvePath(path string) string {
	abs, err := filepath.Abs(path)
	if err != nil {
		return filepath.Clean(path)
	}
	if resolved, err := filepath.EvalSymlinks(abs); err == nil {
		return resolved
	}
	return abs
}

// deletedInputOf describes a game for the removal history.
func deletedInputOf(game Game) DeletedInput {
	return DeletedInput{
		GameID:     game.ID,
		Source:     game.Source,
		SourceID:   game.SourceID,
		URL:        game.URL,
		Title:      game.Title,
		Version:    derefString(game.Version),
		Developer:  derefString(game.Developer),
		Tags:       game.Tags,
		InstallDir: derefString(game.InstallDir),
	}
}
