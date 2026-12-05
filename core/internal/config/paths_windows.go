package config

import (
	"os"
	"path/filepath"
)

// configHome returns %APPDATA%, or the default Roaming folder when it is not set.
func configHome() string {
	appData := os.Getenv("APPDATA")
	if appData != "" {
		return appData
	}
	homeDirectory, _ := os.UserHomeDir()
	return filepath.Join(homeDirectory, "AppData", "Roaming")
}

// cacheHome returns the per-user cache folder, %LOCALAPPDATA% on Windows.
func cacheHome() string {
	cacheDirectory, err := os.UserCacheDir()
	if err != nil {
		return filepath.Join(".", "cache")
	}
	return cacheDirectory
}
