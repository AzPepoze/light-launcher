package plugins

import (
	"strings"
	"testing"
)

func TestParseManifestKeepsValidGuide(t *testing.T) {
	data := manifestWith(t, map[string]any{
		"guide": map[string]any{
			"intro": "Sign in first.",
			"steps": []any{map[string]any{"title": "Open the site", "body": "Go to the page.", "link": "https://example.com"}},
			"account": map[string]any{
				"steps": []any{map[string]any{"title": "Log in"}},
			},
		},
	})
	manifest, err := ParseManifest(data)
	if err != nil {
		t.Fatalf("ParseManifest: %v", err)
	}
	if manifest.Guide == nil || manifest.Guide.Intro != "Sign in first." {
		t.Fatalf("guide = %+v", manifest.Guide)
	}
	if len(manifest.Guide.Steps) != 1 || manifest.Guide.Steps[0].Link != "https://example.com" {
		t.Errorf("steps = %+v", manifest.Guide.Steps)
	}
	if manifest.Guide.Account == nil || len(manifest.Guide.Account.Steps) != 1 {
		t.Errorf("account = %+v", manifest.Guide.Account)
	}
}

func TestParseManifestDropsInvalidGuideButLoads(t *testing.T) {
	cases := map[string]map[string]any{
		"link not https": {"steps": []any{map[string]any{"title": "Open", "link": "http://example.com"}}},
		"empty title":    {"steps": []any{map[string]any{"title": " "}}},
		"intro too long": {"intro": strings.Repeat("a", 601)},
		"body too long":  {"steps": []any{map[string]any{"title": "Open", "body": strings.Repeat("a", 1001)}}},
		"too many steps": {"steps": manySteps(21)},
	}
	for name, guide := range cases {
		data := manifestWith(t, map[string]any{"guide": guide})
		manifest, err := ParseManifest(data)
		if err != nil {
			t.Errorf("%s: plugin must still load, got %v", name, err)
			continue
		}
		if manifest.Guide != nil {
			t.Errorf("%s: guide must be dropped", name)
		}
	}
}

func TestParseManifestKeepsGuideAccountActions(t *testing.T) {
	data := manifestWith(t, map[string]any{
		"guide": map[string]any{
			"account": map[string]any{
				"intro":   "Sign in first.",
				"actions": []any{"import-key"},
			},
		},
	})
	manifest, err := ParseManifest(data)
	if err != nil {
		t.Fatalf("ParseManifest: %v", err)
	}
	if manifest.Guide == nil || manifest.Guide.Account == nil {
		t.Fatalf("guide = %+v, want account kept", manifest.Guide)
	}
	if got := manifest.Guide.Account.Actions; len(got) != 1 || got[0] != "import-key" {
		t.Errorf("actions = %v", got)
	}
}

func TestParseManifestDropsGuideWithUnknownAction(t *testing.T) {
	data := manifestWith(t, map[string]any{
		"guide": map[string]any{
			"account": map[string]any{"actions": []any{"no-such-command"}},
		},
	})
	manifest, err := ParseManifest(data)
	if err != nil {
		t.Fatalf("plugin must still load, got %v", err)
	}
	if manifest.Guide != nil {
		t.Errorf("guide must be dropped for an unknown action")
	}
}

func TestParseManifestDropsGuideWithTooManyActions(t *testing.T) {
	data := manifestWith(t, map[string]any{
		"guide": map[string]any{
			"account": map[string]any{"actions": []any{"import-key", "import-key", "import-key", "import-key", "import-key"}},
		},
	})
	manifest, err := ParseManifest(data)
	if err != nil {
		t.Fatalf("plugin must still load, got %v", err)
	}
	if manifest.Guide != nil {
		t.Errorf("guide must be dropped for more than 4 actions")
	}
}

func TestParseManifestGuideWithoutActionsIsFine(t *testing.T) {
	data := manifestWith(t, map[string]any{
		"guide": map[string]any{
			"account": map[string]any{"steps": []any{map[string]any{"title": "Log in"}}},
		},
	})
	manifest, err := ParseManifest(data)
	if err != nil {
		t.Fatalf("ParseManifest: %v", err)
	}
	if manifest.Guide == nil || len(manifest.Guide.Account.Actions) != 0 {
		t.Errorf("guide = %+v, want kept with no actions", manifest.Guide)
	}
}

func TestParseManifestWithoutGuideHasNilGuide(t *testing.T) {
	manifest, err := ParseManifest(manifestWith(t, map[string]any{}))
	if err != nil {
		t.Fatalf("ParseManifest: %v", err)
	}
	if manifest.Guide != nil {
		t.Errorf("guide = %+v, want nil", manifest.Guide)
	}
}

func manySteps(count int) []any {
	steps := make([]any, count)
	for i := range steps {
		steps[i] = map[string]any{"title": "Step"}
	}
	return steps
}
