package config

import (
	"encoding/json"
	"strings"
	"testing"

	"light-launcher/core/internal/types"
)

func TestDefaultSettingsHaveCoverLimits(t *testing.T) {
	settings := DefaultSettings()
	if settings.CoverMaxSizeMB == nil || *settings.CoverMaxSizeMB != coverMaxSizeMBDefault {
		t.Fatalf("cover max size = %v, want %d", settings.CoverMaxSizeMB, coverMaxSizeMBDefault)
	}
	if settings.CoverTimeoutSeconds == nil || *settings.CoverTimeoutSeconds != coverTimeoutSecondsDefault {
		t.Fatalf("cover timeout = %v, want %d", settings.CoverTimeoutSeconds, coverTimeoutSecondsDefault)
	}
}

func TestNormalizeClampsCoverLimits(t *testing.T) {
	tests := []struct {
		name        string
		size, timeo *int
		wantSize    int
		wantTimeo   int
	}{
		{"missing uses defaults", nil, nil, coverMaxSizeMBDefault, coverTimeoutSecondsDefault},
		{"below range clamps to min", ptrInt(0), ptrInt(1), coverMaxSizeMBMin, coverTimeoutSecondsMin},
		{"above range clamps to max", ptrInt(999), ptrInt(9999), coverMaxSizeMBMax, coverTimeoutSecondsMax},
		{"in range is kept", ptrInt(64), ptrInt(300), 64, 300},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			settings := &types.AppSettings{CoverMaxSizeMB: tt.size, CoverTimeoutSeconds: tt.timeo}
			normalizeCoverLimits(settings)
			if *settings.CoverMaxSizeMB != tt.wantSize || *settings.CoverTimeoutSeconds != tt.wantTimeo {
				t.Fatalf("got %d MB and %d s, want %d MB and %d s",
					*settings.CoverMaxSizeMB, *settings.CoverTimeoutSeconds, tt.wantSize, tt.wantTimeo)
			}
		})
	}
}

func TestNormalizeCoverLimitsReportsChanges(t *testing.T) {
	inRange := &types.AppSettings{CoverMaxSizeMB: ptrInt(32), CoverTimeoutSeconds: ptrInt(120)}
	if normalizeCoverLimits(inRange) {
		t.Error("in-range limits must not report a change")
	}
	outOfRange := &types.AppSettings{CoverMaxSizeMB: ptrInt(500), CoverTimeoutSeconds: ptrInt(120)}
	if !normalizeCoverLimits(outOfRange) {
		t.Error("an out-of-range limit must report a change")
	}
}

func TestCoverLimitsUseTheWireKeys(t *testing.T) {
	data, err := json.Marshal(DefaultSettings())
	if err != nil {
		t.Fatal(err)
	}
	for _, want := range []string{`"CoverMaxSizeMB":32`, `"CoverTimeoutSeconds":120`} {
		if !strings.Contains(string(data), want) {
			t.Errorf("settings JSON lacks %s", want)
		}
	}
}
