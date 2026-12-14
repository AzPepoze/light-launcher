package runtimesvc

import (
	"os"
	"path/filepath"
	"testing"
)

func writeProtonBuild(t *testing.T, base, name string, withWayland bool) string {
	t.Helper()
	build := filepath.Join(base, name)
	if err := os.MkdirAll(filepath.Join(build, "files", "lib", "wine", "x86_64-unix"), 0755); err != nil {
		t.Fatalf("create build folder: %v", err)
	}
	if err := os.WriteFile(filepath.Join(build, "proton"), nil, 0644); err != nil {
		t.Fatalf("write proton script: %v", err)
	}
	if withWayland {
		driver := filepath.Join(build, "files", "lib", "wine", "x86_64-unix", "winewayland.so")
		if err := os.WriteFile(driver, nil, 0644); err != nil {
			t.Fatalf("write wayland driver: %v", err)
		}
	}
	return build
}

func TestProtonHasWayland(t *testing.T) {
	base := t.TempDir()
	withDriver := writeProtonBuild(t, base, "Proton 11.0", true)
	withoutDriver := writeProtonBuild(t, base, "Proton 9.0", false)

	if !protonHasWayland(withDriver) {
		t.Error("build with winewayland.so reported no Wayland support")
	}
	if protonHasWayland(withoutDriver) {
		t.Error("build without winewayland.so reported Wayland support")
	}
}

func TestAppendProtonToolsTagsWaylandSupport(t *testing.T) {
	base := t.TempDir()
	writeProtonBuild(t, base, "Proton 11.0", true)
	writeProtonBuild(t, base, "Proton 9.0", false)

	tools := appendProtonTools(nil, map[string]bool{}, []string{base}, true, "Steam")

	byName := map[string]bool{}
	for _, tool := range tools {
		byName[tool.Name] = tool.HasWayland
	}
	if !byName["Proton 11.0"] {
		t.Error("Proton 11.0 should be tagged with Wayland support")
	}
	if byName["Proton 9.0"] {
		t.Error("Proton 9.0 should not be tagged with Wayland support")
	}
}
