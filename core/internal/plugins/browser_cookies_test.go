package plugins

import (
	"strings"
	"testing"
)

func TestFilterBrowserCookiesKeepsTheHostAndItsParents(t *testing.T) {
	params := []browserCookieParam{
		{Name: "exact", Value: "1", Domain: "f95zone.to"},
		{Name: "parent", Value: "2", Domain: ".F95Zone.to"},
		{Name: "other", Value: "3", Domain: "evil.example"},
		{Name: "child", Value: "4", Domain: "www.f95zone.to"},
		{Name: "", Value: "5", Domain: "f95zone.to"},
		{Name: "nodomain", Value: "6", Domain: ""},
	}
	got := filterBrowserCookies("f95zone.to", params)
	if len(got) != 2 || got[0].Name != "exact" || got[1].Name != "parent" {
		t.Fatalf("kept = %+v, want exact and parent only", got)
	}
	if got[1].Domain != "f95zone.to" {
		t.Fatalf("domain = %q, want the normalized host", got[1].Domain)
	}
}

func TestFilterBrowserCookiesDropsOversizedValues(t *testing.T) {
	params := []browserCookieParam{
		{Name: "fits", Value: strings.Repeat("a", maxBrowserCookieValue), Domain: "example.com"},
		{Name: "too-big", Value: strings.Repeat("a", maxBrowserCookieValue+1), Domain: "example.com"},
	}
	got := filterBrowserCookies("example.com", params)
	if len(got) != 1 || got[0].Name != "fits" {
		t.Fatalf("kept = %+v, want only the value at the limit", got)
	}
}

func TestFilterBrowserCookiesCapsTheCount(t *testing.T) {
	params := make([]browserCookieParam, 0, maxBrowserCookies+8)
	for range maxBrowserCookies + 8 {
		params = append(params, browserCookieParam{Name: "n", Value: "v", Domain: "example.com"})
	}
	if got := filterBrowserCookies("example.com", params); len(got) != maxBrowserCookies {
		t.Fatalf("kept %d cookies, want %d", len(got), maxBrowserCookies)
	}
}

func TestFilterBrowserCookiesDefaultsThePath(t *testing.T) {
	got := filterBrowserCookies("example.com", []browserCookieParam{{Name: "n", Value: "v", Domain: "example.com"}})
	if len(got) != 1 || got[0].Path != "/" {
		t.Fatalf("kept = %+v, want path /", got)
	}
}

func TestBrowserAssistPassesOnlyUsableCookies(t *testing.T) {
	env := testEnv(t, Permissions{Browser: true}, nil)
	browser := &fakeBrowser{}
	env.deps.browser = browser

	params := map[string]any{
		"url": "https://example.com/thread",
		"cookies": []map[string]string{
			{"name": "xf_user", "value": "secret", "domain": "example.com", "path": "/"},
			{"name": "stray", "value": "secret", "domain": "other.example"},
		},
	}
	if _, err := callService(t, env, "browser.assist", params); err != nil {
		t.Fatalf("browser.assist: %v", err)
	}
	if len(browser.got.Cookies) != 1 || browser.got.Cookies[0].Name != "xf_user" {
		t.Fatalf("cookies = %+v, want only xf_user", browser.got.Cookies)
	}
}
