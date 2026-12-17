package shellio

import (
	"bufio"
	"fmt"
	"io"
	"os"
	"os/exec"
	"strings"

	"light-launcher/core/internal/logger"
	"light-launcher/shell/common/logfmt"
)

// ============================
// Config
// ============================

const (
	nativeCategory = "gtk-native"
	scanBufferSize = 64 << 10
	scanLineMax    = 1 << 20
)

// ============================
// Main logic
// ============================

// RelayStderr sends the child's stderr through the launcher logger. Call it before cmd.Start. The
// returned finish func must run after cmd.Wait; it waits until every line is relayed.
func RelayStderr(cmd *exec.Cmd) (finish func()) {
	reader, writer := io.Pipe()
	done := make(chan struct{})
	cmd.Stderr = writer
	go func() {
		defer close(done)
		relayLines(reader)
	}()
	return func() {
		_ = writer.Close()
		<-done
	}
}

func relayLines(r io.Reader) {
	scanner := bufio.NewScanner(r)
	scanner.Buffer(make([]byte, scanBufferSize), scanLineMax)
	for scanner.Scan() {
		relayLine(scanner.Text())
	}
	_, _ = io.Copy(io.Discard, r)
}

// relayLine passes logger-format lines through unchanged, drops blank lines, and logs the rest as native GTK debug lines.
func relayLine(raw string) {
	plain := logfmt.StripANSI(raw)
	if strings.TrimSpace(plain) == "" {
		return
	}
	if _, ok := logfmt.ParseLine(plain); ok {
		fmt.Fprintln(os.Stderr, raw)
		return
	}
	logger.Debug(nativeCategory, "%s", logfmt.CleanGLib(plain))
}
