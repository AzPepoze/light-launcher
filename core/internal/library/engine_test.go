package library

import (
	"context"
	"path/filepath"
	"testing"
)

func TestNormalizeEngine(t *testing.T) {
	tests := []struct {
		raw  string
		want string
	}{
		{"Ren'Py", "Ren'Py"},
		{"renpy", "Ren'Py"},
		{"  RENPY  ", "Ren'Py"},
		{"ren'py", "Ren'Py"},
		{"ren py", "Ren'Py"},
		{"RPG Maker", "RPG Maker"},
		{"rpg maker", "RPG Maker"},
		{"RPGM", "RPG Maker"},
		{"RPG Maker MZ", "RPG Maker"},
		{"rpg maker vx ace", "RPG Maker"},
		{"unity", "Unity"},
		{"Unreal Engine", "Unreal Engine"},
		{"UE4", "Unreal Engine"},
		{"ue5", "Unreal Engine"},
		{"Godot Engine", "Godot"},
		{"Flash", "Flash"},
		{"QSP", "QSP"},
		{"html", "HTML"},
		{"HTML5", "HTML"},
		{"java", "Java"},
		{"Wolf RPG", "Wolf RPG"},
		{"wolfrpg", "Wolf RPG"},
		{"TyranoBuilder", "TyranoBuilder"},
		{"tyrano", "TyranoBuilder"},
		{"Others", "Others"},
		{"", ""},
		{"   ", ""},
		{`"`, ""},
		{".", ""},
		{"4", ""},
		{", now the engine is t", ""},
		{"Unity Pro", ""},
	}
	for _, tt := range tests {
		if got := normalizeEngine(tt.raw); got != tt.want {
			t.Errorf("normalizeEngine(%q) = %q, want %q", tt.raw, got, tt.want)
		}
	}
}

func TestUpsertStoresKnownEngineName(t *testing.T) {
	ctx := context.Background()
	lib, err := Open(ctx, Options{DBPath: filepath.Join(t.TempDir(), "library.db")})
	if err != nil {
		t.Fatal(err)
	}
	defer lib.Close()
	id := cleanupAddGame(t, lib, "f95", "1", "Engine Game")
	if _, err := lib.Upsert(ctx, engineDTO("f95", "1", "renpy")); err != nil {
		t.Fatalf("upsert renpy: %v", err)
	}
	if got := storedEngine(t, lib, id); got != "Ren'Py" {
		t.Errorf("stored engine = %v, want Ren'Py", got)
	}
	if _, err := lib.Upsert(ctx, engineDTO("f95", "1", ", now the engine is t")); err != nil {
		t.Fatalf("upsert junk: %v", err)
	}
	if got := storedEngine(t, lib, id); got != "Ren'Py" {
		t.Errorf("junk engine overwrote the stored one: %v", got)
	}
}

// pluginEngines are the engine names the itch and f95 plugins send. Each must survive normalizeEngine.
var pluginEngines = []string{
	"Unity", "Ren'Py", "Godot", "Unreal Engine", "GameMaker", "RPG Maker", "Construct",
	"LÖVE", "MonoGame", "HTML5", "Flash", "Java", "PICO-8",
	"Unity", "Ren'Py", "RPG Maker", "Unreal Engine", "Godot", "Flash", "QSP", "HTML",
}

func TestPluginEngineNamesAreKept(t *testing.T) {
	for _, raw := range pluginEngines {
		if got := normalizeEngine(raw); got == "" {
			t.Errorf("plugin engine %q normalizes to nothing and would be cleared", raw)
		}
	}
}
