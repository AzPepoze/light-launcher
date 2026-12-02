package library

import (
	"context"
	"os"
	"path/filepath"
	"runtime"
	"testing"
)

// gameInFolder saves a game whose install folder is dir, creating the folder with one file.
func gameInFolder(t *testing.T, lib *Library, sourceID, dir string) Game {
	t.Helper()
	if err := os.MkdirAll(dir, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "game.bin"), []byte("data"), 0o644); err != nil {
		t.Fatal(err)
	}
	game := upsertGame(t, lib, sourceID, "Installed")
	if _, err := lib.Patch(context.Background(), game.ID, Patch{InstallDir: &dir}); err != nil {
		t.Fatal(err)
	}
	return game
}

func TestRemoveGameDeletesFolderInsideGamesDir(t *testing.T) {
	games := t.TempDir()
	lib := openTestLibrary(t, Options{GamesDir: func() string { return games }})
	dir := filepath.Join(games, "Harbor")
	game := gameInFolder(t, lib, "rm-1", dir)

	deleted, err := lib.RemoveGame(context.Background(), game.ID, true)
	if err != nil {
		t.Fatal(err)
	}
	if !deleted {
		t.Error("the folder inside the games folder must be deleted")
	}
	if _, err := os.Stat(dir); !os.IsNotExist(err) {
		t.Errorf("install folder still exists: %v", err)
	}
	history, err := lib.ListDeleted(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	if len(history) != 1 || !history[0].DeletedFiles {
		t.Errorf("history = %+v, want deletedFiles true", history)
	}
}

func TestRemoveGameDeletesFolderOutsideGamesDir(t *testing.T) {
	games := t.TempDir()
	lib := openTestLibrary(t, Options{GamesDir: func() string { return games }})
	dir := filepath.Join(t.TempDir(), "Elsewhere")
	game := gameInFolder(t, lib, "rm-2", dir)

	deleted, err := lib.RemoveGame(context.Background(), game.ID, true)
	if err != nil {
		t.Fatal(err)
	}
	if !deleted {
		t.Error("a game folder outside the games folder must be deleted when no guard protects it")
	}
	if _, err := os.Stat(dir); !os.IsNotExist(err) {
		t.Errorf("install folder still exists: %v", err)
	}
	history, err := lib.ListDeleted(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	if len(history) != 1 || !history[0].DeletedFiles {
		t.Errorf("history = %+v, want deletedFiles true", history)
	}
}

func TestRemoveGameWithoutDeleteFilesKeepsFolder(t *testing.T) {
	games := t.TempDir()
	lib := openTestLibrary(t, Options{GamesDir: func() string { return games }})
	dir := filepath.Join(games, "Kept")
	game := gameInFolder(t, lib, "rm-3", dir)

	if deleted, err := lib.RemoveGame(context.Background(), game.ID, false); err != nil || deleted {
		t.Fatalf("deleted = %v, err = %v; want kept without an error", deleted, err)
	}
	if _, err := os.Stat(dir); err != nil {
		t.Errorf("folder must still exist: %v", err)
	}
}

func TestRemoveGameNeverDeletesTheGamesDirItself(t *testing.T) {
	games := t.TempDir()
	lib := openTestLibrary(t, Options{GamesDir: func() string { return games }})
	game := gameInFolder(t, lib, "rm-4", games)

	if deleted, _ := lib.RemoveGame(context.Background(), game.ID, true); deleted {
		t.Error("the games folder itself must never be deleted")
	}
	if _, err := os.Stat(games); err != nil {
		t.Errorf("games folder must still exist: %v", err)
	}
}

func TestRemoveGameRefusesFolderWithAnotherGame(t *testing.T) {
	games := t.TempDir()
	lib := openTestLibrary(t, Options{GamesDir: func() string { return games }})
	parent := filepath.Join(games, "Shared")
	child := filepath.Join(parent, "Child")
	outer := gameInFolder(t, lib, "rm-5", parent)
	gameInFolder(t, lib, "rm-6", child)

	deleted, err := lib.RemoveGame(context.Background(), outer.ID, true)
	if err != nil {
		t.Fatal(err)
	}
	if deleted {
		t.Error("a folder that holds another game must not be deleted")
	}
	for _, dir := range []string{parent, child} {
		if _, err := os.Stat(filepath.Join(dir, "game.bin")); err != nil {
			t.Errorf("files in %s must still exist: %v", dir, err)
		}
	}
}

func TestRemoveGameRefusesFolderWithLibraryDB(t *testing.T) {
	root := t.TempDir()
	dbPath := filepath.Join(root, "library.db")
	lib := openTestLibrary(t, Options{DBPath: dbPath})
	game := gameInFolder(t, lib, "rm-7", root)

	deleted, err := lib.RemoveGame(context.Background(), game.ID, true)
	if err != nil {
		t.Fatal(err)
	}
	if deleted {
		t.Error("a folder that holds the library database must not be deleted")
	}
	if _, err := os.Stat(dbPath); err != nil {
		t.Errorf("database must still exist: %v", err)
	}
	if _, err := os.Stat(filepath.Join(root, "game.bin")); err != nil {
		t.Errorf("files in the folder must still exist: %v", err)
	}
}

func TestDeletionBlockedRefusesFilesystemRoot(t *testing.T) {
	lib := openTestLibrary(t, Options{})
	root := "/"
	if runtime.GOOS == "windows" {
		root = `C:\`
	}
	if !lib.deletionBlocked(context.Background(), Game{}, root) {
		t.Errorf("deletionBlocked(%q) = false, want true", root)
	}
}

func TestDeletionBlockedRefusesHomeFolder(t *testing.T) {
	home := t.TempDir()
	t.Setenv("HOME", home)
	t.Setenv("USERPROFILE", home)
	lib := openTestLibrary(t, Options{})
	game := gameInFolder(t, lib, "rm-8", home)

	deleted, err := lib.RemoveGame(context.Background(), game.ID, true)
	if err != nil {
		t.Fatal(err)
	}
	if deleted {
		t.Error("the home folder must never be deleted")
	}
	if _, err := os.Stat(filepath.Join(home, "game.bin")); err != nil {
		t.Errorf("files in the home folder must still exist: %v", err)
	}
}
