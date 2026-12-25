//go:build linux

package main

import "testing"

func TestTypedAddress(t *testing.T) {
	cases := map[string]string{
		"example.com":              "https://example.com",
		"  https://example.com/a ": "https://example.com/a",
		"http://example.com":       "http://example.com",
		"ftp://example.com":        "",
		"":                         "",
		"   ":                      "",
	}
	for input, want := range cases {
		if got := typedAddress(input); got != want {
			t.Errorf("typedAddress(%q) = %q, want %q", input, got, want)
		}
	}
}
