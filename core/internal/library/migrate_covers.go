package library

import (
	"context"
	"fmt"
)

// coverPathsMeta guards the one-time move of covers that were stored outside the media folder.
// It runs on the first start after the update and is skipped by every later start.
const coverPathsMeta = "cleanup-cover-paths-v1"

// coverRow is one game whose stored cover path is read before any write.
type coverRow struct {
	id   int64
	path string
}

// migrateCoverPaths copies every cover that lives outside the media folder into the cache. A cover
// that is missing or not an image loses its path, and the artwork queue downloads it again from the
// cover URL. The files outside the folder are never changed. It records the run in the meta table.
func (l *Library) migrateCoverPaths(ctx context.Context) error {
	if l.media.dir == "" {
		return nil
	}
	_, done, err := l.GetMeta(ctx, coverPathsMeta)
	if err != nil {
		return fmt.Errorf("read cover path marker: %w", err)
	}
	if done {
		return nil
	}
	rows, err := l.coverRows(ctx)
	if err != nil {
		return err
	}
	var requeue []int64
	for _, row := range rows {
		if _, ok := l.media.relPath(row.path); ok {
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
	return l.SetMeta(ctx, coverPathsMeta, nowStamp())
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
