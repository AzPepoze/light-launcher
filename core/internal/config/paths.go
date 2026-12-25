package config

import (
	"path/filepath"
)

func GetBaseDirectory() string {
	return filepath.Join(configHome(), AppName)
}

func GetConfigDirectory() string {
	return filepath.Join(GetBaseDirectory(), ConfigDirName)
}

func GetPrefixBaseDirectory() string {
	return filepath.Join(GetBaseDirectory(), PrefixesDirName)
}

func GetLogsDirectory() string {
	return filepath.Join(GetBaseDirectory(), LogsDirName)
}

// GetCacheDirectory is the launcher's cache root. It lives in the user cache folder and survives reboots.
func GetCacheDirectory() string {
	return filepath.Join(cacheHome(), AppName)
}

func SettingsFilePath() string {
	return filepath.Join(GetBaseDirectory(), "settings.json")
}

// UIStateFilePath holds the values the UI remembers.
func UIStateFilePath() string {
	return filepath.Join(GetBaseDirectory(), "ui-state.json")
}

func ActivityFilePath() string {
	return filepath.Join(GetBaseDirectory(), "activity.json")
}

// DriveSetupFilePath is the launcher-wide list of drives linked into every prefix.
func DriveSetupFilePath() string {
	return filepath.Join(GetBaseDirectory(), "drive-setup.json")
}
