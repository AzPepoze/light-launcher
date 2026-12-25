package browserassist

import (
	"context"
	"os"
	"path/filepath"
	"runtime"
	"slices"
	"strings"
	"testing"

	"light-launcher/core/internal/plugins"
)

const cookieSecret = "s3cret-login-value"

func testCookies() []plugins.BrowserCookie {
	return []plugins.BrowserCookie{{Name: "xf_user", Value: cookieSecret, Domain: "example.com", Path: "/"}}
}

func TestAssistStagesCookiesAndPassesOnlyTheirPath(t *testing.T) {
	proc := newFakeProcess(`{"event":"download","url":"https://files.example/game.zip","filename":"game.zip"}`+"\n", false, nil)
	service, starter, profiles := newTestService(t, proc)
	request := testRequest(nil)
	request.Cookies = testCookies()
	wantPath := filepath.Join(profiles, "f95", cookieFileName)

	starter.inspect = func(args []string) {
		checkStagedCookieFile(t, wantPath)
		if idx := slices.Index(args, "--cookies"); idx < 0 || idx+1 >= len(args) || args[idx+1] != wantPath {
			t.Errorf("args %v do not pass --cookies %s", args, wantPath)
		}
		if strings.Contains(strings.Join(args, " "), cookieSecret) {
			t.Errorf("cookie value leaked into argv %v", args)
		}
	}
	if _, err := service.Assist(context.Background(), request); err != nil {
		t.Fatalf("Assist: %v", err)
	}
	if _, err := os.Stat(wantPath); !os.IsNotExist(err) {
		t.Fatalf("cookie file still exists after the shell stopped: %v", err)
	}
}

func checkStagedCookieFile(t *testing.T, path string) {
	t.Helper()
	info, err := os.Stat(path)
	if err != nil {
		t.Fatalf("cookie file: %v", err)
	}
	if mode := info.Mode().Perm(); runtime.GOOS != "windows" && mode != 0o600 {
		t.Errorf("cookie file mode = %o, want 600", mode)
	}
	raw, err := os.ReadFile(path)
	if err != nil {
		t.Fatalf("read cookie file: %v", err)
	}
	if !strings.Contains(string(raw), cookieSecret) || !strings.Contains(string(raw), `"domain":"example.com"`) {
		t.Errorf("cookie file = %s, want the cookie", raw)
	}
}

func TestAssistWithoutCookiesPassesNoCookieFlag(t *testing.T) {
	proc := newFakeProcess(`{"event":"download","url":"https://files.example/game.zip","filename":"game.zip"}`+"\n", false, nil)
	service, starter, profiles := newTestService(t, proc)

	if _, err := service.Assist(context.Background(), testRequest(nil)); err != nil {
		t.Fatalf("Assist: %v", err)
	}
	_, args, _ := starter.call()
	if slices.Contains(args, "--cookies") {
		t.Fatalf("args %v pass --cookies without cookies", args)
	}
	if _, err := os.Stat(filepath.Join(profiles, "f95", cookieFileName)); !os.IsNotExist(err) {
		t.Fatalf("cookie file exists without cookies: %v", err)
	}
}
