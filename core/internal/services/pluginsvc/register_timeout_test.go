package pluginsvc

import (
	"testing"

	"light-launcher/core/internal/plugins"
)

// TestSourceCallsReportTheSourceBuildLimit checks that the calls which can clone and build a plugin
// are allowed the clone, the build and a minute more, so the UI does not cut a build short.
func TestSourceCallsReportTheSourceBuildLimit(t *testing.T) {
	router := newRouter(t)
	for _, method := range []string{"PluginPermissionsPreview", "PluginInstall", "PluginInstallOrUpdate", "PluginUpdate"} {
		if got := router.TimeoutOf(method); got != plugins.SourceCallTimeout {
			t.Errorf("TimeoutOf(%s) = %v, want %v", method, got, plugins.SourceCallTimeout)
		}
	}
}
