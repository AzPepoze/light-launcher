package plugins

import "strings"

const (
	maxBrowserCookies     = 32
	maxBrowserCookieValue = 4096
	defaultCookiePath     = "/"
)

// BrowserCookie is one login cookie the plugin sends into the browser window.
type BrowserCookie struct {
	Name   string
	Value  string
	Domain string
	Path   string
}

type browserCookieParam struct {
	Name   string `json:"name"`
	Value  string `json:"value"`
	Domain string `json:"domain"`
	Path   string `json:"path"`
}

// filterBrowserCookies keeps the cookies that may go to pageHost, at most maxBrowserCookies.
func filterBrowserCookies(pageHost string, params []browserCookieParam) []BrowserCookie {
	kept := make([]BrowserCookie, 0, min(len(params), maxBrowserCookies))
	for _, param := range params {
		if len(kept) == maxBrowserCookies {
			break
		}
		if !usableBrowserCookie(pageHost, param) {
			continue
		}
		kept = append(kept, BrowserCookie{
			Name:   param.Name,
			Value:  param.Value,
			Domain: normalizeCookieDomain(param.Domain),
			Path:   cookiePathOf(param.Path),
		})
	}
	return kept
}

func usableBrowserCookie(pageHost string, param browserCookieParam) bool {
	if param.Name == "" || len(param.Value) > maxBrowserCookieValue {
		return false
	}
	return domainCoversHost(normalizeCookieDomain(param.Domain), strings.ToLower(pageHost))
}

// domainCoversHost reports whether a cookie domain is the host or one of its parent domains.
func domainCoversHost(domain, host string) bool {
	if domain == "" || host == "" {
		return false
	}
	return host == domain || strings.HasSuffix(host, "."+domain)
}

func normalizeCookieDomain(domain string) string {
	return strings.TrimPrefix(strings.ToLower(strings.TrimSpace(domain)), ".")
}

func cookiePathOf(path string) string {
	if path == "" {
		return defaultCookiePath
	}
	return path
}
