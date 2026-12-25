package gamescope

import (
	"os"
	"path/filepath"
	"reflect"
	"runtime"
	"testing"

	"light-launcher/core/internal/types"
)

func optionsWithForceGrab() types.LaunchOptions {
	return types.LaunchOptions{
		Extras: types.ExtrasConfig{
			Gamescope: types.GamescopeConfig{
				Enabled:         true,
				ForceGrabCursor: true,
			},
		},
	}
}

func TestBuildInstanceArgsPassesForceGrabCursor(t *testing.T) {
	got := NewAdapter().BuildInstanceArgs(optionsWithForceGrab())
	want := []string{"--gamescope", "--gs-force-grab-cursor"}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("args = %v, want %v", got, want)
	}
}

func TestWrapCommandPassesForceGrabCursor(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("gamescope runs on Linux only")
	}
	dir := t.TempDir()
	script := filepath.Join(dir, "gamescope")
	if err := os.WriteFile(script, []byte("#!/bin/sh\n"), 0755); err != nil {
		t.Fatalf("write fake gamescope: %v", err)
	}
	t.Setenv("PATH", dir)

	got := NewAdapter().WrapCommand(optionsWithForceGrab(), []string{"umu-run", "game.exe"})
	want := []string{"gamescope", "--force-grab-cursor", "--", "env", "umu-run", "game.exe"}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("command = %v, want %v", got, want)
	}
}

func TestExtractOptionsReadsForceGrabCursor(t *testing.T) {
	adapter := NewAdapter()
	adapter.forceGrabCursor = true

	options := types.LaunchOptions{}
	adapter.ExtractOptions(&options)

	if !options.Extras.Gamescope.ForceGrabCursor {
		t.Error("ForceGrabCursor was not read from the flag")
	}
}
