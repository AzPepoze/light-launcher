package logfmt

import (
	"fmt"
	"os"
	"testing"
	"time"
)

var fixedTime = time.Date(2026, 1, 1, 12, 34, 56, 789_000_000, time.Local)

func lookupFrom(values map[string]string) func(string) (string, bool) {
	return func(key string) (string, bool) {
		value, ok := values[key]
		return value, ok
	}
}

func regularFile(t *testing.T) *os.File {
	t.Helper()
	file, err := os.CreateTemp(t.TempDir(), "out")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { file.Close() })
	return file
}

func TestFormatLinePlain(t *testing.T) {
	got := FormatLine(fixedTime, LevelInfo, "f95", "hi", false)
	if got != "12:34:56.789 INFO  [f95] hi\n" {
		t.Fatalf("plain line = %q", got)
	}
}

func TestFormatLineColorUsesLevelAndCategoryColors(t *testing.T) {
	got := FormatLine(fixedTime, LevelWarn, "gtk", "blocked", true)
	want := AnsiDim + "12:34:56.789" + AnsiReset + " " + levelColors[LevelWarn] + "WARN " + AnsiReset +
		" " + CategoryColor("gtk") + AnsiBold + "[gtk]" + AnsiReset + " blocked\n"
	if got != want {
		t.Fatalf("colored line = %q, want %q", got, want)
	}
}

func TestColorEnabledRules(t *testing.T) {
	console, err := os.OpenFile(os.DevNull, os.O_WRONLY, 0)
	if err != nil {
		t.Fatal(err)
	}
	defer console.Close()

	if !ColorEnabled(console, lookupFrom(nil)) {
		t.Fatal("terminal without NO_COLOR should get colors")
	}
	if ColorEnabled(console, lookupFrom(map[string]string{"NO_COLOR": "1"})) {
		t.Fatal("NO_COLOR should turn colors off")
	}
	file := regularFile(t)
	if ColorEnabled(file, lookupFrom(nil)) {
		t.Fatal("a pipe or file without FORCE_COLOR should not get colors")
	}
	if !ColorEnabled(file, lookupFrom(map[string]string{"FORCE_COLOR": "1"})) {
		t.Fatal("FORCE_COLOR should turn colors on for a pipe")
	}
	if ColorEnabled(file, lookupFrom(map[string]string{"FORCE_COLOR": "0"})) {
		t.Fatal("FORCE_COLOR=0 should not turn colors on")
	}
}

func TestCategoryColorIsStableAndPinned(t *testing.T) {
	first := CategoryColor("f95")
	if second := CategoryColor("f95"); second != first {
		t.Fatalf("same category, different colors: %q and %q", first, second)
	}
	// Pinned value shared with the SDK logger test: a change here recolors every category.
	const want = "\x1b[38;2;223;196;238m"
	if first != want {
		t.Fatalf("CategoryColor(f95) = %q, want %q", first, want)
	}
}

func TestCategoryColorIsPastel(t *testing.T) {
	for _, category := range []string{"api", "games", "downloads", "plugins", "shell"} {
		r, g, b := rgbOf(t, CategoryColor(category))
		if max(r, g, b) < 200 || min(r, g, b) < 100 {
			t.Fatalf("%s is not pastel: %d,%d,%d", category, r, g, b)
		}
	}
}

func rgbOf(t *testing.T, code string) (int, int, int) {
	t.Helper()
	var r, g, b int
	if _, err := fmt.Sscanf(code, "\x1b[38;2;%d;%d;%dm", &r, &g, &b); err != nil {
		t.Fatalf("parse %q: %v", code, err)
	}
	return r, g, b
}

func TestParseLineReadsBothFormats(t *testing.T) {
	cases := map[string]Entry{
		"20:11:58 INFO  [f95] ready (F95 Zone 1.1.0)":                                               {LevelInfo, "f95", "ready (F95 Zone 1.1.0)"},
		"\x1b[2m15:04:05.000\x1b[0m \x1b[38;2;255;224;130mWARN \x1b[0m \x1b[1m[gtk]\x1b[0m blocked": {LevelWarn, "gtk", "blocked"},
	}
	for line, want := range cases {
		got, ok := ParseLine(line)
		if !ok || got != want {
			t.Fatalf("ParseLine(%q) = %+v, %v; want %+v", line, got, ok, want)
		}
	}
}

func TestParseLineRejectsOtherText(t *testing.T) {
	for _, line := range []string{
		"",
		"(process:96059): Gtk-WARNING **: 20:11:58.281: Theme parser error",
		"fixture plugin started",
		"20:11:58 TRACE [x] nope",
	} {
		if _, ok := ParseLine(line); ok {
			t.Fatalf("expected %q to be rejected", line)
		}
	}
}

func TestCleanGLibDropsPrefixAndClock(t *testing.T) {
	got := CleanGLib("(process:96059): Gtk-WARNING **: 20:11:58.281: Theme parser error: gtk.css:312")
	if got != "Gtk-WARNING **: Theme parser error: gtk.css:312" {
		t.Fatalf("CleanGLib = %q", got)
	}
}
