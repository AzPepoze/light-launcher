package plugins

import "testing"

func TestPluginLogLineKeepsSDKLevelAndDropsIdCategory(t *testing.T) {
	category, level, message := pluginLogLine("f95", "20:11:58.236 INFO  [f95] ready (F95 Zone 1.1.0)")
	if category != "plugin:f95" || level != "info" || message != "ready (F95 Zone 1.1.0)" {
		t.Fatalf("got %q %q %q", category, level, message)
	}
}

func TestPluginLogLineAddsSubCategory(t *testing.T) {
	category, level, message := pluginLogLine("f95", "12:00:00.000 WARN  [login] expired")
	if category != "plugin:f95/login" || level != "warn" || message != "expired" {
		t.Fatalf("got %q %q %q", category, level, message)
	}
}

func TestPluginLogLineKeepsRawTextAsInfo(t *testing.T) {
	category, level, message := pluginLogLine("f95", "fixture plugin started")
	if category != "plugin:f95" || level != "info" || message != "fixture plugin started" {
		t.Fatalf("got %q %q %q", category, level, message)
	}
}
