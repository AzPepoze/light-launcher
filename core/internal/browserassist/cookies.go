package browserassist

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"

	"light-launcher/core/internal/logger"
	"light-launcher/core/internal/plugins"
)

const cookieFileName = "assist-cookies.json"

type shellCookie struct {
	Name   string `json:"name"`
	Value  string `json:"value"`
	Domain string `json:"domain"`
	Path   string `json:"path"`
}

func stageCookies(profileDir string, cookies []plugins.BrowserCookie) (string, error) {
	if len(cookies) == 0 {
		return "", nil
	}
	path := filepath.Join(profileDir, cookieFileName)
	raw, err := json.Marshal(shellCookies(cookies))
	if err != nil {
		return "", fmt.Errorf("encode browser cookies: %w", err)
	}
	if err := removeStaleCookieFile(path); err != nil {
		return "", err
	}
	if err := os.WriteFile(path, raw, 0o600); err != nil {
		return "", fmt.Errorf("write browser cookies: %w", err)
	}
	return path, nil
}

func shellCookies(cookies []plugins.BrowserCookie) []shellCookie {
	out := make([]shellCookie, 0, len(cookies))
	for _, cookie := range cookies {
		out = append(out, shellCookie{Name: cookie.Name, Value: cookie.Value, Domain: cookie.Domain, Path: cookie.Path})
	}
	return out
}

func removeStaleCookieFile(path string) error {
	err := os.Remove(path)
	if err == nil || errors.Is(err, os.ErrNotExist) {
		return nil
	}
	return fmt.Errorf("remove old browser cookies: %w", err)
}

// removeCookieFile deletes the staged cookie file. The shell deletes it too; this covers a shell that never started.
func removeCookieFile(path string) {
	if path == "" {
		return
	}
	if err := removeStaleCookieFile(path); err != nil {
		logger.Debug("browser", "%v", err)
	}
}
