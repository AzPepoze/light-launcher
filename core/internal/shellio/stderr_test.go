package shellio

import (
	"os/exec"
	"runtime"
	"testing"
)

func TestRelayStderrDrainsChildOutputBeforeFinish(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("uses sh")
	}
	script := "i=0; while [ $i -lt 2000 ]; do echo 'Gtk-WARNING **: noise line'; echo; i=$((i+1)); done; echo done >&2"
	cmd := exec.Command("sh", "-c", script)
	finish := RelayStderr(cmd)
	if err := cmd.Run(); err != nil {
		t.Fatalf("child failed: %v", err)
	}
	finish()
}

func TestRelayStderrFinishWithoutStartDoesNotHang(t *testing.T) {
	cmd := exec.Command("sh", "-c", "true")
	finish := RelayStderr(cmd)
	finish()
}
