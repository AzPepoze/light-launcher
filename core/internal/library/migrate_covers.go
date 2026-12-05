package library

import (
	"context"
	"fmt"
	"os"
	"path"
	"path/filepath"
)

// Meta keys that guard the one-time cover path migrations. Each runs on the first start after the
// update and is skipped by every later start.
const (
	coverPathsRelativeMeta = "cover-paths-relative-v1"
	coverPathsMeta         = "cleanup-cover-paths-v1"
)

// coverRow is one game whose stored cover path is read before any write.
type coverRow struct {
	id   int64
	path string
}

// migrateCoverPaths runs the cover path migrations in order. Relative paths come first, so a
// moved data folder keeps its covers; the move step then handles what is still outside the folder.
func (l *Library) migrateCoverPaths(ctx context.Context) error {
	if l.media.dir == "" {
		return nil
	}
	if err := l.runOnce(ctx, coverPathsRelativeMeta, l.relativizeCoverPaths); err != nil {
		return err
	}
	return l.runOnce(ctx, coverPathsMeta, l.moveOutsideCoverPaths)
}

// runOnce runs a migration unless its marker is in the meta table, then records the marker.
func (l *Library) runOnce(ctx context.Context, key string, run func(context.Context) error) error {
	_, done, err := l.GetMeta(ctx, key)
	if err != nil {
		return fmt.Errorf("read %s marker: %w", key, err)
	}
	if done {
		return nil
	}
	if err := run(ctx); err != nil {
		return err
	}
	return l.SetMeta(ctx, key, nowStamp())
}

// relativizeCoverPaths rewrites a stored absolute cover path to a media-relative one when the file is
// in the media folder, or when a file with the same name is in its covers folder. That keeps covers
// working after the data folder moves. Other absolute paths are left for moveOutsideCoverPaths.
func (l *Library) relativizeCoverPaths(ctx context.Context) error {
	rows, err := l.coverRows(ctx)
	if err != nil {
		return err
	}
	for _, row := range rows {
		rel, ok := l.coverRelative(row.path)
		if !ok {
			continue
		}
		if _, err := l.Patch(ctx, row.id, Patch{CoverPath: &rel}); err != nil {
			return fmt.Errorf("relative cover of game %d: %w", row.id, err)
		}
	}
	return nil
}

// coverRelative returns the media-relative cover path for an absolute stored path, or false when
// no cover file in the media folder matches it.
func (l *Library) coverRelative(stored string) (string, bool) {
	if !filepath.IsAbs(stored) {
		return "", false
	}
	if rel, ok := l.media.relPath(stored); ok {
		return rel, true
	}
	rel := path.Join("covers", filepath.Base(stored))
	file, ok := l.media.abs(rel)
	if !ok {
		return "", false
	}
	if _, err := os.Stat(file); err != nil {
		return "", false
	}
	return rel, true
}

// moveOutsideCoverPaths copies every cover that lives outside the media folder into the cache. A cover
// that is missing or not an image loses its path, and the artwork queue downloads it again from the
// cover URL. The files outside the folder are never changed.
func (l *Library) moveOutsideCoverPaths(ctx context.Context) error {
	rows, err := l.coverRows(ctx)
	if err != nil {
		return err
	}
	var requeue []int64
	for _, row := range rows {
		if !filepath.IsAbs(row.path) {
			continue
		}
		if _, err := l.setCoverFile(ctx, row.id, row.path); err != nil {
			warnUnlessStopped(ctx, "cover of game %d: %v", row.id, err)
			if err := l.clearCoverPath(ctx, row.id); err != nil {
				return err
			}
			requeue = append(requeue, row.id)
		}
	}
	l.startArtworkFor(requeue)
	return nil
}

// coverRows lists the games that have a stored cover path.
func (l *Library) coverRows(ctx context.Context) ([]coverRow, error) {
	rows, err := l.db.QueryContext(ctx, `select id, cover_path from games where cover_path is not null`)
	if err != nil {
		return nil, fmt.Errorf("read cover paths: %w", err)
	}
	defer rows.Close()
	var out []coverRow
	for rows.Next() {
		var row coverRow
		if err := rows.Scan(&row.id, &row.path); err != nil {
			return nil, err
		}
		out = append(out, row)
	}
	return out, rows.Err()
}

// clearCoverPath sets the cover path of a game to NULL, so its cover is downloaded again.
func (l *Library) clearCoverPath(ctx context.Context, id int64) error {
	empty := ""
	if _, err := l.Patch(ctx, id, Patch{CoverPath: &empty}); err != nil {
		return fmt.Errorf("clear cover of game %d: %w", id, err)
	}
	return nil
}
