package assist

import (
	"encoding/json"
	"fmt"
	"os"
)

// Cookie is one login cookie the launcher hands to the assist window.
type Cookie struct {
	Name   string `json:"name"`
	Value  string `json:"value"`
	Domain string `json:"domain"`
	Path   string `json:"path"`
}

// AddingLoginCookiesMessage is the log line both shells write when login cookies are added.
const AddingLoginCookiesMessage = "adding %d login cookies"

// TakeCookies reads the cookie file the launcher wrote and deletes it, even when it cannot be parsed.
func TakeCookies(path string) ([]Cookie, error) {
	raw, readErr := os.ReadFile(path)
	removeErr := os.Remove(path)
	if readErr != nil {
		return nil, fmt.Errorf("read cookie file: %w", readErr)
	}
	if removeErr != nil {
		return nil, fmt.Errorf("remove cookie file: %w", removeErr)
	}
	var cookies []Cookie
	if err := json.Unmarshal(raw, &cookies); err != nil {
		return nil, fmt.Errorf("parse cookie file: %w", err)
	}
	for index := range cookies {
		cookies[index].Path = pathOrRoot(cookies[index].Path)
	}
	return cookies, nil
}

func pathOrRoot(path string) string {
	if path == "" {
		return "/"
	}
	return path
}
