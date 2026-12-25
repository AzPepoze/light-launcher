package downloads

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"sync"
	"testing"
	"time"
)

// blockingInstaller reports each job it starts and then waits until unblock is called.
type blockingInstaller struct {
	started chan InstallJob
	release chan struct{}
	once    sync.Once
}

func (b *blockingInstaller) Install(_ context.Context, job InstallJob) error {
	b.started <- job
	<-b.release
	return nil
}

func (b *blockingInstaller) unblock() {
	b.once.Do(func() { close(b.release) })
}

func newBlockingInstaller() *blockingInstaller {
	return &blockingInstaller{started: make(chan InstallJob, 4), release: make(chan struct{})}
}

func waitForStart(t *testing.T, b *blockingInstaller) InstallJob {
	t.Helper()
	select {
	case job := <-b.started:
		return job
	case <-time.After(installWait):
		t.Fatal("install did not start")
	}
	return InstallJob{}
}

func TestInstallRefusesSecondInstallOfSameRowOrGame(t *testing.T) {
	store := NewMemoryStore()
	installer := newBlockingInstaller()
	m := installManager(t, store, installer)
	t.Cleanup(installer.unblock)
	first, _ := finishedRow(t, store, StateDone, 0, true)
	sameRow, _ := finishedRow(t, store, StateDone, 0, true)
	otherGame, _ := finishedRow(t, store, StateDone, 0, true)
	archive := filepath.Join(t.TempDir(), "Pack.zip")
	writeArchive(t, archive)

	if err := m.InstallFinished(context.Background(), first, 4); err != nil {
		t.Fatalf("first install: %v", err)
	}
	waitForStart(t, installer)

	if err := m.InstallFinished(context.Background(), first, 4); !errors.Is(err, ErrAlreadyInstalling) {
		t.Fatalf("same row: error = %v, want ErrAlreadyInstalling", err)
	}
	if err := m.InstallFinished(context.Background(), sameRow, 4); !errors.Is(err, ErrAlreadyInstalling) {
		t.Fatalf("same game, other row: error = %v, want ErrAlreadyInstalling", err)
	}
	if err := m.InstallArchive(4, archive); !errors.Is(err, ErrAlreadyInstalling) {
		t.Fatalf("picked file for same game: error = %v, want ErrAlreadyInstalling", err)
	}
	if err := m.InstallFinished(context.Background(), otherGame, 5); err != nil {
		t.Fatalf("other game: %v", err)
	}
	waitForStart(t, installer)
}

func TestShutdownWaitsForRunningInstall(t *testing.T) {
	store := NewMemoryStore()
	installer := newBlockingInstaller()
	m := installManager(t, store, installer)
	t.Cleanup(installer.unblock)
	archive := filepath.Join(t.TempDir(), "Pack.zip")
	writeArchive(t, archive)
	if err := m.InstallArchive(4, archive); err != nil {
		t.Fatalf("InstallArchive: %v", err)
	}
	waitForStart(t, installer)

	short, cancel := context.WithTimeout(context.Background(), 50*time.Millisecond)
	defer cancel()
	if err := m.Shutdown(short); err == nil {
		t.Fatal("Shutdown returned while an install was still running")
	}
	installer.unblock()
	if err := m.Shutdown(context.Background()); err != nil {
		t.Fatalf("Shutdown after the install ended: %v", err)
	}
}

func writeArchive(t *testing.T, path string) {
	t.Helper()
	if err := os.WriteFile(path, []byte("zip"), 0o644); err != nil {
		t.Fatal(err)
	}
}
