package plugins

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"slices"
	"strings"
	"sync"
	"time"

	"light-launcher/core/internal/executor"
	"light-launcher/core/internal/logger"
)

// SourceStepTimeout bounds one clone and one build, where a build is bun install and bun run together.
const SourceStepTimeout = 5 * time.Minute

// SourceCallTimeout is how long a UI call that installs from source may run: a clone, a build and a minute more.
const SourceCallTimeout = 2*SourceStepTimeout + time.Minute

// sourceStepTimeout is SourceStepTimeout. Tests shorten it.
var sourceStepTimeout = SourceStepTimeout

const (
	sourceOutputLines = 20
	sourceLogCategory = "plugin-build"
)

// sourceSkipDirs are never copied from a plugin folder, at any depth.
var sourceSkipDirs = []string{".git", "node_modules"}

// sourceRootSkipDirs are build output folders at the top of a plugin folder. The build writes them again.
var sourceRootSkipDirs = []string{"bin", "dist"}

var (
	errSourceChecksum = errors.New("a SHA256 cannot be checked for a source build, it has no package file")
	errNotBuildable   = errors.New("the source is not a buildable plugin: it needs plugin.json and a package.json with a build script")
)

// isGitURL reports whether source names a git repository to clone: an https github.com link to
// <owner>/<repo>, or any https link whose path ends in .git.
func isGitURL(source string) bool {
	parsed, err := url.Parse(source)
	if err != nil || parsed.Scheme != "https" || parsed.Host == "" {
		return false
	}
	if strings.HasSuffix(parsed.Path, ".git") {
		return true
	}
	return parsed.Host == "github.com" && isOwnerRepoPath(parsed.Path)
}

// isOwnerRepoPath reports whether path is /<owner>/<repo>, with an optional .git and trailing slash.
func isOwnerRepoPath(path string) bool {
	trimmed := strings.TrimSuffix(strings.TrimSuffix(path, "/"), ".git")
	segments := strings.Split(strings.TrimPrefix(trimmed, "/"), "/")
	return len(segments) == 2 && segments[0] != "" && segments[1] != ""
}

// buildScriptNames lists the package.json scripts that build a source on goos, most specific first.
func buildScriptNames(goos string) []string {
	switch goos {
	case "linux", "windows":
		return []string{"build:" + goos, "build"}
	default:
		return []string{"build"}
	}
}

// buildScriptName returns the build script to run on goos, or "" when scripts has none.
func buildScriptName(goos string, scripts map[string]string) string {
	for _, name := range buildScriptNames(goos) {
		if _, ok := scripts[name]; ok {
			return name
		}
	}
	return ""
}

// packageBuildScript returns the build script of the package.json in dir for this OS, or "" when there is none.
func packageBuildScript(dir string) (string, error) {
	data, err := os.ReadFile(filepath.Join(dir, "package.json"))
	if errors.Is(err, fs.ErrNotExist) {
		return "", nil
	}
	if err != nil {
		return "", err
	}
	var pkg struct {
		Scripts map[string]string `json:"scripts"`
	}
	if err := json.Unmarshal(data, &pkg); err != nil {
		return "", fmt.Errorf("package.json: %w", err)
	}
	return buildScriptName(runtime.GOOS, pkg.Scripts), nil
}

// isBuildableFolder reports whether dir has a plugin.json and a package.json with a build script.
func isBuildableFolder(dir string) (bool, error) {
	if !exists(filepath.Join(dir, "plugin.json")) {
		return false, nil
	}
	script, err := packageBuildScript(dir)
	return script != "", err
}

// buildsFromSource reports whether source is a git URL or a buildable plugin folder. A missing path is not one.
func buildsFromSource(source string) (bool, error) {
	if isGitURL(source) {
		return true, nil
	}
	if isURL(source) {
		return false, nil
	}
	info, err := os.Stat(source)
	if err != nil || !info.IsDir() {
		return false, nil
	}
	return isBuildableFolder(source)
}

// prepareSource stages a git repository or a plugin folder for a build. Nothing in it runs here.
func (in *installer) prepareSource(ctx context.Context, source, expectedSHA, work string) (preparedPackage, error) {
	if expectedSHA != "" {
		return preparedPackage{}, errSourceChecksum
	}
	dir := filepath.Join(work, "source")
	if err := stageSource(ctx, source, dir); err != nil {
		return preparedPackage{}, err
	}
	for _, name := range []string{"plugin.json", "package.json"} {
		if !exists(filepath.Join(dir, name)) {
			return preparedPackage{}, errNotBuildable
		}
		if err := requireOwnFile(dir, name); err != nil {
			return preparedPackage{}, err
		}
	}
	buildable, err := isBuildableFolder(dir)
	if err != nil {
		return preparedPackage{}, err
	}
	if !buildable {
		return preparedPackage{}, errNotBuildable
	}
	manifest, err := in.readSourceManifest(dir)
	if err != nil {
		return preparedPackage{}, err
	}
	return preparedPackage{Work: work, Dir: dir, Manifest: manifest, Unsigned: true, NeedsBuild: true}, nil
}

// stageSource clones a git repository into dir, or copies a plugin folder there.
func stageSource(ctx context.Context, source, dir string) error {
	if isGitURL(source) {
		return cloneSource(ctx, source, dir)
	}
	return copySourceTree(source, dir)
}

// readSourceManifest parses the plugin.json of a source tree and checks that this launcher can build it.
func (in *installer) readSourceManifest(dir string) (Manifest, error) {
	data, err := os.ReadFile(filepath.Join(dir, "plugin.json"))
	if err != nil {
		return Manifest{}, errors.New("plugin source has no plugin.json")
	}
	manifest, err := ParseManifest(data)
	if err != nil {
		return Manifest{}, err
	}
	if err := checkManifestCompatibility(manifest, in.hostVersion); err != nil {
		return Manifest{}, err
	}
	return manifest, nil
}

// cloneSource clones the repository at rawURL into dst without its history.
func cloneSource(ctx context.Context, rawURL, dst string) error {
	git, err := findTool("git", "get this plugin's source")
	if err != nil {
		return err
	}
	ctx, cancel := context.WithTimeout(ctx, sourceStepTimeout)
	defer cancel()
	if err := runTool(ctx, "", []string{"GIT_TERMINAL_PROMPT=0"}, git, "clone", "--depth", "1", "--", rawURL, dst); err != nil {
		return err
	}
	return os.RemoveAll(filepath.Join(dst, ".git"))
}

// findTool returns the path of a command the launcher runs, or an error that says what to install.
func findTool(name, purpose string) (string, error) {
	path, err := exec.LookPath(name)
	if err != nil {
		return "", fmt.Errorf("%s is needed to %s. Install %s and try again", name, purpose, name)
	}
	return path, nil
}

// buildPrepared turns a source tree into a verified package. It runs after the checks, so nothing from the
// plugin runs before consent. A package is returned unchanged. On failure the staging folder is removed.
func (in *installer) buildPrepared(ctx context.Context, prepared preparedPackage) (preparedPackage, error) {
	if !prepared.NeedsBuild {
		return prepared, nil
	}
	built, err := in.buildPackage(ctx, prepared)
	if err != nil {
		prepared.discard()
		return preparedPackage{}, err
	}
	return built, nil
}

// buildPackage builds the source tree, checks that the build kept what the user consented to, and packs the
// result through the same zip and checksum path as a ready-made package.
func (in *installer) buildPackage(ctx context.Context, prepared preparedPackage) (preparedPackage, error) {
	script, err := packageBuildScript(prepared.Dir)
	if err != nil {
		return preparedPackage{}, err
	}
	if err := buildSource(ctx, prepared.Dir, script); err != nil {
		return preparedPackage{}, err
	}
	if err := requireOwnFile(prepared.Dir, "plugin.json"); err != nil {
		return preparedPackage{}, err
	}
	built, err := in.readSourceManifest(prepared.Dir)
	if err != nil {
		return preparedPackage{}, err
	}
	if !keepsConsent(prepared.Manifest, built) {
		return preparedPackage{}, errors.New("the build changed plugin.json, install stopped")
	}
	names, err := sourcePackageFiles(prepared.Dir, built)
	if err != nil {
		return preparedPackage{}, err
	}
	archive := filepath.Join(prepared.Work, "build.zip")
	if err := packFolder(prepared.Dir, archive, names); err != nil {
		return preparedPackage{}, err
	}
	pkg := preparedPackage{Work: prepared.Work, Dir: filepath.Join(prepared.Work, "package")}
	if err := extractZip(archive, pkg.Dir); err != nil {
		return preparedPackage{}, err
	}
	return in.verifyUnpacked(pkg, checkPlatformCompatibility)
}

// keepsConsent reports whether a built manifest has the id, version and permissions that were previewed.
func keepsConsent(previewed, built Manifest) bool {
	return built.ID == previewed.ID &&
		built.Version == previewed.Version &&
		slices.Equal(PermissionSummary(built.Permissions), PermissionSummary(previewed.Permissions))
}

// sourcePackageFiles lists what a source build packs, as the SDK pack command does: plugin.json, the host
// program, the settings schema, the optional icon and docs, and every file under bin and ui.
func sourcePackageFiles(dir string, manifest Manifest) ([]string, error) {
	entry, _ := manifest.EntryFor(PlatformKey())
	names := []string{"plugin.json", entry}
	if manifest.Contributes.Settings != nil && manifest.Contributes.Settings.Ref != "" {
		names = append(names, manifest.Contributes.Settings.Ref)
	}
	for _, name := range []string{"icon.png", "README.md", "LICENSE"} {
		if exists(filepath.Join(dir, name)) {
			names = append(names, name)
		}
	}
	for _, folder := range []string{"bin", "ui"} {
		if !exists(filepath.Join(dir, folder)) {
			continue
		}
		under, err := regularFilesUnder(dir, folder)
		if err != nil {
			return nil, err
		}
		names = append(names, under...)
	}
	slices.Sort(names)
	names = slices.Compact(names)
	for _, name := range names {
		if !exists(filepath.Join(dir, filepath.FromSlash(name))) {
			return nil, fmt.Errorf("the build did not produce %s", name)
		}
		if err := requireOwnFile(dir, name); err != nil {
			return nil, err
		}
	}
	return names, nil
}

// requireOwnFile returns an error when name is not a regular file of dir itself. A link, also in a parent
// folder, could bring in a file from outside the plugin.
func requireOwnFile(dir, name string) error {
	root, err := filepath.EvalSymlinks(dir)
	if err != nil {
		return err
	}
	want := filepath.Join(root, filepath.FromSlash(name))
	real, err := filepath.EvalSymlinks(want)
	if err != nil {
		return err
	}
	info, err := os.Stat(real)
	if err != nil {
		return err
	}
	if real != want || !info.Mode().IsRegular() {
		return fmt.Errorf("plugin file %q is not a regular file", name)
	}
	return nil
}

// buildSource installs the dependencies of dir and runs its build script. Both steps share one time limit.
func buildSource(ctx context.Context, dir, script string) error {
	bun, err := findTool("bun", "build this plugin from source")
	if err != nil {
		return err
	}
	ctx, cancel := context.WithTimeout(ctx, sourceStepTimeout)
	defer cancel()
	if err := runTool(ctx, dir, nil, bun, installArgs(dir)...); err != nil {
		return err
	}
	return runTool(ctx, dir, nil, bun, "run", script)
}

// installArgs returns the bun install arguments. A lock file makes the install use exactly its versions.
func installArgs(dir string) []string {
	if exists(filepath.Join(dir, "bun.lock")) {
		return []string{"install", "--frozen-lockfile"}
	}
	return []string{"install"}
}

// copySourceTree copies a plugin folder to dst, leaving out the folders in sourceSkipDirs and
// sourceRootSkipDirs. Links and other special files are refused.
func copySourceTree(src, dst string) error {
	return filepath.WalkDir(src, func(full string, entry fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		rel, err := filepath.Rel(src, full)
		if err != nil {
			return err
		}
		if rel == "." {
			return os.MkdirAll(dst, 0o755)
		}
		target := filepath.Join(dst, rel)
		if entry.IsDir() {
			if skipSourceDir(rel, entry.Name()) {
				return filepath.SkipDir
			}
			return os.MkdirAll(target, 0o755)
		}
		if !entry.Type().IsRegular() {
			return fmt.Errorf("folder entry %q is not a regular file", filepath.ToSlash(rel))
		}
		return copyFile(full, target)
	})
}

// skipSourceDir reports whether a directory of a plugin folder is left out. rel is its path from the folder root.
func skipSourceDir(rel, name string) bool {
	if slices.Contains(sourceSkipDirs, name) {
		return true
	}
	topLevel := !strings.Contains(rel, string(filepath.Separator))
	return topLevel && slices.Contains(sourceRootSkipDirs, name)
}

func copyFile(src, dst string) error {
	in, err := os.Open(src)
	if err != nil {
		return err
	}
	defer in.Close()
	info, err := in.Stat()
	if err != nil {
		return err
	}
	out, err := os.OpenFile(dst, os.O_CREATE|os.O_WRONLY|os.O_TRUNC, info.Mode().Perm())
	if err != nil {
		return err
	}
	if _, err := io.Copy(out, in); err != nil {
		out.Close()
		return err
	}
	return out.Close()
}

// runTool runs one command in dir and logs each output line. A failed run's error keeps the last
// output lines. When ctx ends first, the command's process group is stopped.
func runTool(ctx context.Context, dir string, env []string, path string, args ...string) error {
	label := filepath.Base(path) + " " + args[0]
	cmd := exec.Command(path, args...)
	cmd.Dir = dir
	cmd.Env = append(os.Environ(), env...)
	stdout, err := cmd.StdoutPipe()
	if err != nil {
		return err
	}
	stderr, err := cmd.StderrPipe()
	if err != nil {
		return err
	}
	if err := executor.StartCommand(cmd); err != nil {
		return fmt.Errorf("%s: %w", label, err)
	}
	defer executor.ReleaseProcess(cmd.Process)

	tail := &outputTail{}
	sink := func(line string) {
		logger.Info(sourceLogCategory, "%s", line)
		tail.add(line)
	}
	stdoutDone := make(chan struct{})
	stderrDone := make(chan struct{})
	go pumpLines(stdout, sink, stdoutDone)
	go pumpLines(stderr, sink, stderrDone)
	stop := make(chan struct{})
	go stopWhenDone(ctx, cmd.Process, stop)

	<-stdoutDone
	<-stderrDone
	waitErr := cmd.Wait()
	close(stop)

	if ctxErr := ctx.Err(); ctxErr != nil {
		return fmt.Errorf("%s stopped: %w%s", label, ctxErr, tail.suffix())
	}
	if waitErr != nil {
		return fmt.Errorf("%s failed: %w%s", label, waitErr, tail.suffix())
	}
	return nil
}

// stopWhenDone stops the process group when ctx ends before stop is closed.
func stopWhenDone(ctx context.Context, process *os.Process, stop <-chan struct{}) {
	select {
	case <-ctx.Done():
		_ = executor.StopProcessGroup(process)
	case <-stop:
	}
}

// outputTail keeps the last sourceOutputLines lines of a command's output.
type outputTail struct {
	mu    sync.Mutex
	lines []string
}

func (t *outputTail) add(line string) {
	t.mu.Lock()
	defer t.mu.Unlock()
	t.lines = append(t.lines, line)
	if len(t.lines) > sourceOutputLines {
		t.lines = t.lines[len(t.lines)-sourceOutputLines:]
	}
}

// suffix formats the kept lines for an error message, or "" when there are none.
func (t *outputTail) suffix() string {
	t.mu.Lock()
	defer t.mu.Unlock()
	if len(t.lines) == 0 {
		return ""
	}
	return "\n" + strings.Join(t.lines, "\n")
}
