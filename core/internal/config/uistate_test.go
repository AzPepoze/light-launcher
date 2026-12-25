package config

import (
	"maps"
	"path/filepath"
	"testing"
)

func TestUIStateMergeKeepsOtherValuesAcrossStarts(t *testing.T) {
	path := filepath.Join(t.TempDir(), "ui-state.json")
	if err := NewUIStateStore(path).Merge(map[string]string{"theme": "light", "size": "1"}); err != nil {
		t.Fatal(err)
	}
	if err := NewUIStateStore(path).Merge(map[string]string{"size": "2"}); err != nil {
		t.Fatal(err)
	}

	want := map[string]string{"theme": "light", "size": "2"}
	if got := NewUIStateStore(path).Load(); !maps.Equal(got, want) {
		t.Fatalf("Load = %v, want %v", got, want)
	}
}

func TestUIStateBrokenFileGivesAnEmptyMap(t *testing.T) {
	path := filepath.Join(t.TempDir(), "ui-state.json")
	writeRaw(t, path, `{broken`)

	if got := NewUIStateStore(path).Load(); got == nil || len(got) != 0 {
		t.Fatalf("Load = %v, want an empty map", got)
	}
}
