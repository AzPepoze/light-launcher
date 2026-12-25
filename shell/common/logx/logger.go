// Package logx writes one colored line per log entry, in the shared logfmt format. Safe for concurrent use.
package logx

import (
	"fmt"
	"io"
	"os"
	"sync"
	"time"

	"light-launcher/shell/common/logfmt"
)

// Logger writes entries to one writer. Colors follow logfmt.ColorEnabled.
type Logger struct {
	mu    sync.Mutex
	out   io.Writer
	color bool
}

// New returns a logger for out. Colors are on only when logfmt.ColorEnabled says so.
func New(out *os.File) *Logger {
	return &Logger{out: out, color: logfmt.ColorEnabled(out, os.LookupEnv)}
}

// Debug logs a debug entry.
func (l *Logger) Debug(category, format string, args ...any) {
	l.write(logfmt.LevelDebug, category, format, args...)
}

// Info logs an informational entry.
func (l *Logger) Info(category, format string, args ...any) {
	l.write(logfmt.LevelInfo, category, format, args...)
}

// Warn logs a warning entry.
func (l *Logger) Warn(category, format string, args ...any) {
	l.write(logfmt.LevelWarn, category, format, args...)
}

// Error logs an error entry.
func (l *Logger) Error(category, format string, args ...any) {
	l.write(logfmt.LevelError, category, format, args...)
}

func (l *Logger) write(level logfmt.Level, category, format string, args ...any) {
	msg := fmt.Sprintf(format, args...)
	line := logfmt.FormatLine(time.Now(), level, category, msg, l.color)

	l.mu.Lock()
	defer l.mu.Unlock()
	_, _ = io.WriteString(l.out, line)
}
