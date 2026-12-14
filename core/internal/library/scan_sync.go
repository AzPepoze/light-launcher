package library

import (
	"context"
	"database/sql"
	"fmt"

	"light-launcher/core/internal/config"
	"light-launcher/core/internal/types"
)

// ============================
// Config
// ============================

// updateScannedSQL refreshes a scanned row. It keeps the user's title when the row is pinned.
const updateScannedSQL = `update games set
	install_dir=?, exe_path=?, exe_args=?, origin=case when origin='hand' then 'hand' else 'scan' end,
	source_kind='local', folder_path=?, scan_folder=?, root_key=?, exe_key=?, install_dir_key=?,
	scan_folder_key=?, last_seen_at=?, missing_since=null, miss_count=0, local_config=?,
	title=case when pinned=1 then title else ? end, updated_at=?
	where id=?`

// insertScannedSQL adds a scanned game as a new local row. It returns the id.
const insertScannedSQL = `insert into games
	(source, source_id, url, title, install_dir, exe_path, exe_args, added_at, updated_at,
	 origin, source_kind, folder_path, scan_folder, root_key, exe_key, install_dir_key,
	 scan_folder_key, last_seen_at, pinned, local_config)
	values ('manual',?,'',?,?,?,?,?,?,'scan','local',?,?,?,?,?,?,?,0,?)
	returning id`

// ============================
// Types
// ============================

// scanState is what one scan sync knows about the library. It is read once per transaction and
// kept in step with every write, so a scanned game needs no lookup query. The row statements are
// prepared once per transaction and reused for every game.
type scanState struct {
	ignored   map[string]bool
	rows      map[int64]localKeys
	byRoot    map[string]int64
	byExe     map[string]int64
	launchers map[int64]map[string]types.Launcher
	update    *sql.Stmt
	insert    *sql.Stmt
}

// localKeys are the keys that find a local row.
type localKeys struct {
	rootKey string
	exeKey  string
}

// ============================
// Helpers
// ============================

// launcherSet is the set of launchers replaceLaunchersTx stores, keyed by path. The first path of
// a key is kept, and later entries with the same key only change the name, kind and primary flag.
func launcherSet(launchers []types.Launcher) map[string]types.Launcher {
	set := map[string]types.Launcher{}
	for _, launcher := range launchers {
		if launcher.Path == "" {
			continue
		}
		key := config.PathKey(launcher.Path)
		if existing, ok := set[key]; ok {
			existing.Name, existing.Kind, existing.Primary = launcher.Name, launcher.Kind, launcher.Primary
			set[key] = existing
			continue
		}
		set[key] = launcher
	}
	return set
}

func sameLauncherSet(a, b map[string]types.Launcher) bool {
	if len(a) != len(b) {
		return false
	}
	for key, launcher := range a {
		if other, ok := b[key]; !ok || other != launcher {
			return false
		}
	}
	return true
}

func scannedUpdateArgs(id int64, row localRow, now string) []any {
	return []any{
		row.InstallDir, row.ExePath, nullIfEmpty(row.ExeArgs), row.FolderPath, nullIfEmpty(row.ScanFolder),
		row.RootKey, row.ExeKey, row.InstallDirKey, nullIfEmpty(row.ScanFolderKey), now,
		string(row.LocalConfig), row.Title, now, id,
	}
}

func scannedInsertArgs(row localRow, now string) []any {
	return []any{
		row.SourceID, row.Title, row.InstallDir, row.ExePath, nullIfEmpty(row.ExeArgs), now, now,
		row.FolderPath, nullIfEmpty(row.ScanFolder), row.RootKey, row.ExeKey, row.InstallDirKey,
		nullIfEmpty(row.ScanFolderKey), now, string(row.LocalConfig),
	}
}

// updateScannedTx refreshes one scanned row inside a transaction.
func updateScannedTx(ctx context.Context, tx *sql.Tx, id int64, row localRow) error {
	_, err := tx.ExecContext(ctx, updateScannedSQL, scannedUpdateArgs(id, row, nowStamp())...)
	return err
}

// insertScannedTx adds a scanned game as a new local row inside a transaction and returns its id.
func insertScannedTx(ctx context.Context, tx *sql.Tx, row localRow) (int64, error) {
	var id int64
	err := tx.QueryRowContext(ctx, insertScannedSQL, scannedInsertArgs(row, nowStamp())...).Scan(&id)
	if err != nil {
		return 0, fmt.Errorf("save scanned game %q: %w", row.Title, err)
	}
	return id, nil
}

// ============================
// Main logic
// ============================

// newScanState prepares the row statements and loads the ignored paths, the local rows and their launchers.
// Prepared statements are closed when the transaction ends.
func newScanState(ctx context.Context, tx *sql.Tx) (*scanState, error) {
	update, err := tx.PrepareContext(ctx, updateScannedSQL)
	if err != nil {
		return nil, err
	}
	insert, err := tx.PrepareContext(ctx, insertScannedSQL)
	if err != nil {
		return nil, err
	}
	st := &scanState{update: update, insert: insert}
	if err := st.reload(ctx, tx); err != nil {
		return nil, err
	}
	return st, nil
}

// reload reads the ignored paths, the local rows and their launchers again.
func (st *scanState) reload(ctx context.Context, tx *sql.Tx) error {
	st.ignored = map[string]bool{}
	st.rows = map[int64]localKeys{}
	st.byRoot = map[string]int64{}
	st.byExe = map[string]int64{}
	st.launchers = map[int64]map[string]types.Launcher{}
	if err := st.loadIgnored(ctx, tx); err != nil {
		return err
	}
	if err := st.loadRows(ctx, tx); err != nil {
		return err
	}
	return st.loadLaunchers(ctx, tx)
}

func (st *scanState) loadIgnored(ctx context.Context, tx *sql.Tx) error {
	rows, err := tx.QueryContext(ctx, `select path_key from ignored_paths`)
	if err != nil {
		return err
	}
	defer rows.Close()
	for rows.Next() {
		var key string
		if err := rows.Scan(&key); err != nil {
			return err
		}
		st.ignored[key] = true
	}
	return rows.Err()
}

func (st *scanState) loadRows(ctx context.Context, tx *sql.Tx) error {
	rows, err := tx.QueryContext(ctx, `select id, root_key, exe_key from games where source_kind = 'local' order by id`)
	if err != nil {
		return err
	}
	defer rows.Close()
	for rows.Next() {
		var id int64
		var root, exe sql.NullString
		if err := rows.Scan(&id, &root, &exe); err != nil {
			return err
		}
		st.index(id, localKeys{rootKey: root.String, exeKey: exe.String})
	}
	return rows.Err()
}

func (st *scanState) loadLaunchers(ctx context.Context, tx *sql.Tx) error {
	rows, err := tx.QueryContext(ctx, `select game_id, path_key, path, name, kind, primary_launcher from game_launchers`)
	if err != nil {
		return err
	}
	defer rows.Close()
	for rows.Next() {
		var gameID int64
		var key string
		var launcher types.Launcher
		var kind string
		var primary int
		if err := rows.Scan(&gameID, &key, &launcher.Path, &launcher.Name, &kind, &primary); err != nil {
			return err
		}
		launcher.Kind = types.LauncherKind(kind)
		launcher.Primary = primary == 1
		if st.launchers[gameID] == nil {
			st.launchers[gameID] = map[string]types.Launcher{}
		}
		st.launchers[gameID][key] = launcher
	}
	return rows.Err()
}

// index records a row under its keys. When an executable is shared, the first row keeps it.
func (st *scanState) index(id int64, keys localKeys) {
	st.rows[id] = keys
	if keys.rootKey != "" {
		st.byRoot[keys.rootKey] = id
	}
	if _, taken := st.byExe[keys.exeKey]; !taken && keys.exeKey != "" {
		st.byExe[keys.exeKey] = id
	}
}

// unindex forgets a row's keys before they change or the row goes away.
func (st *scanState) unindex(id int64) {
	keys := st.rows[id]
	if st.byRoot[keys.rootKey] == id {
		delete(st.byRoot, keys.rootKey)
	}
	if st.byExe[keys.exeKey] == id {
		delete(st.byExe, keys.exeKey)
	}
	delete(st.rows, id)
}

func (st *scanState) isIgnored(row localRow) bool {
	return st.ignored[row.RootKey] || st.ignored[row.ExeKey]
}

// upsertScanned saves one scanned game. It refreshes the row with the same game root, adopts the
// hand-added row with the same executable, and inserts a new row otherwise.
func (st *scanState) upsertScanned(ctx context.Context, row localRow) (string, int64, error) {
	if id, ok := st.byRoot[row.RootKey]; ok {
		return "updated", id, st.refresh(ctx, id, row)
	}
	if id, ok := st.byExe[row.ExeKey]; ok {
		return "adopted", id, st.refresh(ctx, id, row)
	}
	var id int64
	if err := st.insert.QueryRowContext(ctx, scannedInsertArgs(row, nowStamp())...).Scan(&id); err != nil {
		return "", 0, fmt.Errorf("save scanned game %q: %w", row.Title, err)
	}
	st.index(id, localKeys{rootKey: row.RootKey, exeKey: row.ExeKey})
	return "added", id, nil
}

func (st *scanState) refresh(ctx context.Context, id int64, row localRow) error {
	if _, err := st.update.ExecContext(ctx, scannedUpdateArgs(id, row, nowStamp())...); err != nil {
		return err
	}
	st.unindex(id)
	st.index(id, localKeys{rootKey: row.RootKey, exeKey: row.ExeKey})
	return nil
}

// syncLaunchers stores the launchers of one game. It writes them only when they differ from the stored ones.
func (st *scanState) syncLaunchers(ctx context.Context, tx *sql.Tx, id int64, launchers []types.Launcher) error {
	want := launcherSet(launchers)
	if sameLauncherSet(want, st.launchers[id]) {
		return nil
	}
	if err := replaceLaunchersTx(ctx, tx, id, launchers); err != nil {
		return err
	}
	st.launchers[id] = want
	return nil
}
