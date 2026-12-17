package logfmt

import "regexp"

// ============================
// Config
// ============================

var ansiPattern = regexp.MustCompile("\x1b\\[[0-9;]*[A-Za-z]")

// linePattern matches "HH:MM:SS[.mmm] LEVEL [category] message", the format of every logger here.
var linePattern = regexp.MustCompile(`^\d{2}:\d{2}:\d{2}(?:\.\d{3})? +(DEBUG|INFO|WARN|ERROR) +\[([^\]]*)\] ?(.*)$`)

// gluePrefix is the "(process:N): " that GLib puts in front of its messages.
var gluePrefix = regexp.MustCompile(`^\(process:\d+\): `)

// glueStamp is the clock GLib puts after its domain, such as "Gtk-WARNING **: 20:11:58.281: ".
var glueStamp = regexp.MustCompile(`\d{2}:\d{2}:\d{2}(?:\.\d+)?: `)

// ============================
// Types
// ============================

// Entry is one line that was already written in the logger format.
type Entry struct {
	Level    Level
	Category string
	Message  string
}

// ============================
// Main logic
// ============================

// ParseLine reads a line in the logger format. ANSI colors are ignored.
func ParseLine(line string) (Entry, bool) {
	match := linePattern.FindStringSubmatch(StripANSI(line))
	if match == nil {
		return Entry{}, false
	}
	level, ok := levelNamed(match[1])
	if !ok {
		return Entry{}, false
	}
	return Entry{Level: level, Category: match[2], Message: match[3]}, true
}

// StripANSI removes color and cursor escape codes.
func StripANSI(text string) string {
	return ansiPattern.ReplaceAllString(text, "")
}

// CleanGLib drops the "(process:N): " prefix and the clock inside a GLib or GTK warning.
func CleanGLib(line string) string {
	text := gluePrefix.ReplaceAllString(line, "")
	return glueStamp.ReplaceAllString(text, "")
}

func levelNamed(name string) (Level, bool) {
	for _, level := range []Level{LevelDebug, LevelInfo, LevelWarn, LevelError} {
		if level.String() == name {
			return level, true
		}
	}
	return LevelInfo, false
}
