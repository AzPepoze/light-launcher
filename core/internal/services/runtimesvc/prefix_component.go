package runtimesvc

import (
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"sync"
	"time"

	"light-launcher/core/internal/config"
	"light-launcher/core/internal/logger"
)

const (
	componentInstalled  = "installed"
	componentMissing    = "missing"
	componentInstalling = "installing"

	componentLogCategory = "PrefixComponent"
	presentationDLLName  = "PresentationFramework.dll"
	mscoreeDLLName       = "mscoree.dll"

	progressTailBytes = 4096
	progressMaxChars  = 160

	winetricksBinary  = "winetricks"
	winetricksLogName = "winetricks.log"
	dotnet48Verb      = "dotnet48"
	dotnet40Verb      = "dotnet40"
)

var (
	errInstallRunning    = errors.New("an install is already running for this prefix")
	errNoProtonChosen    = errors.New("choose a Proton version first")
	errWinetricksMissing = errors.New("winetricks is not installed. Install it with your package manager.")
	ansiPattern          = regexp.MustCompile(`\x1b\[[0-9;?]*[ -/]*[@-~]`)
	staleWinetricksVerbs = []string{dotnet40Verb, dotnet48Verb}
)

type prefixComponent struct {
	ID          string
	Label       string
	Description string
	installed   func(resolvedPrefix string) bool
}

var prefixComponents = []prefixComponent{
	{
		ID:          "dotnet48",
		Label:       ".NET Framework 4.8 (WPF)",
		Description: "Needed by WPF games such as Insult Order. Takes several minutes. Wine may show \"uninstaller: The application with GUID ... was not found\" popups; they are safe to close with OK.",
		installed:   isDotNet48Installed,
	},
}

// PrefixComponentStatus is what the UI shows for one installable component of a prefix.
type PrefixComponentStatus struct {
	ID          string `json:"id"`
	Label       string `json:"label"`
	Description string `json:"description"`
	Status      string `json:"status"`
	Error       string `json:"error"`
	Progress    string `json:"progress"`
	StartedAt   int64  `json:"startedAt"`
}

type componentRun struct {
	active    bool
	lastError string
	logPath   string
	startedAt time.Time
}

var (
	componentRunsMu sync.Mutex
	componentRuns   = map[string]componentRun{}
)

// GetPrefixComponents reports each component as installed, missing or installing for one prefix.
func GetPrefixComponents(prefixPath string) []PrefixComponentStatus {
	resolved := config.ExpandPath(prefixPath)
	run := runStateFor(resolved)
	progress := ""
	var startedAt int64
	if run.active {
		progress = lastLogLine(run.logPath)
		startedAt = run.startedAt.UnixMilli()
	}
	statuses := make([]PrefixComponentStatus, 0, len(prefixComponents))
	for _, component := range prefixComponents {
		statuses = append(statuses, PrefixComponentStatus{
			ID:          component.ID,
			Label:       component.Label,
			Description: component.Description,
			Status:      componentStatus(component, resolved, run.active),
			Error:       run.lastError,
			Progress:    progress,
			StartedAt:   startedAt,
		})
	}
	return statuses
}

// InstallPrefixComponent runs one component's winetricks install in the background and returns once it has started.
func InstallPrefixComponent(prefixPath string, componentID string, protonPath string) error {
	component, ok := findPrefixComponent(componentID)
	if !ok {
		return fmt.Errorf("unknown prefix component \"%s\"", componentID)
	}
	if err := checkProtonBuild(protonPath); err != nil {
		return err
	}
	winetricksPath, err := exec.LookPath(winetricksBinary)
	if err != nil {
		return errWinetricksMissing
	}

	resolved := config.ExpandPath(prefixPath)
	if err := ensurePrefixDir(resolved); err != nil {
		return err
	}
	logPath := componentLogPath(component)
	if !beginComponentRun(resolved, logPath) {
		return errInstallRunning
	}
	go runComponentInstall(resolved, component, protonPath, winetricksPath, logPath)
	return nil
}

func runComponentInstall(resolvedPrefix string, component prefixComponent, protonPath string, winetricksPath string, logPath string) {
	logFile, err := openComponentLog(logPath)
	if err != nil {
		failComponentRun(resolvedPrefix, component, err)
		return
	}
	if err := prepareComponentPrefix(resolvedPrefix); err != nil {
		_ = logFile.Close()
		failComponentRun(resolvedPrefix, component, err)
		return
	}
	if err := startComponentRun(resolvedPrefix, component, winetricksPath, protonPath, logFile, logPath); err != nil {
		failComponentRun(resolvedPrefix, component, fmt.Errorf("could not start winetricks: %w", err))
	}
}

func failComponentRun(resolvedPrefix string, component prefixComponent, err error) {
	logger.Error(componentLogCategory, "Install of %s failed in prefix %s: %v", component.ID, resolvedPrefix, err)
	endComponentRun(resolvedPrefix, err)
}

// prepareComponentPrefix undoes two things that make the .NET install fail: Proton's symlinked system DLLs and stale winetricks entries.
func prepareComponentPrefix(resolvedPrefix string) error {
	if err := replaceFileSymlinks(filepath.Join(resolvedPrefix, "drive_c", "windows")); err != nil {
		return fmt.Errorf("replace DLL symlinks: %w", err)
	}
	return removeWinetricksVerbs(filepath.Join(resolvedPrefix, winetricksLogName), staleWinetricksVerbs...)
}

// replaceFileSymlinks turns each symlink under root that points at a regular file into a copy of that file.
// Links to directories and dangling links are left alone.
func replaceFileSymlinks(root string) error {
	return filepath.WalkDir(root, func(path string, entry fs.DirEntry, err error) error {
		if err != nil {
			if path == root && errors.Is(err, fs.ErrNotExist) {
				return nil
			}
			return err
		}
		if entry.Type()&fs.ModeSymlink == 0 {
			return nil
		}
		return replaceSymlinkWithCopy(path)
	})
}

func replaceSymlinkWithCopy(path string) error {
	info, err := os.Stat(path)
	if err != nil || !info.Mode().IsRegular() {
		return nil
	}
	data, err := os.ReadFile(path)
	if err != nil {
		return err
	}
	tmp := path + ".copy"
	if err := os.WriteFile(tmp, data, info.Mode().Perm()); err != nil {
		return err
	}
	if err := os.Rename(tmp, path); err != nil {
		_ = os.Remove(tmp)
		return err
	}
	return nil
}

// removeWinetricksVerbs deletes the lines that name the given verbs, so winetricks runs them again instead of skipping them.
func removeWinetricksVerbs(logPath string, verbs ...string) error {
	data, err := os.ReadFile(logPath)
	if errors.Is(err, fs.ErrNotExist) {
		return nil
	}
	if err != nil {
		return err
	}
	lines := strings.Split(string(data), "\n")
	kept := slices.DeleteFunc(slices.Clone(lines), func(line string) bool {
		return slices.Contains(verbs, strings.TrimSpace(line))
	})
	if len(kept) == len(lines) {
		return nil
	}
	return os.WriteFile(logPath, []byte(strings.Join(kept, "\n")), 0644)
}

// checkProtonBuild confirms the chosen Proton build ships the wine binaries winetricks needs.
func checkProtonBuild(protonPath string) error {
	if protonPath == "" {
		return errNoProtonChosen
	}
	protonDir := config.ExpandPath(protonPath)
	for _, name := range []string{"wine", "wineserver"} {
		binary := protonBinary(protonDir, name)
		if _, err := os.Stat(binary); err != nil {
			return fmt.Errorf("the selected Proton build is missing %s: %w", binary, err)
		}
	}
	return nil
}

func protonBinary(protonDir string, name string) string {
	return filepath.Join(protonDir, "files", "bin", name)
}

// winetricksCommand runs winetricks on the prefix with the chosen Proton's wine. umu-run is not used because it needs protonfixes.
func winetricksCommand(resolvedPrefix string, winetricksPath string, protonPath string) (string, []string, []string) {
	protonDir := config.ExpandPath(protonPath)
	environment := append(prefixEnvironment(resolvedPrefix, protonPath),
		"WINE="+protonBinary(protonDir, "wine"),
		"WINESERVER="+protonBinary(protonDir, "wineserver"),
		"WINEDEBUG=-all",
	)
	return winetricksPath, []string{"-q", dotnet48Verb}, environment
}

func startComponentRun(resolvedPrefix string, component prefixComponent, winetricksPath string, protonPath string, logFile *os.File, logPath string) error {
	command, args, environment := winetricksCommand(resolvedPrefix, winetricksPath, protonPath)
	command, args = setsidCommand(command, args)
	cmd := exec.Command(command, args...)
	cmd.Env = environment
	cmd.Dir = resolvedPrefix
	cmd.Stdout = logFile
	cmd.Stderr = logFile
	if err := cmd.Start(); err != nil {
		_ = logFile.Close()
		return err
	}

	logger.Info(componentLogCategory, "Installing %s in prefix %s (log: %s)", component.ID, resolvedPrefix, logPath)
	go waitComponentRun(resolvedPrefix, component, cmd, logFile, logPath)
	return nil
}

func waitComponentRun(resolvedPrefix string, component prefixComponent, cmd *exec.Cmd, logFile *os.File, logPath string) {
	err := cmd.Wait()
	_ = logFile.Close()
	if err != nil {
		failComponentRun(resolvedPrefix, component, fmt.Errorf("winetricks exited with error: %w; see log %s", err, logPath))
		return
	}
	logger.Info(componentLogCategory, "Installed %s in prefix %s", component.ID, resolvedPrefix)
	endComponentRun(resolvedPrefix, nil)
}

func componentLogPath(component prefixComponent) string {
	name := fmt.Sprintf("%s-install-%s.log", component.ID, time.Now().Format("20060102-150405"))
	return filepath.Join(config.GetLogsDirectory(), name)
}

func openComponentLog(logPath string) (*os.File, error) {
	if err := os.MkdirAll(filepath.Dir(logPath), 0755); err != nil {
		return nil, err
	}
	return os.OpenFile(logPath, os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0644)
}

// lastLogLine returns the newest non-empty line of a log, reading only its tail, without ANSI codes.
func lastLogLine(path string) string {
	file, err := os.Open(path)
	if err != nil {
		return ""
	}
	defer file.Close()
	info, err := file.Stat()
	if err != nil {
		return ""
	}
	offset := info.Size() - progressTailBytes
	if offset < 0 {
		offset = 0
	}
	buf := make([]byte, info.Size()-offset)
	n, err := file.ReadAt(buf, offset)
	if err != nil && !errors.Is(err, io.EOF) {
		return ""
	}
	lines := strings.FieldsFunc(string(buf[:n]), func(r rune) bool { return r == '\n' || r == '\r' })
	for i := len(lines) - 1; i >= 0; i-- {
		line := strings.TrimSpace(stripANSI(lines[i]))
		if line != "" {
			return truncateRunes(line, progressMaxChars)
		}
	}
	return ""
}

func stripANSI(s string) string {
	return ansiPattern.ReplaceAllString(s, "")
}

func truncateRunes(s string, limit int) string {
	runes := []rune(s)
	if len(runes) <= limit {
		return s
	}
	return "…" + string(runes[len(runes)-(limit-1):])
}

func componentStatus(component prefixComponent, resolvedPrefix string, active bool) string {
	switch {
	case active:
		return componentInstalling
	case component.installed(resolvedPrefix):
		return componentInstalled
	default:
		return componentMissing
	}
}

// isDotNet48Installed reports whether the prefix has both the WPF assembly and its own native mscoree.dll.
func isDotNet48Installed(resolvedPrefix string) bool {
	return hasPresentationFramework(resolvedPrefix) && hasNativeMscoree(resolvedPrefix)
}

// hasNativeMscoree reports whether the prefix has a real mscoree.dll. A symlink into Proton does not count.
func hasNativeMscoree(resolvedPrefix string) bool {
	info, err := os.Lstat(filepath.Join(resolvedPrefix, "drive_c", "windows", "system32", mscoreeDLLName))
	return err == nil && info.Mode().IsRegular()
}

// hasPresentationFramework reports whether the .NET Framework WPF assembly exists anywhere in the prefix.
func hasPresentationFramework(resolvedPrefix string) bool {
	root := filepath.Join(resolvedPrefix, "drive_c", "windows", "Microsoft.NET")
	found := false
	_ = filepath.WalkDir(root, func(path string, entry fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if !entry.IsDir() && entry.Name() == presentationDLLName {
			found = true
			return fs.SkipAll
		}
		return nil
	})
	return found
}

func findPrefixComponent(id string) (prefixComponent, bool) {
	for _, component := range prefixComponents {
		if component.ID == id {
			return component, true
		}
	}
	return prefixComponent{}, false
}

func runStateFor(resolvedPrefix string) componentRun {
	componentRunsMu.Lock()
	defer componentRunsMu.Unlock()
	return componentRuns[resolvedPrefix]
}

func beginComponentRun(resolvedPrefix string, logPath string) bool {
	componentRunsMu.Lock()
	defer componentRunsMu.Unlock()
	run := componentRuns[resolvedPrefix]
	if run.active {
		return false
	}
	componentRuns[resolvedPrefix] = componentRun{active: true, logPath: logPath, startedAt: time.Now()}
	return true
}

func endComponentRun(resolvedPrefix string, err error) {
	componentRunsMu.Lock()
	defer componentRunsMu.Unlock()
	run := componentRun{}
	if err != nil {
		run.lastError = err.Error()
	}
	componentRuns[resolvedPrefix] = run
}
