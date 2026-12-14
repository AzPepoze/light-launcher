package config

import (
	"path/filepath"

	"light-launcher/core/internal/types"
)

// defaultExcludeNames are the file name patterns skipped by executable scans.
var defaultExcludeNames = []string{
	"UnityCrashHandler*.exe",
	"unins*.exe",
	"*redist*.exe",
	"DXSETUP.exe",
	"vc_redist*.exe",
	"CrashReport*.exe",
	"UE4PrereqSetup*.exe",
	"Uninstall*.exe",
	"setup*.exe",
	"EpicGamesLauncher.exe",
	"Steam.exe",
	"Touchup.exe",
	"Cleanup.exe",
	"EasyAntiCheat*.exe",
	"BEService*.exe",
	"dotNetFx*.exe",
	"vcredist*.exe",
	"installer*.exe",
}

// legacyExcludeSets are old default lists that are replaced by defaultExcludeNames on load.
var legacyExcludeSets = [][]string{
	{"UnityCrashHandler64", "uninstall", "redist"},
}

const (
	defaultPluginIdleMinutes = 5
	maxPluginIdleMinutes     = 1440
)

// Library card width limits in px.
const (
	libraryCardSizeDefault = 160
	libraryCardSizeMin     = 100
	libraryCardSizeMax     = 260
)

// Cover download limits: size in MB and time in seconds.
const (
	coverMaxSizeMBDefault      = 32
	coverMaxSizeMBMin          = 1
	coverMaxSizeMBMax          = 200
	coverTimeoutSecondsDefault = 120
	coverTimeoutSecondsMin     = 10
	coverTimeoutSecondsMax     = 600
)

// defaultPluginIdleTimeout is the idle stop time when the settings file has no value.
func defaultPluginIdleTimeout() *int {
	minutes := defaultPluginIdleMinutes
	return &minutes
}

// defaultLibraryCardSize is the Library card width when the settings file has no value.
func defaultLibraryCardSize() *int {
	size := libraryCardSizeDefault
	return &size
}

// defaultCoverMaxSizeMB is the largest cover download when the settings file has no value.
func defaultCoverMaxSizeMB() *int {
	size := coverMaxSizeMBDefault
	return &size
}

// defaultCoverTimeoutSeconds is the cover download time limit when the settings file has no value.
func defaultCoverTimeoutSeconds() *int {
	seconds := coverTimeoutSecondsDefault
	return &seconds
}

// defaultUpdateChecks is the update check block when the settings file has none.
func defaultUpdateChecks() *types.UpdateCheckSettings {
	return &types.UpdateCheckSettings{
		Enabled:       boolPtr(types.DefaultUpdateEnabled),
		OnStartup:     boolPtr(types.DefaultUpdateOnStartup),
		IntervalHours: intPtr(types.DefaultUpdateIntervalHours),
		RecheckHours:  intPtr(types.DefaultUpdateRecheckHours),
	}
}

func boolPtr(value bool) *bool {
	return &value
}

func intPtr(value int) *int {
	return &value
}

// DefaultScanExcludeNames returns a fresh copy of the executable scan excludes.
func DefaultScanExcludeNames() []string {
	return CloneStrings(defaultExcludeNames)
}

// DefaultExtras is the extras block every new launch config starts with.
func DefaultExtras() types.ExtrasConfig {
	return types.ExtrasConfig{
		Lsfg: types.LsfgConfig{
			Multiplier: DefaultMultiplier,
			FlowScale:  "1.0",
			Pacing:     "smooth",
		},
		Gamescope: types.GamescopeConfig{
			Width:       DefaultWidth,
			Height:      DefaultHeight,
			RefreshRate: DefaultRefreshRate,
			WindowMode:  "borderless",
			Scaler:      "auto",
			Filter:      "linear",
			Sharpness:   "0",
		},
		Memory: types.MemoryConfig{
			Value: DefaultMemoryValue,
		},
	}
}

// DefaultSettings is the settings.json content for a new install.
func DefaultSettings() types.AppSettings {
	return types.AppSettings{
		TransparentMode:          true,
		NativeWayland:            false,
		OpenInBrowser:            false,
		ScanFolders:              []string{},
		ScanFolderConfigs:        []types.ScanFolderConfig{},
		Blacklist:                []string{},
		PluginIdleTimeoutMinutes: defaultPluginIdleTimeout(),
		PluginRegistryURL:        "",
		LibraryCardSize:          defaultLibraryCardSize(),
		CoverMaxSizeMB:           defaultCoverMaxSizeMB(),
		CoverTimeoutSeconds:      defaultCoverTimeoutSeconds(),
		UpdateChecks:             defaultUpdateChecks(),
	}
}

// DefaultPrefixOptions uses the default prefixes folder, even when a custom folder is set.
func DefaultPrefixOptions(prefixName string) types.LaunchOptions {
	return types.LaunchOptions{
		Name:       prefixName,
		PrefixPath: filepath.Join(GetPrefixBaseDirectory(), prefixName),
		Extras:     DefaultExtras(),
	}
}

// CloneStrings copies a string slice, keeping nil as nil.
func CloneStrings(values []string) []string {
	if values == nil {
		return nil
	}
	return append(make([]string, 0, len(values)), values...)
}
