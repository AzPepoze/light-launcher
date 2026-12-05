package library

import (
	"bytes"
	"context"
	"io/fs"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"light-launcher/core/internal/contract"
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
	for _, key := range []string{coverPathsMeta, coverPathsRelativeMeta} {
		if _, err := lib.db.ExecContext(context.Background(), `delete from meta where key = ?`, key); err != nil {
			t.Fatal(err)
		}
	}
}

func setRawCover(t *testing.T, lib *Library, id int64, path string) {
	t.Helper()
	if _, err := lib.Patch(context.Background(), id, Patch{CoverPath: &path}); err != nil {
		t.Fatal(err)
	}
}

// storedCoverFile resolves the stored cover of a game to its file in the media folder.
func storedCoverFile(t *testing.T, lib *Library, id int64) string {
	t.Helper()
	file, ok := lib.media.abs(storedCover(t, lib, id))
	if !ok {
		t.Fatalf("stored cover %q does not resolve inside the media folder", storedCover(t, lib, id))
	}
	return file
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
	if filepath.IsAbs(storedCover(t, lib, game.ID)) {
		t.Fatalf("cover path %s is absolute", storedCover(t, lib, game.ID))
	}
	copied, err := os.ReadFile(storedCoverFile(t, lib, game.ID))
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
	if filepath.IsAbs(stored) {
		t.Errorf("re-downloaded cover %s is absolute", stored)
	}
	if hits.Load() != 1 {
		t.Errorf("cover URL requests = %d, want 1", hits.Load())
	}
}

func TestMigrateCoverPathsRelativizesInsideCover(t *testing.T) {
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
	if stored := storedCover(t, lib, game.ID); stored != "covers/inside.png" {
		t.Errorf("cover path = %s, want covers/inside.png", stored)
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
	if filepath.IsAbs(*updated.CoverPath) {
		t.Errorf("stored cover %s is absolute", *updated.CoverPath)
	}
	if _, err := os.Stat(storedCoverFile(t, lib, game.ID)); err != nil {
		t.Errorf("copied cover missing: %v", err)
	}
}

func copyTree(t *testing.T, src, dst string) {
	t.Helper()
	err := filepath.WalkDir(src, func(file string, entry fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		rel, err := filepath.Rel(src, file)
		if err != nil {
			return err
		}
		target := filepath.Join(dst, rel)
		if entry.IsDir() {
			return os.MkdirAll(target, 0o755)
		}
		body, err := os.ReadFile(file)
		if err != nil {
			return err
		}
		return os.WriteFile(target, body, 0o644)
	})
	if err != nil {
		t.Fatalf("copy %s: %v", src, err)
	}
}

func TestAttachCoverStoresRelativePath(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "image/png")
		w.Write(testPNG)
	}))
	defer server.Close()

	dirs := newCoverTestDirs(t)
	lib := openCoverTestLibrary(t, dirs)
	game := upsertGame(t, lib, "7", "Relative")
	coverURL := server.URL + "/cover.png"
	if _, err := lib.Patch(context.Background(), game.ID, Patch{CoverURL: &coverURL}); err != nil {
		t.Fatal(err)
	}
	game, err := lib.Get(context.Background(), game.ID)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := lib.AttachCover(context.Background(), game); err != nil {
		t.Fatal(err)
	}
	stored := storedCover(t, lib, game.ID)
	if filepath.IsAbs(stored) || !strings.HasPrefix(stored, "covers/") || !strings.HasSuffix(stored, ".png") {
		t.Errorf("stored cover = %q, want a covers/ path", stored)
	}
	if _, ok := lib.CoverFile(game.ID); !ok {
		t.Error("CoverFile does not resolve the stored cover")
	}
}

func TestCoverResolvesAfterDataFolderMoves(t *testing.T) {
	var hits atomic.Int32
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hits.Add(1)
		w.Header().Set("Content-Type", "image/png")
		w.Write(testPNG)
	}))
	defer server.Close()

	dirs := newCoverTestDirs(t)
	first := legacyLibrary(t, dirs)
	id, err := first.Store.Upsert(context.Background(), contract.GameDTO{Source: "manual", SourceID: "8", URL: "file://8", Title: "Moved"})
	if err != nil {
		t.Fatal(err)
	}
	game, err := first.Store.Get(context.Background(), id)
	if err != nil {
		t.Fatal(err)
	}
	coverURL := server.URL + "/cover.png"
	if _, err := first.Patch(context.Background(), game.ID, Patch{CoverURL: &coverURL}); err != nil {
		t.Fatal(err)
	}
	game, err = first.Get(context.Background(), game.ID)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := first.AttachCover(context.Background(), game); err != nil {
		t.Fatal(err)
	}
	if err := first.Close(); err != nil {
		t.Fatal(err)
	}

	dataRoot := filepath.Dir(dirs.db)
	moveRoot := t.TempDir()
	copyTree(t, dataRoot, moveRoot)
	if err := os.RemoveAll(dataRoot); err != nil {
		t.Fatal(err)
	}
	moved := coverTestDirs{db: filepath.Join(moveRoot, "library.db"), media: filepath.Join(moveRoot, "media")}
	lib := openCoverTestLibrary(t, moved)

	file, ok := lib.CoverFile(game.ID)
	if !ok {
		t.Fatalf("cover did not resolve after the data folder moved; stored %q", storedCover(t, lib, game.ID))
	}
	if !strings.HasPrefix(file, moved.media+string(filepath.Separator)) {
		t.Errorf("cover file %s is not in the moved media folder %s", file, moved.media)
	}
	body, err := os.ReadFile(file)
	if err != nil || !bytes.Equal(body, testPNG) {
		t.Errorf("moved cover bytes differ or are missing: %v", err)
	}
	if hits.Load() != 1 {
		t.Errorf("cover URL requests = %d, want 1 (no re-download after the move)", hits.Load())
	}
}

func TestRelativizeCoverPathsRewritesStalePath(t *testing.T) {
	dirs := newCoverTestDirs(t)
	first := legacyLibrary(t, dirs)
	game := upsertGame(t, first, "9", "Stale")
	cover := filepath.Join(dirs.media, "covers", "stale.png")
	if err := os.MkdirAll(filepath.Dir(cover), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(cover, testPNG, 0o644); err != nil {
		t.Fatal(err)
	}
	stale := filepath.Join(t.TempDir(), "old-install", "covers", "stale.png")
	setLegacyCover(t, first, game.ID, stale)
	if err := first.Close(); err != nil {
		t.Fatal(err)
	}

	lib := openCoverTestLibrary(t, dirs)
	if stored := storedCover(t, lib, game.ID); stored != "covers/stale.png" {
		t.Errorf("cover path = %q, want covers/stale.png", stored)
	}
	if _, ok := lib.CoverFile(game.ID); !ok {
		t.Error("rewritten cover does not resolve")
	}
}

func TestRelativizeCoverPathsRunsOnce(t *testing.T) {
	dirs := newCoverTestDirs(t)
	first := legacyLibrary(t, dirs)
	game := upsertGame(t, first, "10", "Once Relative")
	cover := filepath.Join(dirs.media, "covers", "again.png")
	if err := os.MkdirAll(filepath.Dir(cover), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(cover, testPNG, 0o644); err != nil {
		t.Fatal(err)
	}
	stale := filepath.Join(t.TempDir(), "old-install", "covers", "again.png")
	setLegacyCover(t, first, game.ID, stale)
	if err := first.Close(); err != nil {
		t.Fatal(err)
	}

	second := legacyLibrary(t, dirs)
	if stored := storedCover(t, second, game.ID); stored != "covers/again.png" {
		t.Fatalf("first run cover path = %q, want covers/again.png", stored)
	}
	setRawCover(t, second, game.ID, stale)
	if err := second.Close(); err != nil {
		t.Fatal(err)
	}

	again := openCoverTestLibrary(t, dirs)
	if stored := storedCover(t, again, game.ID); stored != stale {
		t.Errorf("second start changed the cover path to %s, want %s", stored, stale)
	}
}
