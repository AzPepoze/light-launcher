// Package logfmt holds the one terminal line format shared by every Go logger, and the parser for lines
// written in that format. The TypeScript logger in the plugin SDK must match it.
package logfmt

import (
	"fmt"
	"hash/fnv"
	"math"
	"os"
	"time"
)

// ============================
// Config
// ============================

// TimeLayout is the clock part of a line: 15:04:05.000.
const TimeLayout = "15:04:05.000"

const (
	AnsiReset = "\x1b[0m"
	AnsiDim   = "\x1b[2m"
	AnsiBold  = "\x1b[1m"
)

// Category colors are pastel: hue from the name, fixed saturation and high lightness.
const (
	pastelSaturation = 0.55
	pastelLightness  = 0.85
	hueDegrees       = 360
	sectorDegrees    = 60
)

var levelColors = map[Level]string{
	LevelDebug: "\x1b[38;2;176;190;197m",
	LevelInfo:  "\x1b[38;2;129;212;250m",
	LevelWarn:  "\x1b[38;2;255;224;130m",
	LevelError: "\x1b[38;2;239;154;154m",
}

// ============================
// Types
// ============================

// Level is the severity of one line.
type Level int

const (
	LevelDebug Level = iota
	LevelInfo
	LevelWarn
	LevelError
)

// String returns the level name as written in a line, such as INFO.
func (l Level) String() string {
	switch l {
	case LevelDebug:
		return "DEBUG"
	case LevelInfo:
		return "INFO"
	case LevelWarn:
		return "WARN"
	case LevelError:
		return "ERROR"
	default:
		return "UNKNOWN"
	}
}

// ============================
// Main logic
// ============================

// FormatLine builds one line with a newline. Colors are added only when color is set.
func FormatLine(at time.Time, level Level, category, message string, color bool) string {
	stamp := at.Format(TimeLayout)
	tag := fmt.Sprintf("%-5s", level.String())
	if !color {
		return fmt.Sprintf("%s %s [%s] %s\n", stamp, tag, category, message)
	}
	return fmt.Sprintf("%s%s%s %s%s%s %s%s[%s]%s %s\n",
		AnsiDim, stamp, AnsiReset,
		levelColors[level], tag, AnsiReset,
		CategoryColor(category), AnsiBold, category, AnsiReset,
		message)
}

// ColorEnabled reports whether lines written to out get ANSI colors.
// NO_COLOR turns colors off. FORCE_COLOR turns them on even when out is not a terminal.
func ColorEnabled(out *os.File, lookup func(key string) (string, bool)) bool {
	if value, _ := lookup("NO_COLOR"); value != "" {
		return false
	}
	if value, _ := lookup("FORCE_COLOR"); value != "" && value != "0" {
		return true
	}
	return isTerminal(out)
}

// CategoryColor returns the same 24-bit color for the same category in every run (FNV-1a hash to hue).
func CategoryColor(category string) string {
	hue := float64(fnvHash(category) % hueDegrees)
	r, g, b := hslToRGB(hue, pastelSaturation, pastelLightness)
	return fmt.Sprintf("\x1b[38;2;%d;%d;%dm", r, g, b)
}

func isTerminal(file *os.File) bool {
	info, err := file.Stat()
	return err == nil && info.Mode()&os.ModeCharDevice != 0
}

func fnvHash(text string) uint32 {
	hash := fnv.New32a()
	_, _ = hash.Write([]byte(text))
	return hash.Sum32()
}

// hslToRGB converts hue in degrees, saturation and lightness in 0..1 to 8-bit channels.
func hslToRGB(hue, saturation, lightness float64) (int, int, int) {
	chroma := (1 - math.Abs(2*lightness-1)) * saturation
	x := chroma * (1 - math.Abs(math.Mod(hue/sectorDegrees, 2)-1))
	r, g, b := sectorRGB(hue, chroma, x)
	m := lightness - chroma/2
	return channel(r + m), channel(g + m), channel(b + m)
}

// sectorRGB gives the unshifted channels for the hue sector.
func sectorRGB(hue, chroma, x float64) (float64, float64, float64) {
	switch {
	case hue < 60:
		return chroma, x, 0
	case hue < 120:
		return x, chroma, 0
	case hue < 180:
		return 0, chroma, x
	case hue < 240:
		return 0, x, chroma
	case hue < 300:
		return x, 0, chroma
	default:
		return chroma, 0, x
	}
}

func channel(value float64) int {
	return int(math.Round(value * 255))
}
