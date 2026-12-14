package library

import (
	"context"
	"database/sql"
	"fmt"
)

// engineNamesMeta guards the one-time rewrite of stored engine names. It runs on the first start
// after the update and is skipped by every later start.
const engineNamesMeta = "cleanup-engine-names-v1"

// engineChange is one stored engine that must change to its known name, or to NULL when unknown.
type engineChange struct {
	id     int64
	engine string
}

// cleanupEngineNames rewrites the stored engine of every game through normalizeEngine. Unknown
// values become NULL. It records the run in the meta table, so calling it again is a no-op.
func cleanupEngineNames(ctx context.Context, db *sql.DB) error {
	var done int
	if err := db.QueryRowContext(ctx, `select count(*) from meta where key = ?`, engineNamesMeta).Scan(&done); err != nil {
		return fmt.Errorf("read engine cleanup marker: %w", err)
	}
	if done > 0 {
		return nil
	}
	changes, err := staleEngines(ctx, db)
	if err != nil {
		return err
	}
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	for _, change := range changes {
		if _, err := tx.ExecContext(ctx, `update games set engine = ? where id = ?`, nullIfEmpty(change.engine), change.id); err != nil {
			return fmt.Errorf("rewrite engine of game %d: %w", change.id, err)
		}
	}
	if _, err := tx.ExecContext(ctx, `insert into meta (key, value) values (?, ?)
		on conflict(key) do update set value = excluded.value`,
		engineNamesMeta, nowStamp()); err != nil {
		return fmt.Errorf("mark engine cleanup: %w", err)
	}
	return tx.Commit()
}

// staleEngines lists the games whose stored engine differs from its normalized name. It reads all
// rows before the caller writes, so no read is open during the update transaction.
func staleEngines(ctx context.Context, db *sql.DB) ([]engineChange, error) {
	rows, err := db.QueryContext(ctx, `select id, engine from games where engine is not null`)
	if err != nil {
		return nil, fmt.Errorf("read engines: %w", err)
	}
	defer rows.Close()
	var changes []engineChange
	for rows.Next() {
		var id int64
		var raw string
		if err := rows.Scan(&id, &raw); err != nil {
			return nil, err
		}
		if next := normalizeEngine(raw); next != raw {
			changes = append(changes, engineChange{id: id, engine: next})
		}
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return changes, nil
}
