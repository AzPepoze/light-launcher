package appsvc

import (
	"path/filepath"
	"testing"
)

func TestIconCacheKeyChangesWhenFileChanges(t *testing.T) {
	t.Setenv("XDG_CACHE_HOME", t.TempDir())
	base := iconCacheBase("/games/a.exe", fileStamp{mtimeMs: 1000, size: 10})
	if got := iconCacheBase("/games/a.exe", fileStamp{mtimeMs: 1000, size: 10}); got != base {
		t.Error("the same file and stamp must give the same cache key")
	}
	if got := iconCacheBase("/games/a.exe", fileStamp{mtimeMs: 2000, size: 10}); got == base {
		t.Error("a new mtime must give a new cache key")
	}
	if got := iconCacheBase("/games/a.exe", fileStamp{mtimeMs: 1000, size: 11}); got == base {
		t.Error("a new size must give a new cache key")
	}
	if got := iconCacheBase("/games/b.exe", fileStamp{mtimeMs: 1000, size: 10}); got == base {
		t.Error("another path must give a new cache key")
	}
}

func TestIconCacheLivesInPersistentCacheFolder(t *testing.T) {
	cacheHome := t.TempDir()
	t.Setenv("XDG_CACHE_HOME", cacheHome)
	want := filepath.Join(cacheHome, "light-launcher", "icons")
	if got := iconCacheDirectory(); got != want {
		t.Fatalf("icon cache = %q, want %q", got, want)
	}
}
