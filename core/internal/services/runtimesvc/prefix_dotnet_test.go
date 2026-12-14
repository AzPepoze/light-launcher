package runtimesvc

import (
	"errors"
	"os"
	"path/filepath"
	"testing"

	"light-launcher/core/internal/api"
)

func writeUserReg(t *testing.T, content string) string {
	t.Helper()
	prefix := t.TempDir()
	if err := os.WriteFile(filepath.Join(prefix, userRegFileName), []byte(content), 0644); err != nil {
		t.Fatal(err)
	}
	return prefix
}

func TestPrefixForcesNativeMscoree(t *testing.T) {
	tests := []struct {
		name    string
		content string
		want    bool
	}{
		{
			name: "star key in DllOverrides",
			content: "[Software\\\\Wine\\\\DllOverrides] 1700000000\n" +
				"\"*mscoree\"=\"native\"\n",
			want: true,
		},
		{
			name: "plain key with CRLF and upper case",
			content: "[Software\\\\Wine\\\\DllOverrides] 1\r\n" +
				"  \"MSCOREE\"=\"NATIVE\"  \r\n",
			want: true,
		},
		{
			name: "override in another section",
			content: "[Software\\\\Wine\\\\Other] 1\n" +
				"\"*mscoree\"=\"native\"\n",
			want: false,
		},
		{
			name: "override after a later section header",
			content: "[Software\\\\Wine\\\\DllOverrides] 1\n" +
				"\"*winex11.drv\"=\"\"\n" +
				"[Software\\\\Other] 2\n" +
				"\"*mscoree\"=\"native\"\n",
			want: false,
		},
		{
			name: "builtin value is not forced native",
			content: "[Software\\\\Wine\\\\DllOverrides] 1\n" +
				"\"*mscoree\"=\"builtin\"\n",
			want: false,
		},
		{
			name:    "empty user.reg",
			content: "",
			want:    false,
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			prefix := writeUserReg(t, tt.content)
			if got := prefixForcesNativeMscoree(prefix); got != tt.want {
				t.Fatalf("prefixForcesNativeMscoree = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestPrefixForcesNativeMscoreeWithoutUserReg(t *testing.T) {
	if prefixForcesNativeMscoree(t.TempDir()) {
		t.Fatal("prefix without user.reg reported a native mscoree override")
	}
}

func TestDotNetReadyErrorDecision(t *testing.T) {
	tests := []struct {
		name         string
		isDotNet     bool
		forcesNative bool
		hasMscoree   bool
		hasFramework bool
		wantBlocked  bool
	}{
		{"native exe, no override", false, false, false, false, false},
		{"native exe, override, nothing installed", false, true, false, false, false},
		{".NET exe, no override", true, false, false, false, false},
		{".NET exe, override, mscoree and WPF present", true, true, true, true, false},
		{".NET exe, override, no framework", true, true, true, false, true},
		{".NET exe, override, no native mscoree", true, true, false, true, true},
		{".NET exe, override, nothing installed", true, true, false, false, true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := dotNetReadyError(tt.isDotNet, tt.forcesNative, tt.hasMscoree, tt.hasFramework)
			if (err != nil) != tt.wantBlocked {
				t.Fatalf("dotNetReadyError = %v, want blocked %v", err, tt.wantBlocked)
			}
			if tt.wantBlocked && api.ErrorCodeOf(err) != dotNetMissingCode {
				t.Fatalf("error code = %q, want %q", api.ErrorCodeOf(err), dotNetMissingCode)
			}
		})
	}
}

func TestIsDotNetExeFalseForNonPE(t *testing.T) {
	path := filepath.Join(t.TempDir(), "game.exe")
	if err := os.WriteFile(path, []byte("not a portable executable"), 0644); err != nil {
		t.Fatal(err)
	}
	if isDotNetExe(path) {
		t.Fatal("non-PE file reported as .NET")
	}
}

func TestIsDotNetExeFalseForMissingFile(t *testing.T) {
	if isDotNetExe(filepath.Join(t.TempDir(), "missing.exe")) {
		t.Fatal("missing file reported as .NET")
	}
}

func TestCheckDotNetReadyAllowsNonDotNetExe(t *testing.T) {
	prefix := writeUserReg(t, "[Software\\\\Wine\\\\DllOverrides] 1\n\"*mscoree\"=\"native\"\n")
	path := filepath.Join(t.TempDir(), "game.exe")
	if err := os.WriteFile(path, []byte("MZ not really"), 0644); err != nil {
		t.Fatal(err)
	}
	if err := CheckDotNetReady(prefix, path); err != nil {
		t.Fatalf("CheckDotNetReady = %v, want nil for a non-.NET exe", err)
	}
}

func TestDotNetMissingErrorIsCoded(t *testing.T) {
	if api.ErrorCodeOf(errDotNetMissing) != "dotnet_missing" {
		t.Fatalf("code = %q", api.ErrorCodeOf(errDotNetMissing))
	}
	if errors.Unwrap(errDotNetMissing) == nil {
		t.Fatal("coded error lost its message")
	}
}
