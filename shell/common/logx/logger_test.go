package logx

import (
	"bytes"
	"regexp"
	"strings"
	"testing"
)

var plainLinePattern = regexp.MustCompile(`^\d{2}:\d{2}:\d{2}\.\d{3} WARN  \[gtk\] blocked\n$`)

func TestWarnWritesPlainLineWithoutColor(t *testing.T) {
	var buf bytes.Buffer
	logger := &Logger{out: &buf}
	logger.Warn("gtk", "blocked")
	if !plainLinePattern.MatchString(buf.String()) {
		t.Fatalf("unexpected plain line: %q", buf.String())
	}
}

func TestColoredLoggerAddsEscapeCodes(t *testing.T) {
	var buf bytes.Buffer
	logger := &Logger{out: &buf, color: true}
	logger.Debug("gtk-native", "hello %d", 1)
	line := buf.String()
	if !strings.Contains(line, "\x1b[") || !strings.Contains(line, "[gtk-native]") || !strings.HasSuffix(line, "hello 1\n") {
		t.Fatalf("unexpected colored line: %q", line)
	}
}
