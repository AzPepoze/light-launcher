package librarysvc

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"testing"
	"time"

	"light-launcher/core/internal/api"
	"light-launcher/core/internal/downloads"
	"light-launcher/core/internal/library"
)

// recordingInstaller sends every job it is asked to install onto jobs.
type recordingInstaller struct {
	jobs chan downloads.InstallJob
}

func (r recordingInstaller) Install(_ context.Context, job downloads.InstallJob) error {
	r.jobs <- job
	return nil
}

const installStartWait = 5 * time.Second

func writeFile(t *testing.T, path string) {
	t.Helper()
	if err := os.WriteFile(path, []byte("archive"), 0o644); err != nil {
		t.Fatal(err)
	}
}

func TestLibraryInstallFileRejectsBadRequests(t *testing.T) {
	lib := openLibrary(t)
	gameID := createPluginGame(t, lib)
	installer := recordingInstaller{jobs: make(chan downloads.InstallJob, 1)}
	router := api.NewRouter()
	Register(router, &recordingEvents{}, lib, fakeSources{}, installer)

	dir := t.TempDir()
	notes := filepath.Join(dir, "notes.txt")
	writeFile(t, notes)
	cases := []struct {
		name   string
		gameID int64
		path   string
		want   error
	}{
		{name: "unknown game", gameID: gameID + 1000, path: filepath.Join(dir, "Game.zip"), want: library.ErrNotFound},
		{name: "unsupported extension", gameID: gameID, path: notes, want: errUnsupportedArchive},
		{name: "missing file", gameID: gameID, path: filepath.Join(dir, "gone.zip"), want: errFileMissing},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			payload, err := json.Marshal(installFilePayload{GameID: c.gameID, Path: c.path})
			if err != nil {
				t.Fatal(err)
			}
			_, err = router.Dispatch(context.Background(), "LibraryInstallFile", payload)
			if !errors.Is(err, c.want) {
				t.Fatalf("error = %v, want %v", err, c.want)
			}
			select {
			case job := <-installer.jobs:
				t.Fatalf("install started for a rejected request: %+v", job)
			default:
			}
		})
	}
}

func TestLibraryInstallFileStartsInstallWithoutTouchingTheFile(t *testing.T) {
	lib := openLibrary(t)
	gameID := createPluginGame(t, lib)
	installer := recordingInstaller{jobs: make(chan downloads.InstallJob, 1)}
	router := api.NewRouter()
	Register(router, &recordingEvents{}, lib, fakeSources{}, installer)

	archive := filepath.Join(t.TempDir(), "Game.7z")
	writeFile(t, archive)
	payload, err := json.Marshal(installFilePayload{GameID: gameID, Path: archive})
	if err != nil {
		t.Fatal(err)
	}
	got := call(t, router, "LibraryInstallFile", string(payload)).(okResult)
	if !got.OK {
		t.Fatal("LibraryInstallFile did not report ok")
	}
	select {
	case job := <-installer.jobs:
		if job.GameID != gameID || job.Archive != archive || job.DownloadID != 0 {
			t.Fatalf("job = %+v, want game %d archive %s", job, gameID, archive)
		}
	case <-time.After(installStartWait):
		t.Fatal("install did not start")
	}
	if _, err := os.Stat(archive); err != nil {
		t.Fatalf("the picked file was removed: %v", err)
	}
}
