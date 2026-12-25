package downloads

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"testing"
	"time"
)

// recordingInstaller sends every job it is asked to install onto jobs.
type recordingInstaller struct {
	jobs chan InstallJob
}

func (r *recordingInstaller) Install(_ context.Context, job InstallJob) error {
	r.jobs <- job
	return nil
}

// failingThenRecordingInstaller fails its first installs and records every later job.
type failingThenRecordingInstaller struct {
	failures int
	jobs     chan InstallJob
}

func (f *failingThenRecordingInstaller) Install(_ context.Context, job InstallJob) error {
	if f.failures > 0 {
		f.failures--
		return errors.New("extract failed")
	}
	f.jobs <- job
	return nil
}

const installWait = 5 * time.Second

// finishedRow inserts a download row. The archive file is written unless archive is false.
func finishedRow(t *testing.T, store Store, state State, gameID int64, archive bool) (int64, string) {
	t.Helper()
	dest := filepath.Join(t.TempDir(), "Game.zip")
	if archive {
		if err := os.WriteFile(dest, []byte("zip"), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	id, err := store.Insert(context.Background(), Download{GameID: gameID, Dest: dest, Filename: "Game.zip", State: state})
	if err != nil {
		t.Fatal(err)
	}
	return id, dest
}

func installManager(t *testing.T, store Store, installer Installer) *Manager {
	t.Helper()
	m, err := NewManager(Options{Store: store, Dir: t.TempDir(), Installer: installer})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { m.Shutdown(context.Background()) })
	return m
}

func TestInstallFinishedInstallsAndPersistsGame(t *testing.T) {
	store := NewMemoryStore()
	installer := &recordingInstaller{jobs: make(chan InstallJob, 1)}
	m := installManager(t, store, installer)
	id, dest := finishedRow(t, store, StateDone, 0, true)

	if err := m.InstallFinished(context.Background(), id, 4); err != nil {
		t.Fatalf("InstallFinished: %v", err)
	}
	select {
	case job := <-installer.jobs:
		if job.GameID != 4 || job.Archive != dest || job.DownloadID != id {
			t.Fatalf("job = %+v, want game 4 archive %s download %d", job, dest, id)
		}
	case <-time.After(installWait):
		t.Fatal("install did not start")
	}
	got, _ := store.Get(context.Background(), id)
	if got.GameID != 4 || !got.Install {
		t.Fatalf("stored game = %d install = %v, want 4 and true", got.GameID, got.Install)
	}
}

func TestInstallFinishedKeepsGameTheRowHas(t *testing.T) {
	store := NewMemoryStore()
	installer := &recordingInstaller{jobs: make(chan InstallJob, 1)}
	m := installManager(t, store, installer)
	id, _ := finishedRow(t, store, StateDone, 9, true)

	if err := m.InstallFinished(context.Background(), id, 0); err != nil {
		t.Fatalf("InstallFinished: %v", err)
	}
	job := <-installer.jobs
	if job.GameID != 9 {
		t.Fatalf("job game = %d, want the row's 9", job.GameID)
	}
}

func TestInstallFinishedErrors(t *testing.T) {
	cases := []struct {
		name    string
		state   State
		row     int64
		game    int64
		archive bool
		want    error
	}{
		{name: "row not found", state: StateDone, row: -1, game: 4, archive: true, want: ErrNotFound},
		{name: "not finished", state: StateQueued, game: 4, archive: true, want: ErrNotFinished},
		{name: "no game", state: StateDone, game: 0, archive: true, want: ErrNoGame},
		{name: "archive gone", state: StateDone, game: 4, archive: false, want: ErrArchiveGone},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			store := NewMemoryStore()
			installer := &recordingInstaller{jobs: make(chan InstallJob, 1)}
			m := installManager(t, store, installer)
			id, _ := finishedRow(t, store, c.state, 0, c.archive)
			if c.row != 0 {
				id = c.row
			}

			err := m.InstallFinished(context.Background(), id, c.game)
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

func TestInstallFinishedRetriesAfterInstallFailed(t *testing.T) {
	store := NewMemoryStore()
	installer := &failingThenRecordingInstaller{failures: 1, jobs: make(chan InstallJob, 1)}
	m := installManager(t, store, installer)
	id, _ := finishedRow(t, store, StateDone, 4, true)
	ctx := context.Background()

	if err := m.InstallFinished(ctx, id, 0); err != nil {
		t.Fatalf("first InstallFinished: %v", err)
	}
	deadline := time.Now().Add(installWait)
	for {
		err := m.InstallFinished(ctx, id, 0)
		if err == nil {
			break
		}
		if !errors.Is(err, ErrAlreadyInstalling) || time.Now().After(deadline) {
			t.Fatalf("retry InstallFinished: %v", err)
		}
		time.Sleep(10 * time.Millisecond)
	}
	select {
	case job := <-installer.jobs:
		if job.DownloadID != id || job.GameID != 4 {
			t.Fatalf("retry job = %+v, want download %d game 4", job, id)
		}
	case <-time.After(installWait):
		t.Fatal("retried install did not start")
	}
}
