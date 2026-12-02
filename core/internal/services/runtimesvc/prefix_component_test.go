package runtimesvc

import (
	"errors"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
)

func TestPresentationFrameworkProbe(t *testing.T) {
	prefix := t.TempDir()
	if hasPresentationFramework(prefix) {
		t.Fatal("empty prefix reported PresentationFramework as present")
	}

	dir := filepath.Join(prefix, "drive_c", "windows", "Microsoft.NET", "Framework", "v4.0")
	if err := os.MkdirAll(dir, 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, presentationDLLName), nil, 0644); err != nil {
		t.Fatal(err)
	}
	if !hasPresentationFramework(prefix) {
		t.Fatal("prefix with PresentationFramework.dll reported as missing")
	}
}

func TestGetPrefixComponentsStatus(t *testing.T) {
	prefix := t.TempDir()
	statuses := GetPrefixComponents(prefix)
	if len(statuses) != 1 || statuses[0].ID != "dotnet48" || statuses[0].Status != componentMissing {
		t.Fatalf("statuses = %+v, want one missing dotnet48", statuses)
	}
	if statuses[0].Progress != "" || statuses[0].StartedAt != 0 {
		t.Fatalf("idle component reported progress %q / startedAt %d", statuses[0].Progress, statuses[0].StartedAt)
	}
}

func TestInstallPrefixComponentRejectsUnknownID(t *testing.T) {
	err := InstallPrefixComponent(t.TempDir(), "not-a-component", "")
	if err == nil {
		t.Fatal("unknown component id did not return an error")
	}
}

func TestCheckProtonBuildRequiresChosenProton(t *testing.T) {
	err := checkProtonBuild("")
	if err != errNoProtonChosen {
		t.Fatalf("checkProtonBuild(\"\") = %v, want %v", err, errNoProtonChosen)
	}
}

func TestCheckProtonBuildNamesMissingBinary(t *testing.T) {
	protonDir := t.TempDir()
	bin := filepath.Join(protonDir, "files", "bin")
	if err := os.MkdirAll(bin, 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(bin, "wine"), nil, 0755); err != nil {
		t.Fatal(err)
	}
	err := checkProtonBuild(protonDir)
	if err == nil || !strings.Contains(err.Error(), "wineserver") {
		t.Fatalf("checkProtonBuild with only wine = %v, want error naming wineserver", err)
	}

	if err := os.WriteFile(filepath.Join(bin, "wineserver"), nil, 0755); err != nil {
		t.Fatal(err)
	}
	if err := checkProtonBuild(protonDir); err != nil {
		t.Fatalf("checkProtonBuild with both binaries = %v, want nil", err)
	}
}

func TestWinetricksCommandArgs(t *testing.T) {
	command, args, _ := winetricksCommand(t.TempDir(), "/usr/bin/winetricks", filepath.Join(t.TempDir(), "GE-Proton9-1"))
	if command != "/usr/bin/winetricks" {
		t.Errorf("command = %q, want /usr/bin/winetricks", command)
	}
	if want := []string{"-q", "dotnet48"}; !slices.Equal(args, want) {
		t.Errorf("args = %v, want %v", args, want)
	}
}

func TestWinetricksCommandEnvironment(t *testing.T) {
	prefix := t.TempDir()
	protonDir := filepath.Join(t.TempDir(), "GE-Proton9-1")
	_, _, environment := winetricksCommand(prefix, "/usr/bin/winetricks", protonDir)
	for _, want := range []string{
		"WINEPREFIX=" + prefix,
		"WINE=" + filepath.Join(protonDir, "files", "bin", "wine"),
		"WINESERVER=" + filepath.Join(protonDir, "files", "bin", "wineserver"),
		"WINEDEBUG=-all",
	} {
		if !slices.Contains(environment, want) {
			t.Errorf("environment missing %s", want)
		}
	}
}

func TestInstallPrefixComponentNeedsWinetricks(t *testing.T) {
	protonDir := t.TempDir()
	bin := filepath.Join(protonDir, "files", "bin")
	if err := os.MkdirAll(bin, 0755); err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{"wine", "wineserver"} {
		if err := os.WriteFile(filepath.Join(bin, name), nil, 0755); err != nil {
			t.Fatal(err)
		}
	}
	t.Setenv("PATH", t.TempDir())
	err := InstallPrefixComponent(t.TempDir(), "dotnet48", protonDir)
	if !errors.Is(err, errWinetricksMissing) {
		t.Fatalf("InstallPrefixComponent without winetricks = %v, want errWinetricksMissing", err)
	}
}

func TestReplaceFileSymlinksCopiesFileTargets(t *testing.T) {
	root := t.TempDir()
	target := filepath.Join(t.TempDir(), "kernel32.dll")
	if err := os.WriteFile(target, []byte("dll bytes"), 0644); err != nil {
		t.Fatal(err)
	}
	fileLink := filepath.Join(root, "kernel32.dll")
	dirLink := filepath.Join(root, "sub")
	danglingLink := filepath.Join(root, "gone.dll")
	for _, link := range []struct{ path, target string }{
		{fileLink, target},
		{dirLink, t.TempDir()},
		{danglingLink, filepath.Join(t.TempDir(), "missing")},
	} {
		if err := os.Symlink(link.target, link.path); err != nil {
			t.Fatal(err)
		}
	}

	if err := replaceFileSymlinks(root); err != nil {
		t.Fatalf("replaceFileSymlinks = %v, want nil", err)
	}
	info, err := os.Lstat(fileLink)
	if err != nil || !info.Mode().IsRegular() {
		t.Fatalf("file link was not replaced by a regular file: %v, %v", info, err)
	}
	if got, _ := os.ReadFile(fileLink); string(got) != "dll bytes" {
		t.Errorf("copied content = %q, want dll bytes", got)
	}
	for _, link := range []string{dirLink, danglingLink} {
		info, err := os.Lstat(link)
		if err != nil || info.Mode()&os.ModeSymlink == 0 {
			t.Errorf("%s should stay a symlink, got %v, %v", link, info, err)
		}
	}
}

func TestReplaceFileSymlinksMissingRootIsNoop(t *testing.T) {
	if err := replaceFileSymlinks(filepath.Join(t.TempDir(), "absent")); err != nil {
		t.Fatalf("replaceFileSymlinks on missing root = %v, want nil", err)
	}
}

func TestRemoveWinetricksVerbsDropsOnlyNamedLines(t *testing.T) {
	logPath := filepath.Join(t.TempDir(), "winetricks.log")
	if err := os.WriteFile(logPath, []byte("corefonts\ndotnet40\r\ndotnet48\ndotnet481\nvcrun2019\n"), 0644); err != nil {
		t.Fatal(err)
	}
	if err := removeWinetricksVerbs(logPath, staleWinetricksVerbs...); err != nil {
		t.Fatalf("removeWinetricksVerbs = %v, want nil", err)
	}
	got, _ := os.ReadFile(logPath)
	if want := "corefonts\ndotnet481\nvcrun2019\n"; string(got) != want {
		t.Errorf("log = %q, want %q", got, want)
	}
}

func TestRemoveWinetricksVerbsMissingLogIsNoop(t *testing.T) {
	if err := removeWinetricksVerbs(filepath.Join(t.TempDir(), "winetricks.log"), staleWinetricksVerbs...); err != nil {
		t.Fatalf("removeWinetricksVerbs without log = %v, want nil", err)
	}
}

func TestHasNativeMscoreeRejectsSymlink(t *testing.T) {
	prefix := t.TempDir()
	system32 := filepath.Join(prefix, "drive_c", "windows", "system32")
	if err := os.MkdirAll(system32, 0755); err != nil {
		t.Fatal(err)
	}
	mscoree := filepath.Join(system32, mscoreeDLLName)
	if hasNativeMscoree(prefix) {
		t.Fatal("missing mscoree.dll reported as native")
	}
	if err := os.Symlink(filepath.Join(t.TempDir(), "mscoree.dll"), mscoree); err != nil {
		t.Fatal(err)
	}
	if hasNativeMscoree(prefix) {
		t.Fatal("symlinked mscoree.dll reported as native")
	}
	if err := os.Remove(mscoree); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(mscoree, []byte("native"), 0644); err != nil {
		t.Fatal(err)
	}
	if !hasNativeMscoree(prefix) {
		t.Fatal("regular mscoree.dll reported as missing")
	}
}

func TestStripANSI(t *testing.T) {
	got := stripANSI("\x1b[35mexecuting\x1b[0m dotnet48 \x1b[1;32mok\x1b[0m")
	if want := "executing dotnet48 ok"; got != want {
		t.Errorf("stripANSI = %q, want %q", got, want)
	}
}

func TestLastLogLine(t *testing.T) {
	path := filepath.Join(t.TempDir(), "run.log")
	content := "first line\n\x1b[35mInstalling dotnet48\x1b[0m\n\n\x1b[32mDownloading part 2\x1b[0m\n\n"
	if err := os.WriteFile(path, []byte(content), 0644); err != nil {
		t.Fatal(err)
	}
	if got := lastLogLine(path); got != "Downloading part 2" {
		t.Errorf("lastLogLine = %q, want %q", got, "Downloading part 2")
	}
}

func TestLastLogLineReadsOnlyTail(t *testing.T) {
	path := filepath.Join(t.TempDir(), "big.log")
	content := strings.Repeat("x", progressTailBytes*3) + "\n\x1b[31mnewest\x1b[0m\r\n"
	if err := os.WriteFile(path, []byte(content), 0644); err != nil {
		t.Fatal(err)
	}
	if got := lastLogLine(path); got != "newest" {
		t.Errorf("lastLogLine = %q, want %q", got, "newest")
	}
}

func TestLastLogLineTruncatesAndHandlesMissingFile(t *testing.T) {
	path := filepath.Join(t.TempDir(), "long.log")
	if err := os.WriteFile(path, []byte(strings.Repeat("é", 300)+"\n"), 0644); err != nil {
		t.Fatal(err)
	}
	if got := lastLogLine(path); len([]rune(got)) != progressMaxChars {
		t.Errorf("truncated line has %d runes, want %d", len([]rune(got)), progressMaxChars)
	}
	if got := lastLogLine(filepath.Join(t.TempDir(), "absent.log")); got != "" {
		t.Errorf("lastLogLine on missing file = %q, want empty", got)
	}
}
