package appsvc

import (
	"context"
	"errors"
	"path/filepath"
	"testing"
)

func TestRemoveGameEverywhereRemovesConfigOnlyGame(t *testing.T) {
	svc := newTestService(t)
	exe := filepath.Join(t.TempDir(), "Hand", "Hand.exe")
	cfg := newDefaultGameConfig("Hand", exe)
	if err := svc.games.Save(&cfg); err != nil {
		t.Fatalf("Save: %v", err)
	}
	svc.localView = &recordingLocalView{}

	if err := svc.removeGameEverywhere(context.Background(), exe); err != nil {
		t.Fatalf("removeGameEverywhere: %v", err)
	}
	if svc.games.Find(exe) != nil {
		t.Fatal("config still exists after removal")
	}
}

func TestRemoveGameEverywhereRemovesLocalOnlyGame(t *testing.T) {
	svc := newTestService(t)
	exe := filepath.Join(t.TempDir(), "Local", "Local.exe")
	view := &recordingLocalView{localRows: map[string]bool{exe: true}}
	svc.localView = view

	if err := svc.removeGameEverywhere(context.Background(), exe); err != nil {
		t.Fatalf("removeGameEverywhere: %v", err)
	}
	if view.localRows[exe] {
		t.Fatal("local row still exists after removal")
	}
}

func TestRemoveGameEverywhereRemovesGameInBothStores(t *testing.T) {
	svc := newTestService(t)
	exe := filepath.Join(t.TempDir(), "Both", "Both.exe")
	cfg := newDefaultGameConfig("Both", exe)
	if err := svc.games.Save(&cfg); err != nil {
		t.Fatalf("Save: %v", err)
	}
	view := &recordingLocalView{localRows: map[string]bool{exe: true}}
	svc.localView = view

	if err := svc.removeGameEverywhere(context.Background(), exe); err != nil {
		t.Fatalf("removeGameEverywhere: %v", err)
	}
	if svc.games.Find(exe) != nil || view.localRows[exe] {
		t.Fatal("game still exists in a store after removal")
	}
}

func TestRemoveGameEverywhereFailsWhenNeitherStoreHasGame(t *testing.T) {
	svc := newTestService(t)
	exe := filepath.Join(t.TempDir(), "Missing", "Missing.exe")
	svc.localView = &recordingLocalView{}

	err := svc.removeGameEverywhere(context.Background(), exe)
	if !errors.Is(err, errNoGameForPath) {
		t.Fatalf("err = %v, want errNoGameForPath", err)
	}
}
