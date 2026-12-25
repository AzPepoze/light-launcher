//go:build !windows

package plugins

import (
	"context"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"syscall"
	"testing"
	"time"
)

func TestSourceBuildTimeoutKillsTheChildProcess(t *testing.T) {
	previous := sourceStepTimeout
	sourceStepTimeout = 300 * time.Millisecond
	t.Cleanup(func() { sourceStepTimeout = previous })

	pidFile := filepath.Join(t.TempDir(), "pid")
	fakeTools(t, map[string]string{"bun": `if [ "$1" = run ]; then
sleep 30 &
echo $! > "` + pidFile + `"
wait
fi
exit 0`})
	in, _ := newTestInstaller(t)
	source := writeFolder(t, sourceFiles("demo", "1.0.0"))

	_, err := in.Install(context.Background(), source, true, testConsent)
	if err == nil || !strings.Contains(err.Error(), "stopped") {
		t.Fatalf("err = %v, want a stopped build", err)
	}
	raw, err := os.ReadFile(pidFile)
	if err != nil {
		t.Fatal(err)
	}
	pid, err := strconv.Atoi(strings.TrimSpace(string(raw)))
	if err != nil {
		t.Fatal(err)
	}
	deadline := time.Now().Add(5 * time.Second)
	for syscall.Kill(pid, 0) == nil {
		if time.Now().After(deadline) {
			t.Fatalf("child process %d is still running after the build stopped", pid)
		}
		time.Sleep(20 * time.Millisecond)
	}
}
