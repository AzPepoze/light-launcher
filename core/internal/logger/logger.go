package logger

import (
	"fmt"
	"io"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"

	"light-launcher/shell/common/logfmt"
)

type Level = logfmt.Level

const (
	LevelDebug = logfmt.LevelDebug
	LevelInfo  = logfmt.LevelInfo
	LevelWarn  = logfmt.LevelWarn
	LevelError = logfmt.LevelError
)

var (
	mu               sync.Mutex
	logFile          *os.File
	currentPath      string
	minLevel                   = LevelDebug
	outWriter        io.Writer = os.Stderr
	colorOn                    = logfmt.ColorEnabled(os.Stderr, os.LookupEnv)
	notificationIcon string
	notifier         func(msg string)
)

// SetNotificationIcon sets the icon that NotifySend shows. It does not turn on notifications by itself.
func SetNotificationIcon(iconPath string) {
	mu.Lock()
	defer mu.Unlock()
	notificationIcon = iconPath
}

// SetNotifier sets the function that gets every error message. Nil, the default, means no notifications.
func SetNotifier(fn func(msg string)) {
	mu.Lock()
	defer mu.Unlock()
	notifier = fn
}

func Init(logDir string, fileName string, keepCount int) error {
	mu.Lock()
	defer mu.Unlock()

	if err := os.MkdirAll(logDir, 0755); err != nil {
		return fmt.Errorf("failed to create log directory: %w", err)
	}

	if logFile != nil {
		logFile.Close()
		logFile = nil
	}

	cleanupLogs(logDir, keepCount)

	logPath := filepath.Join(logDir, fileName)
	file, err := os.OpenFile(logPath, os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0666)
	if err != nil {
		return fmt.Errorf("failed to open log file: %w", err)
	}

	logFile = file
	currentPath = logPath
	return nil
}

func Close() {
	mu.Lock()
	defer mu.Unlock()
	if logFile != nil {
		logFile.Close()
		logFile = nil
		currentPath = ""
	}
}

// Log writes one line to stderr and to the log file. Error lines also go to the notifier, if one is set.
func Log(level Level, category string, format string, args ...interface{}) {
	if !levelEnabled(level) {
		return
	}
	message := fmt.Sprintf(format, args...)
	notify := writeLine(level, category, message)
	if notify != nil {
		notify(fmt.Sprintf("[%s] %s", category, message))
	}
}

func levelEnabled(level Level) bool {
	mu.Lock()
	defer mu.Unlock()
	return level >= minLevel
}

// writeLine writes the line under the lock. It returns the notifier for error lines, so it runs after unlocking.
func writeLine(level Level, category string, message string) func(msg string) {
	mu.Lock()
	defer mu.Unlock()

	now := time.Now()
	if outWriter != nil {
		fmt.Fprint(outWriter, logfmt.FormatLine(now, level, category, message, colorOn))
	}
	if logFile != nil {
		_, _ = fmt.Fprintf(logFile, "[%s] [%-5s] [%s] %s\n", now.Format(logfmt.TimeLayout), level.String(), category, message)
		_ = logFile.Sync()
	}
	if level == LevelError {
		return notifier
	}
	return nil
}

func Debug(category string, format string, args ...interface{}) {
	Log(LevelDebug, category, format, args...)
}

func Info(category string, format string, args ...interface{}) {
	Log(LevelInfo, category, format, args...)
}

func Warn(category string, format string, args ...interface{}) {
	Log(LevelWarn, category, format, args...)
}

func Error(category string, format string, args ...interface{}) {
	Log(LevelError, category, format, args...)
}

func GetLogPath() string {
	mu.Lock()
	defer mu.Unlock()
	return currentPath
}

func TrimCurrentLogFile(maxLines int) error {
	mu.Lock()
	path := currentPath
	file := logFile
	mu.Unlock()

	if path == "" || file == nil {
		return nil
	}

	mu.Lock()
	defer mu.Unlock()

	file.Close()

	data, err := os.ReadFile(path)
	if err != nil {
		reopenFile(path)
		return err
	}

	lines := strings.Split(string(data), "\n")
	if len(lines) <= maxLines {
		return reopenFile(path)
	}

	trimmed := lines[len(lines)-maxLines:]
	trimmedData := strings.Join(trimmed, "\n")

	if err := os.WriteFile(path, []byte(trimmedData), 0666); err != nil {
		reopenFile(path)
		return err
	}

	return reopenFile(path)
}

func reopenFile(path string) error {
	file, err := os.OpenFile(path, os.O_WRONLY|os.O_APPEND, 0666)
	if err == nil {
		logFile = file
	}
	return err
}

func cleanupLogs(dir string, keep int) {
	entries, err := os.ReadDir(dir)
	if err != nil {
		return
	}
	var files []os.FileInfo
	for _, entry := range entries {
		if !entry.IsDir() && strings.HasSuffix(entry.Name(), ".log") {
			info, err := entry.Info()
			if err == nil {
				files = append(files, info)
			}
		}
	}
	if len(files) <= keep {
		return
	}
	sort.Slice(files, func(i, j int) bool {
		return files[i].ModTime().Before(files[j].ModTime())
	})
	toDelete := len(files) - keep
	for i := 0; i < toDelete; i++ {
		_ = os.Remove(filepath.Join(dir, files[i].Name()))
	}
}
