package library

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"time"
)

// ============================
// Config
// ============================

// coverRetryBase is the wait after the first failed cover download. Each later failure doubles it.
const coverRetryBase = time.Hour

// coverRetryMax caps the wait between two tries of a dead cover URL.
const coverRetryMax = 7 * 24 * time.Hour

// ============================
// Helpers
// ============================

// coverRetryDelay returns how long to wait after the given number of failed downloads of one URL.
func coverRetryDelay(failures int) time.Duration {
	delay := coverRetryBase
	for i := 1; i < failures; i++ {
		delay *= 2
		if delay >= coverRetryMax {
			return coverRetryMax
		}
	}
	return delay
}

// ============================
// Main logic
// ============================

// StartCoverSweep queues the cover of every game that has a remote cover but no local file and is
// due for a try. It runs in the background, so the caller never waits for it.
func (l *Library) StartCoverSweep() {
	go func() {
		if err := l.enqueueMissingCovers(l.artwork.ctx); err != nil {
			warnUnlessStopped(l.artwork.ctx, "queue missing covers: %v", err)
		}
	}()
}

// enqueueMissingCovers queues the artwork job of each game returned by missingCoverIDs.
func (l *Library) enqueueMissingCovers(ctx context.Context) error {
	ids, err := l.missingCoverIDs(ctx, stamp(l.now()))
	if err != nil {
		return err
	}
	l.startArtworkFor(ids)
	return nil
}

// missingCoverIDs lists the games whose remote cover has no local file and that are not waiting out
// a backoff after a failed download. A changed cover URL is due at once.
func (l *Library) missingCoverIDs(ctx context.Context, now string) ([]int64, error) {
	rows, err := l.db.QueryContext(ctx, `select id from games
		where cover_url is not null and cover_url <> '' and cover_path is null
		and (cover_failed_url is null or cover_failed_url <> cover_url or cover_retry_at is null or cover_retry_at <= ?)
		order by id`, now)
	if err != nil {
		return nil, fmt.Errorf("read missing covers: %w", err)
	}
	defer rows.Close()
	var ids []int64
	for rows.Next() {
		var id int64
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		ids = append(ids, id)
	}
	return ids, rows.Err()
}

// noteCoverFailure records a failed cover download so the next try waits for the backoff.
func (l *Library) noteCoverFailure(ctx context.Context, game Game) {
	if ctx.Err() != nil {
		return
	}
	if err := l.recordCoverFailure(ctx, game); err != nil {
		warnUnlessStopped(ctx, "record cover failure for game %d: %v", game.ID, err)
	}
}

// recordCoverFailure counts one more failure of the game's current cover URL and sets its next try.
func (l *Library) recordCoverFailure(ctx context.Context, game Game) error {
	var failures int
	err := l.db.QueryRowContext(ctx,
		`select cover_fail_count from games where id = ? and cover_failed_url = cover_url`, game.ID,
	).Scan(&failures)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return fmt.Errorf("read cover failures: %w", err)
	}
	failures++
	retryAt := stamp(l.now().Add(coverRetryDelay(failures)))
	_, err = l.db.ExecContext(ctx,
		`update games set cover_failed_url = ?, cover_fail_count = ?, cover_retry_at = ? where id = ?`,
		*game.CoverURL, failures, retryAt, game.ID)
	if err != nil {
		return fmt.Errorf("save cover failure: %w", err)
	}
	return nil
}
