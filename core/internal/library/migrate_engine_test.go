package library

import (
	"context"
	"database/sql"
	"path/filepath"
	"testing"

	"light-launcher/core/internal/contract"
)

func engineDTO(source, sourceID, engine string) contract.GameDTO {
	return contract.GameDTO{Source: source, SourceID: sourceID, URL: "https://" + source + ".example/" + sourceID, Title: "Game", Engine: engine}
}

// storedEngine returns the engine column of one game: a string, or nil for NULL.
func storedEngine(t *testing.T, lib *Library, id int64) any {
	t.Helper()
	var engine sql.NullString
	if err := lib.db.QueryRowContext(context.Background(), `select engine from games where id = ?`, id).Scan(&engine); err != nil {
		t.Fatalf("read engine of game %d: %v", id, err)
	}
	if !engine.Valid {
		return nil
	}
	return engine.String
}

func TestCleanupEngineNamesRunsOnce(t *testing.T) {
	ctx := context.Background()
	path := filepath.Join(t.TempDir(), "library.db")

	first, err := Open(ctx, Options{DBPath: path})
	if err != nil {
		t.Fatal(err)
	}
	ids := map[string]int64{
		"renpy":   cleanupAddGame(t, first, "f95", "1", "Ren"),
		"rpgm":    cleanupAddGame(t, first, "f95", "2", "Rpg"),
		"junk":    cleanupAddGame(t, first, "f95", "3", "Junk"),
		"blank":   cleanupAddGame(t, first, "f95", "4", "Blank"),
		"unknown": cleanupAddGame(t, first, "f95", "5", "Unknown"),
	}
	raw := map[string]string{
		"renpy":   "renpy",
		"rpgm":    "  RPG MAKER MZ ",
		"junk":    `"`,
		"blank":   "   ",
		"unknown": "Unity Pro",
	}
	if _, err := first.db.ExecContext(ctx, `delete from meta where key = ?`, engineNamesMeta); err != nil {
		t.Fatal(err)
	}
	for key, value := range raw {
		if _, err := first.db.ExecContext(ctx, `update games set engine = ? where id = ?`, value, ids[key]); err != nil {
			t.Fatal(err)
		}
	}
	if err := first.Close(); err != nil {
		t.Fatal(err)
	}

	second, err := Open(ctx, Options{DBPath: path})
	if err != nil {
		t.Fatalf("second open: %v", err)
	}
	want := map[string]any{"renpy": "Ren'Py", "rpgm": "RPG Maker", "junk": nil, "blank": nil, "unknown": nil}
	for key, expected := range want {
		if got := storedEngine(t, second, ids[key]); got != expected {
			t.Errorf("%s engine = %v, want %v", key, got, expected)
		}
	}
	if _, err := second.db.ExecContext(ctx, `update games set engine = 'renpy' where id = ?`, ids["renpy"]); err != nil {
		t.Fatal(err)
	}
	if err := second.Close(); err != nil {
		t.Fatal(err)
	}

	third, err := Open(ctx, Options{DBPath: path})
	if err != nil {
		t.Fatalf("third open: %v", err)
	}
	defer third.Close()
	if got := storedEngine(t, third, ids["renpy"]); got != "renpy" {
		t.Errorf("cleanup ran again on a later start: engine = %v, want renpy", got)
	}
}
