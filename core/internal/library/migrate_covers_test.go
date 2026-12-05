package library

import (
	"bytes"
	"context"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"sync/atomic"
	"testing"
	"time"
)

var testPNG = []byte("\x89PNG\r\n\x1a\nfake-png-bytes")

// coverTestDirs is one database and media folder, reused across a close and reopen.
type coverTestDirs struct {
	db    string
	media string
	other string
}

func newCoverTestDirs(t *testing.T) coverTestDirs {
	t.Helper()
	root := t.TempDir()
	return coverTestDirs{
		db:    filepath.Join(root, "library.db"),
		media: filepath.Join(root, "media"),
		other: filepath.Join(root, "other-app", "covers"),
	}
}

// openCoverTestLibrary opens the library on the test folders. The library closes when the test ends.
func openCoverTestLibrary(t *testing.T, dirs coverTestDirs) *Library {
	t.Helper()
	lib, err := Open(context.Background(), Options{DBPath: dirs.db, MediaDir: dirs.media})
	if err != nil {
		t.Fatalf("open library: %v", err)
	}
	t.Cleanup(func() { lib.Close() })
	return lib
}

// writeOutsideCover writes an image file in another app's folder and returns its path.
func writeOutsideCover(t *testing.T, dirs coverTestDirs, name string) string {
	t.Helper()
	if err := os.MkdirAll(dirs.other, 0o755); err != nil {
		t.Fatal(err)
	}
	path := filepath.Join(dirs.other, name)
	if err := os.WriteFile(path, testPNG, 0o644); err != nil {
		t.Fatal(err)
	}
	return path
}

// setLegacyCover writes a cover path straight to the row, as builds before the copy did, and clears
// the marker so the next open runs the migration again.
func setLegacyCover(t *testing.T, lib *Library, id int64, path string) {
	t.Helper()
	setRawCover(t, lib, id, path)
	if _, err := lib.db.ExecContext(context.Background(), `delete from meta where key = ?`, coverPathsMeta); err != nil {
		t.Fatal(err)
	}
}

func setRawCover(t *testing.T, lib *Library, id int64, path string) {
	t.Helper()
	if _, err := lib.Patch(context.Background(), id, Patch{CoverPath: &path}); err != nil {
		t.Fatal(err)
	}
}

func storedCover(t *testing.T, lib *Library, id int64) string {
	t.Helper()
	game, err := lib.Get(context.Background(), id)
	if err != nil {
		t.Fatal(err)
	}
	if game.CoverPath == nil {
		return ""
	}
	return *game.CoverPath
}

// legacyLibrary creates a library whose games still hold covers outside the media folder.
func legacyLibrary(t *testing.T, dirs coverTestDirs) *Library {
	t.Helper()
	first, err := Open(context.Background(), Options{DBPath: dirs.db, MediaDir: dirs.media})
	if err != nil {
		t.Fatal(err)
	}
	return first
}

func TestMigrateCoverPathsCopiesOutsideCover(t *testing.T) {
	dirs := newCoverTestDirs(t)
	first := legacyLibrary(t, dirs)
	game := upsertGame(t, first, "1", "Copied")
	outside := writeOutsideCover(t, dirs, "copied.png")
	setLegacyCover(t, first, game.ID, outside)
	if err := first.Close(); err != nil {
		t.Fatal(err)
	}

	lib := openCoverTestLibrary(t, dirs)
	stored := storedCover(t, lib, game.ID)
	if _, ok := lib.media.relPath(stored); !ok {
		t.Fatalf("cover path %s is outside the media folder", stored)
	}
	copied, err := os.ReadFile(stored)
	if err != nil {
		t.Fatalf("read copied cover: %v", err)
	}
	if !bytes.Equal(copied, testPNG) {
		t.Error("copied bytes differ from the original")
	}
	original, err := os.ReadFile(outside)
	if err != nil {
		t.Fatalf("outside cover was removed: %v", err)
	}
	if !bytes.Equal(original, testPNG) {
		t.Error("outside cover was changed")
	}
}

func TestMigrateCoverPathsRequeuesMissingCover(t *testing.T) {
	var hits atomic.Int32
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hits.Add(1)
		w.Header().Set("Content-Type", "image/png")
		w.Write(testPNG)
	}))
	defer server.Close()

	dirs := newCoverTestDirs(t)
	first := legacyLibrary(t, dirs)
	game := upsertGame(t, first, "2", "Missing")
	coverURL := server.URL + "/cover.png"
	if _, err := first.Patch(context.Background(), game.ID, Patch{CoverURL: &coverURL}); err != nil {
		t.Fatal(err)
	}
	setLegacyCover(t, first, game.ID, filepath.Join(dirs.other, "gone.png"))
	if err := first.Close(); err != nil {
		t.Fatal(err)
	}

	lib := openCoverTestLibrary(t, dirs)
	deadline := time.Now().Add(5 * time.Second)
	for storedCover(t, lib, game.ID) == "" && time.Now().Before(deadline) {
		time.Sleep(10 * time.Millisecond)
	}
	stored := storedCover(t, lib, game.ID)
	if stored == "" {
		t.Fatal("missing cover was not downloaded again from its cover URL")
	}
	if _, ok := lib.media.relPath(stored); !ok {
		t.Errorf("re-downloaded cover %s is outside the media folder", stored)
	}
	if hits.Load() != 1 {
		t.Errorf("cover URL requests = %d, want 1", hits.Load())
	}
}

func TestMigrateCoverPathsKeepsInsideCover(t *testing.T) {
	dirs := newCoverTestDirs(t)
	first := legacyLibrary(t, dirs)
	game := upsertGame(t, first, "3", "Inside")
	inside := filepath.Join(dirs.media, "covers", "inside.png")
	if err := os.MkdirAll(filepath.Dir(inside), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(inside, testPNG, 0o644); err != nil {
		t.Fatal(err)
	}
	setLegacyCover(t, first, game.ID, inside)
	if err := first.Close(); err != nil {
		t.Fatal(err)
	}

	lib := openCoverTestLibrary(t, dirs)
	if stored := storedCover(t, lib, game.ID); stored != inside {
		t.Errorf("cover path = %s, want unchanged %s", stored, inside)
	}
}

func TestMigrateCoverPathsRunsOnce(t *testing.T) {
	dirs := newCoverTestDirs(t)
	first := legacyLibrary(t, dirs)
	game := upsertGame(t, first, "4", "Once")
	setLegacyCover(t, first, game.ID, writeOutsideCover(t, dirs, "first.png"))
	if err := first.Close(); err != nil {
		t.Fatal(err)
	}
	openCoverTestLibrary(t, dirs)
	later := writeOutsideCover(t, dirs, "later.png")
	reopened := legacyLibrary(t, dirs)
	setRawCover(t, reopened, game.ID, later)
	if err := reopened.Close(); err != nil {
		t.Fatal(err)
	}

	again := openCoverTestLibrary(t, dirs)
	if stored := storedCover(t, again, game.ID); stored != later {
		t.Errorf("second start changed the cover path to %s, want %s", stored, later)
	}
}

func TestSetCoverFileCopiesOutsidePath(t *testing.T) {
	dirs := newCoverTestDirs(t)
	lib := openCoverTestLibrary(t, dirs)
	game := upsertGame(t, lib, "5", "Write")
	outside := writeOutsideCover(t, dirs, "write.png")

	updated, err := lib.setCoverFile(context.Background(), game.ID, outside)
	if err != nil {
		t.Fatal(err)
	}
	if updated.CoverPath == nil {
		t.Fatal("cover path was not stored")
	}
	if _, ok := lib.media.relPath(*updated.CoverPath); !ok {
		t.Errorf("stored cover %s is outside the media folder", *updated.CoverPath)
	}
	if _, err := os.Stat(*updated.CoverPath); err != nil {
		t.Errorf("copied cover missing: %v", err)
	}
}
