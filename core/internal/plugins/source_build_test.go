package plugins

import (
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"syscall"
	"testing"
	"time"
)

// sourceFiles returns a plugin source folder with a build script, a lock file, and folders that a
// build must not carry into the package.
func sourceFiles(id, version string) map[string][]byte {
	return map[string][]byte{
		"plugin.json":               []byte(testManifest(id, version)),
		"package.json":              []byte(`{"scripts": {"build": "bun build"}}`),
		"bun.lock":                  []byte("{}\n"),
		"src/main.ts":               []byte("export {};\n"),
		".git/HEAD":                 []byte("ref: refs/heads/main\n"),
		"node_modules/dep/index.js": []byte("module.exports = 1;\n"),
		"bin/stale/" + id:           []byte("old build\n"),
	}
}

// fakeTools puts a folder of fake command scripts first on PATH. Each body runs under /bin/sh.
func fakeTools(t *testing.T, scripts map[string]string) {
	t.Helper()
	if runtime.GOOS == "windows" {
		t.Skip("fake shell tools need a POSIX shell")
	}
	dir := t.TempDir()
	for name, body := range scripts {
		if err := os.WriteFile(filepath.Join(dir, name), []byte("#!/bin/sh\n"+body+"\n"), 0o755); err != nil {
			t.Fatal(err)
		}
	}
	t.Setenv("PATH", dir+string(os.PathListSeparator)+os.Getenv("PATH"))
}

// buildingBun is a bun that logs its arguments. On "run" it writes the host program for id, then runs after.
func buildingBun(argsLog, id, after string) string {
	key := PlatformKey()
	return fmt.Sprintf(`echo "$@" >> %q
if [ "$1" = run ]; then
  mkdir -p "bin/%[2]s" && printf '#!/bin/sh\necho ok\n' > "bin/%[2]s/%[3]s" && chmod +x "bin/%[2]s/%[3]s"
  %[4]s
fi
exit 0`, argsLog, key, id, after)
}

func TestIsGitURL(t *testing.T) {
	cases := map[string]bool{
		"https://github.com/owner/repo":                                    true,
		"https://github.com/owner/repo.git":                                true,
		"https://github.com/owner/repo/":                                   true,
		"https://github.com/owner/repo.git/":                               true,
		"https://example.com/plugins/demo.git":                             true,
		"https://github.com/owner/repo/releases/download/v1/demo.llplugin": false,
		"https://github.com/owner/repo/releases":                           false,
		"https://github.com/owner":                                         false,
		"https://example.com/plugins/demo.llplugin":                        false,
		"https://example.com/plugins/demo.zip":                             false,
		"https://example.com/plugins/demo.zip?name=x.git":                  false,
		"http://github.com/owner/repo":                                     false,
		"git@github.com:owner/repo.git":                                    false,
		"/home/me/plugins/demo":                                            false,
	}
	for source, want := range cases {
		if got := isGitURL(source); got != want {
			t.Errorf("isGitURL(%q) = %v, want %v", source, got, want)
		}
	}
}

func TestBuildScriptNameFollowsTheOS(t *testing.T) {
	cases := []struct {
		goos    string
		scripts map[string]string
		want    string
	}{
		{"linux", map[string]string{"build:linux": "a", "build": "b"}, "build:linux"},
		{"linux", map[string]string{"build": "b"}, "build"},
		{"linux", map[string]string{"build:windows": "a"}, ""},
		{"windows", map[string]string{"build:windows": "a", "build": "b"}, "build:windows"},
		{"darwin", map[string]string{"build:linux": "a", "build": "b"}, "build"},
		{"darwin", map[string]string{"build:linux": "a"}, ""},
	}
	for _, tc := range cases {
		if got := buildScriptName(tc.goos, tc.scripts); got != tc.want {
			t.Errorf("buildScriptName(%s, %v) = %q, want %q", tc.goos, tc.scripts, got, tc.want)
		}
	}
}

func TestPreviewOfSourceFolderRunsNothing(t *testing.T) {
	marker := filepath.Join(t.TempDir(), "ran")
	fakeTools(t, map[string]string{"bun": "touch " + marker, "git": "touch " + marker})
	in, _ := newTestInstaller(t)
	source := writeFolder(t, sourceFiles("demo", "1.0.0"))

	preview, err := in.Preview(context.Background(), source, "")
	if err != nil {
		t.Fatalf("Preview: %v", err)
	}
	if !preview.NeedsBuild || !preview.Unsigned {
		t.Fatalf("preview NeedsBuild=%v Unsigned=%v, want both true", preview.NeedsBuild, preview.Unsigned)
	}
	if exists(marker) {
		t.Fatalf("preview ran a command from the plugin")
	}
}

func TestSourceInstallChecksBeforeTheBuild(t *testing.T) {
	cases := []struct {
		name          string
		allowUnsigned bool
		accepted      []string
		want          error
	}{
		{"unsigned without allowUnsigned", false, testConsent, ErrUnsigned},
		{"wrong consent", true, []string{"fs:$GAMES"}, ErrConsent},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			marker := filepath.Join(t.TempDir(), "ran")
			fakeTools(t, map[string]string{"bun": "touch " + marker})
			in, layout := newTestInstaller(t)
			source := writeFolder(t, sourceFiles("demo", "1.0.0"))

			if _, err := in.Install(context.Background(), source, tc.allowUnsigned, tc.accepted); !errors.Is(err, tc.want) {
				t.Fatalf("Install err = %v, want %v", err, tc.want)
			}
			if exists(marker) {
				t.Fatalf("a refused install ran a command")
			}
			if exists(layout.PluginDir("demo")) {
				t.Fatalf("a refused install left files behind")
			}
		})
	}
}

func TestSourceFolderInstallBuildsAndPacksOnlyThePackage(t *testing.T) {
	argsLog := filepath.Join(t.TempDir(), "args")
	fakeTools(t, map[string]string{"bun": buildingBun(argsLog, "demo", "")})
	in, layout := newTestInstaller(t)
	source := writeFolder(t, sourceFiles("demo", "1.0.0"))

	if _, err := in.Install(context.Background(), source, true, testConsent); err != nil {
		t.Fatalf("Install: %v", err)
	}
	version := layout.VersionDir("demo", "1.0.0")
	if !exists(filepath.Join(version, "bin", PlatformKey(), "demo")) {
		t.Fatalf("the built program is not in the installed version")
	}
	for _, left := range []string{"src", ".git", "node_modules", "bin/stale"} {
		if exists(filepath.Join(version, left)) {
			t.Errorf("%s is in the installed version", left)
		}
	}
	state := in.state.get("demo")
	if state.Source != source || !state.Unsigned {
		t.Fatalf("state %+v, want the folder as source and unsigned", state)
	}
	args, err := os.ReadFile(argsLog)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(args), "install --frozen-lockfile") || !strings.Contains(string(args), "run build") {
		t.Fatalf("bun was called with %q, want a frozen install and run build", args)
	}
}

func TestSourceBuildThatChangesPermissionsStopsTheInstall(t *testing.T) {
	fakeTools(t, map[string]string{"bun": buildingBun(filepath.Join(t.TempDir(), "args"), "demo",
		`sed -i 's/"exec": false/"exec": true/' plugin.json`)})
	in, layout := newTestInstaller(t)
	source := writeFolder(t, sourceFiles("demo", "1.0.0"))

	_, err := in.Install(context.Background(), source, true, testConsent)
	if err == nil || !strings.Contains(err.Error(), "the build changed plugin.json, install stopped") {
		t.Fatalf("err = %v, want the permission change error", err)
	}
	if exists(layout.PluginDir("demo")) {
		t.Fatalf("a build that changed permissions left files behind")
	}
}

func TestFailingBuildShowsTheLastOutputLines(t *testing.T) {
	fakeTools(t, map[string]string{"bun": `if [ "$1" = run ]; then
i=1
while [ $i -le 25 ]; do printf 'line %02d\n' $i; i=$((i+1)); done
exit 1
fi
exit 0`})
	in, _ := newTestInstaller(t)
	source := writeFolder(t, sourceFiles("demo", "1.0.0"))

	_, err := in.Install(context.Background(), source, true, testConsent)
	if err == nil || !strings.Contains(err.Error(), "bun run failed") {
		t.Fatalf("err = %v, want a bun run failure", err)
	}
	if !strings.Contains(err.Error(), "line 25") || strings.Contains(err.Error(), "line 05") {
		t.Fatalf("err = %v, want the last 20 output lines only", err)
	}
}

func TestSourceBuildTimeoutKillsTheChildProcess(t *testing.T) {
	previous := sourceStepTimeout
	sourceStepTimeout = 300 * time.Millisecond
	t.Cleanup(func() { sourceStepTimeout = previous })

	pidFile := filepath.Join(t.TempDir(), "pid")
	fakeTools(t, map[string]string{"bun": `if [ "$1" = run ]; then
sleep 30 &
echo $! > "` + pidFile + `"
wait
fi
exit 0`})
	in, _ := newTestInstaller(t)
	source := writeFolder(t, sourceFiles("demo", "1.0.0"))

	_, err := in.Install(context.Background(), source, true, testConsent)
	if err == nil || !strings.Contains(err.Error(), "stopped") {
		t.Fatalf("err = %v, want a stopped build", err)
	}
	raw, err := os.ReadFile(pidFile)
	if err != nil {
		t.Fatal(err)
	}
	pid, err := strconv.Atoi(strings.TrimSpace(string(raw)))
	if err != nil {
		t.Fatal(err)
	}
	deadline := time.Now().Add(5 * time.Second)
	for syscall.Kill(pid, 0) == nil {
		if time.Now().After(deadline) {
			t.Fatalf("child process %d is still running after the build stopped", pid)
		}
		time.Sleep(20 * time.Millisecond)
	}
}

func TestMissingBunNamesTheTool(t *testing.T) {
	t.Setenv("PATH", t.TempDir())
	in, _ := newTestInstaller(t)
	source := writeFolder(t, sourceFiles("demo", "1.0.0"))

	_, err := in.Install(context.Background(), source, true, testConsent)
	want := "bun is needed to build this plugin from source. Install bun and try again"
	if err == nil || err.Error() != want {
		t.Fatalf("err = %v, want %q", err, want)
	}
}

func TestMissingGitNamesTheTool(t *testing.T) {
	t.Setenv("PATH", t.TempDir())
	in, _ := newTestInstaller(t)

	_, err := in.Preview(context.Background(), "https://example.com/plugins/demo.git", "")
	want := "git is needed to get this plugin's source. Install git and try again"
	if err == nil || err.Error() != want {
		t.Fatalf("err = %v, want %q", err, want)
	}
}

func TestSourceBuildRejectsAnExpectedSHA(t *testing.T) {
	in, _ := newTestInstaller(t)
	source := writeFolder(t, sourceFiles("demo", "1.0.0"))

	if _, err := in.Preview(context.Background(), source, strings.Repeat("a", 64)); !errors.Is(err, errSourceChecksum) {
		t.Fatalf("Preview err = %v, want errSourceChecksum", err)
	}
}

// twoEntryManifest declares a program for this platform and one for Windows, which is missing from the files.
func twoEntryManifest(id, version string) string {
	key := PlatformKey()
	return fmt.Sprintf(`{
  "id": %q,
  "name": "Test %s",
  "version": %q,
  "apiVersion": "1",
  "minHost": "2.0.0",
  "entry": { %q: "bin/%s/%s", "windows-x64": "bin/windows-x64/%s.exe" },
  "contributes": { "sources": [{ "id": %q, "label": "Test", "capabilities": ["browse"] }] },
  "permissions": { "network": ["127.0.0.1"], "fs": [], "secrets": false, "browser": false, "exec": false }
}`, id, id, version, key, key, id, id, id)
}

func TestMissingWindowsBinaryOnlyFailsReadyMadePackages(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("the two entries need two platforms")
	}
	manifest := twoEntryManifest("demo", "1.0.0")

	fakeTools(t, map[string]string{"bun": buildingBun(filepath.Join(t.TempDir(), "args"), "demo", "")})
	sourceIn, _ := newTestInstaller(t)
	files := sourceFiles("demo", "1.0.0")
	files["plugin.json"] = []byte(manifest)
	if _, err := sourceIn.Install(context.Background(), writeFolder(t, files), true, testConsent); err != nil {
		t.Fatalf("source build with a missing Windows program: %v", err)
	}

	packageIn, layout := newTestInstaller(t)
	packageFiles := map[string][]byte{
		"plugin.json":                    []byte(manifest),
		"bin/" + PlatformKey() + "/demo": []byte("#!/bin/sh\necho ok\n"),
	}
	archive := filepath.Join(t.TempDir(), "demo.llplugin")
	writePackageFile(t, archive, withChecksums(packageFiles))
	_, err := packageIn.Install(context.Background(), archive, true, testConsent)
	if err == nil || !strings.Contains(err.Error(), "not in the package") {
		t.Fatalf("ready-made package err = %v, want a missing entry error", err)
	}
	if exists(layout.PluginDir("demo")) {
		t.Fatalf("a refused package left files behind")
	}
}

func TestGitSourceClonesAndBuilds(t *testing.T) {
	fixture := writeFolder(t, sourceFiles("demo", "1.0.0"))
	fakeTools(t, map[string]string{
		"git": `for last; do :; done
cp -R "` + fixture + `/." "$last"`,
		"bun": buildingBun(filepath.Join(t.TempDir(), "args"), "demo", ""),
	})
	in, layout := newTestInstaller(t)
	source := "https://example.com/plugins/demo.git"

	if _, err := in.Install(context.Background(), source, true, testConsent); err != nil {
		t.Fatalf("Install from git: %v", err)
	}
	version := layout.VersionDir("demo", "1.0.0")
	if exists(filepath.Join(version, ".git")) || exists(filepath.Join(version, "src")) {
		t.Fatalf("the clone's files leaked into the installed version")
	}
	if in.state.get("demo").Source != source {
		t.Fatalf("state source = %q, want the git URL", in.state.get("demo").Source)
	}
}

func TestGitRepositoryThatIsNotAPluginIsNamed(t *testing.T) {
	files := sourceFiles("demo", "1.0.0")
	delete(files, "package.json")
	fixture := writeFolder(t, files)
	fakeTools(t, map[string]string{"git": `for last; do :; done
cp -R "` + fixture + `/." "$last"`})
	in, _ := newTestInstaller(t)

	_, err := in.Preview(context.Background(), "https://example.com/plugins/demo.git", "")
	if err == nil || !strings.Contains(err.Error(), "not a buildable plugin") {
		t.Fatalf("err = %v, want a not-buildable error", err)
	}
}

func TestSourceUpdateWithFailedBuildKeepsTheOldVersion(t *testing.T) {
	folder := writeFolder(t, sourceFiles("demo", "1.0.0"))
	fakeTools(t, map[string]string{"bun": buildingBun(filepath.Join(t.TempDir(), "args"), "demo", "")})
	in, layout := newTestInstaller(t)
	if _, err := in.Install(context.Background(), folder, true, testConsent); err != nil {
		t.Fatalf("first Install: %v", err)
	}

	if err := os.WriteFile(filepath.Join(folder, "plugin.json"), []byte(testManifest("demo", "2.0.0")), 0o644); err != nil {
		t.Fatal(err)
	}
	fakeTools(t, map[string]string{"bun": `if [ "$1" = run ]; then exit 1; fi
exit 0`})

	if err := in.Update(context.Background(), "demo", true, testConsent); err == nil {
		t.Fatalf("Update with a failing build succeeded")
	}
	current, err := readPointer(layout.PluginDir("demo"), currentPointer)
	if err != nil {
		t.Fatal(err)
	}
	if current != "1.0.0" {
		t.Fatalf("current = %q, want the old version 1.0.0", current)
	}
	if exists(layout.VersionDir("demo", "2.0.0")) {
		t.Fatalf("a failed build left version 2.0.0 installed")
	}
}

func TestAbsoluteSourceKeepsLinksAndResolvesPaths(t *testing.T) {
	dir := t.TempDir()
	t.Chdir(dir)
	want, err := filepath.Abs(".")
	if err != nil {
		t.Fatal(err)
	}
	for source, expected := range map[string]string{
		".":                             want,
		"https://github.com/ada/plugin": "https://github.com/ada/plugin",
	} {
		got, err := absoluteSource(source)
		if err != nil || got != expected {
			t.Errorf("absoluteSource(%q) = %q, %v, want %q", source, got, err, expected)
		}
	}
}

func TestRequireOwnFileRefusesLinks(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("links need extra rights on Windows")
	}
	outside := t.TempDir()
	dir := t.TempDir()
	for _, file := range []string{filepath.Join(outside, "secret"), filepath.Join(dir, "plain")} {
		if err := os.WriteFile(file, []byte("x"), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	links := map[string]string{"README.md": filepath.Join(outside, "secret"), "docs": outside}
	for name, target := range links {
		if err := os.Symlink(target, filepath.Join(dir, name)); err != nil {
			t.Fatal(err)
		}
	}
	if err := requireOwnFile(dir, "plain"); err != nil {
		t.Errorf("a regular file was refused: %v", err)
	}
	for _, name := range []string{"README.md", "docs/secret"} {
		if err := requireOwnFile(dir, name); err == nil {
			t.Errorf("%s leads outside the plugin and was accepted", name)
		}
	}
}
