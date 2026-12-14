package types

import "time"

type LsfgConfig struct {
	Enabled    bool   `json:"Enabled"`
	Multiplier string `json:"Multiplier"`
	PerfMode   bool   `json:"PerfMode"`
	DllPath    string `json:"DllPath"`
	Gpu        string `json:"Gpu"`
	FlowScale  string `json:"FlowScale"`
	Pacing     string `json:"Pacing"`
	AllowFp16  bool   `json:"AllowFp16"`
}

type GamescopeConfig struct {
	Enabled         bool   `json:"Enabled"`
	Width           string `json:"Width"`          // Nested width (-w)
	Height          string `json:"Height"`         // Nested height (-h)
	OutputWidth     string `json:"OutputWidth"`    // Output width (-W)
	OutputHeight    string `json:"OutputHeight"`   // Output height (-H)
	RefreshRate     string `json:"RefreshRate"`    // Nested refresh (-r)
	FramerateLimit  string `json:"FramerateLimit"` // Frame limit (--framerate-limit)
	WindowMode      string `json:"WindowMode"`     // "fullscreen", "borderless", "windowed"
	Scaler          string `json:"Scaler"`         // auto, integer, fit, fill, stretch
	Filter          string `json:"Filter"`         // linear, nearest, fsr, nis, pixel
	Sharpness       string `json:"Sharpness"`      // 0-20
	HDR             bool   `json:"HDR"`
	AdaptiveSync    bool   `json:"AdaptiveSync"`
	Mangoapp        bool   `json:"Mangoapp"`
	ForceGrabCursor bool   `json:"ForceGrabCursor"`
	CustomArgs      string `json:"CustomArgs"`
}

type MemoryConfig struct {
	Enabled bool   `json:"Enabled"`
	Value   string `json:"Value"`
}

type ExtrasConfig struct {
	EnableMangoHud  bool            `json:"EnableMangoHud"`
	EnableGamemode  bool            `json:"EnableGamemode"`
	UseNativeDotNet bool            `json:"UseNativeDotNet"`
	DisableXalia    bool            `json:"DisableXalia"`
	ForceX11        bool            `json:"ForceX11"`
	UseWineWayland  bool            `json:"UseWineWayland"`
	Lsfg            LsfgConfig      `json:"Lsfg"`
	Gamescope       GamescopeConfig `json:"Gamescope"`
	Memory          MemoryConfig    `json:"Memory"`
}

type LaunchOptions struct {
	ID              string       `json:"ID"`
	Name            string       `json:"Name"`
	LauncherPath    string       `json:"LauncherPath"`
	GamePath        string       `json:"GamePath"`
	UseGamePath     bool         `json:"UseGamePath"`
	PrefixPath      string       `json:"PrefixPath"`
	ProtonPath      string       `json:"ProtonPath"`
	UseCustomProton bool         `json:"UseCustomProton"`
	CustomArgs      string       `json:"CustomArgs"`
	EnvVars         string       `json:"EnvVars"`
	CustomIconPath  string       `json:"CustomIconPath,omitempty"`
	Extras          ExtrasConfig `json:"Extras"`
}

type SystemToolsStatus struct {
	HasGamescope  bool `json:"hasGamescope"`
	HasMangoHud   bool `json:"hasMangoHud"`
	HasGameMode   bool `json:"hasGameMode"`
	HasVulkanInfo bool `json:"hasVulkanInfo"`
}

type SystemInfo struct {
	OS     string   `json:"os"`
	Kernel string   `json:"kernel"`
	CPU    string   `json:"cpu"`
	GPU    string   `json:"gpu"`
	Gpus   []string `json:"gpus,omitempty"`
	RAM    string   `json:"ram"`
	Driver string   `json:"driver"`
}

type SystemUsage struct {
	CPU        float64   `json:"cpu"`
	RAM        float64   `json:"ram"`
	RamUsedGb  float64   `json:"ramUsedGb"`
	RamTotalGb float64   `json:"ramTotalGb"`
	GPUs       []float64 `json:"gpus"`
}

type LsfgProfileData struct {
	Name            string  `json:"name"`
	Multiplier      int     `json:"multiplier"`
	PerformanceMode bool    `json:"performanceMode"`
	GPU             string  `json:"gpu"`
	FlowScale       float32 `json:"flowScale"`
	Pacing          string  `json:"pacing"`
	DllPath         string  `json:"dllPath"`
	AllowFp16       bool    `json:"allowFp16"`
}

// LauncherKind says what an executable of a game folder is.
type LauncherKind string

const (
	LauncherMain       LauncherKind = "main"
	LauncherUnrealStub LauncherKind = "unreal-stub"
	LauncherX86        LauncherKind = "x86"
	LauncherOther      LauncherKind = "other"
)

// Launcher is one executable that starts a game folder.
type Launcher struct {
	Name    string       `json:"name"`
	Path    string       `json:"path"`
	Kind    LauncherKind `json:"kind"`
	Primary bool         `json:"primary"`
}

// GameInfo is one card. Path, Name and Config describe the primary launcher.
type GameInfo struct {
	ID            int64         `json:"id,omitempty"`
	Name          string        `json:"name"`
	Path          string        `json:"path"`
	Icon          string        `json:"icon"`
	Config        LaunchOptions `json:"config"`
	IsRecent      bool          `json:"isRecent"`
	IsAutoScanned bool          `json:"isAutoScanned"`
	Folder        string        `json:"folder"`
	Launchers     []Launcher    `json:"launchers"`
	LauncherCount int           `json:"launcherCount"`
	// Cover is the remote cover URL. CoverLocal is the cached copy, relative to the media folder.
	Cover      string `json:"cover,omitempty"`
	CoverLocal string `json:"coverLocal,omitempty"`
}

type ScannedFolderGroup struct {
	FolderPath string     `json:"folderPath"`
	FolderName string     `json:"folderName"`
	Games      []GameInfo `json:"games"`
}

// HomeScanEvent is the payload of home.scan: folder scan progress for the Home page.
type HomeScanEvent struct {
	State   string              `json:"state"`
	Done    int                 `json:"done"`
	Total   int                 `json:"total"`
	Found   int                 `json:"found"`
	Current string              `json:"current,omitempty"`
	Group   *ScannedFolderGroup `json:"group,omitempty"`
	// Partial marks games of a folder that is still scanning. The folder's final group replaces them.
	Partial bool `json:"partial,omitempty"`
}

// Values of HomeScanEvent.State.
const (
	HomeScanRunning = "running"
	HomeScanDone    = "done"
)

type RunningSession struct {
	Pid       int    `json:"pid"`
	GamePath  string `json:"gamePath"`
	GameName  string `json:"gameName"`
	StartedAt int64  `json:"startedAt,omitempty"`
}

type GameActivity struct {
	GamePath             string `json:"gamePath"`
	GameName             string `json:"gameName"`
	ProfileID            string `json:"profileId,omitempty"`
	CustomIconPath       string `json:"customIconPath,omitempty"`
	LastPlayedAt         int64  `json:"lastPlayedAt"`
	TotalPlaytimeSeconds int64  `json:"totalPlaytimeSeconds"`
	ActiveSince          *int64 `json:"activeSince,omitempty"`
}

type UtilsStatus struct {
	IsLsfgInstalled bool   `json:"isLsfgInstalled"`
	LsfgVersion     string `json:"lsfgVersion"`
}

type ProtonTool struct {
	Name        string `json:"Name"`
	Path        string `json:"Path"`
	IsSteam     bool   `json:"IsSteam"`
	DisplayName string `json:"DisplayName"`
	HasWayland  bool   `json:"HasWayland"`
}

type PrefixConfigWithProton struct {
	Config            LaunchOptions `json:"config"`
	ProtonDisplayName string        `json:"protonDisplayName"`
	ProtonName        string        `json:"protonName"`
	ProtonPath        string        `json:"protonPath"`
	ProtonIsSteam     bool          `json:"protonIsSteam"`
}

type ScanFolderConfig struct {
	Path         string   `json:"Path"`
	Depth        int      `json:"Depth"`
	ExcludeNames []string `json:"ExcludeNames"`
}

type AppSettings struct {
	TransparentMode     bool               `json:"TransparentMode"`
	NativeWayland       bool               `json:"NativeWayland"`
	OpenInBrowser       bool               `json:"OpenInBrowser"`
	ScanFolders         []string           `json:"ScanFolders"`
	ScanFolderConfigs   []ScanFolderConfig `json:"ScanFolderConfigs"`
	Blacklist           []string           `json:"Blacklist"`
	CustomPrefixDir     string             `json:"CustomPrefixDir,omitempty"`
	TrackPlaytime       *bool              `json:"TrackPlaytime,omitempty"`
	DiscordRichPresence *bool              `json:"DiscordRichPresence,omitempty"`
	DiscordClientId     string             `json:"DiscordClientId,omitempty"`
	// PluginIdleTimeoutMinutes stops unused plugins after this many minutes. Zero disables it.
	PluginIdleTimeoutMinutes *int `json:"pluginIdleTimeoutMinutes,omitempty"`
	// PluginRegistryURL is the https URL of the community plugin index. Empty hides the community list.
	PluginRegistryURL string `json:"pluginRegistryURL,omitempty"`
	// BrowserAssistEnabled opens the embedded browser window for plugins. Nil means on.
	BrowserAssistEnabled *bool `json:"browserAssistEnabled,omitempty"`
	// LibraryCardSize is the minimum Library card width in px. Nil means the default.
	LibraryCardSize *int `json:"LibraryCardSize,omitempty"`
	// BlurCoversUntilHover blurs Library covers until hovered or focused. Nil means off.
	BlurCoversUntilHover *bool `json:"BlurCoversUntilHover,omitempty"`
	// CoverMaxSizeMB is the largest Library cover download in MB. Nil means the default.
	CoverMaxSizeMB *int `json:"CoverMaxSizeMB,omitempty"`
	// CoverTimeoutSeconds is how long one cover download may take. Nil means the default.
	CoverTimeoutSeconds *int `json:"CoverTimeoutSeconds,omitempty"`
	// UpdateChecks is how background update checks run. Nil means the defaults.
	UpdateChecks *UpdateCheckSettings `json:"updateChecks,omitempty"`
}

// Update check modes of one source.
const (
	UpdateModeInherit = "inherit"
	UpdateModeCustom  = "custom"
	UpdateModeOff     = "off"
)

// Update check defaults and the allowed hour range.
const (
	DefaultUpdateEnabled       = true
	DefaultUpdateOnStartup     = true
	DefaultUpdateIntervalHours = 24
	DefaultUpdateRecheckHours  = 24
	MaxUpdateHours             = 720
)

// UpdateCheckSettings is how background update checks run. Nil fields use the defaults.
type UpdateCheckSettings struct {
	// Enabled turns background checks on or off.
	Enabled *bool `json:"enabled,omitempty"`
	// OnStartup runs one check shortly after launch.
	OnStartup *bool `json:"onStartup,omitempty"`
	// IntervalHours is the minimum gap between two scheduled runs. Zero means no scheduled runs.
	IntervalHours *int `json:"intervalHours,omitempty"`
	// RecheckHours skips a game checked within this many hours. Zero checks every game.
	RecheckHours *int `json:"recheckHours,omitempty"`
	// Sources holds the overrides, keyed by source id.
	Sources map[string]SourceUpdateCheck `json:"sources,omitempty"`
}

// SourceUpdateCheck overrides the global update check for one source.
type SourceUpdateCheck struct {
	// Mode is "inherit" (the default), "custom" or "off".
	Mode          string `json:"mode,omitempty"`
	IntervalHours *int   `json:"intervalHours,omitempty"`
	RecheckHours  *int   `json:"recheckHours,omitempty"`
}

// ResolveUpdateCheck returns whether a source's games are checked in the background, and how old a
// check may be before the game is due again. Zero recheck means every game is due.
func ResolveUpdateCheck(settings AppSettings, source string) (enabled bool, recheck time.Duration) {
	global := settings.globalUpdateChecks()
	globalEnabled := boolOr(global.Enabled, DefaultUpdateEnabled)
	globalRecheck := hoursOr(global.RecheckHours, DefaultUpdateRecheckHours)
	override := global.Sources[source]
	switch override.Mode {
	case UpdateModeOff:
		return false, hoursDuration(globalRecheck)
	case UpdateModeCustom:
		return globalEnabled, hoursDuration(hoursOr(override.RecheckHours, globalRecheck))
	default:
		return globalEnabled, hoursDuration(globalRecheck)
	}
}

// ResolveSourceInterval returns how often one source should be checked. It uses the source override
// when it has a custom interval, otherwise the global interval. Zero means no scheduled run.
func ResolveSourceInterval(settings AppSettings, source string) time.Duration {
	global := settings.globalUpdateChecks()
	interval := hoursOr(global.IntervalHours, DefaultUpdateIntervalHours)
	override := global.Sources[source]
	if override.Mode == UpdateModeOff {
		return 0
	}
	if override.Mode == UpdateModeCustom && override.IntervalHours != nil {
		interval = *override.IntervalHours
	}
	return hoursDuration(interval)
}

// ResolveSchedule returns whether background runs are on, whether one runs shortly after launch,
// and the minimum gap between scheduled runs. Zero interval means no scheduled runs.
func ResolveSchedule(settings AppSettings) (enabled, onStartup bool, interval time.Duration) {
	global := settings.globalUpdateChecks()
	return boolOr(global.Enabled, DefaultUpdateEnabled),
		boolOr(global.OnStartup, DefaultUpdateOnStartup),
		hoursDuration(hoursOr(global.IntervalHours, DefaultUpdateIntervalHours))
}

// globalUpdateChecks returns the update check settings, or the defaults when there are none.
func (s AppSettings) globalUpdateChecks() UpdateCheckSettings {
	if s.UpdateChecks == nil {
		return UpdateCheckSettings{}
	}
	return *s.UpdateChecks
}

func boolOr(value *bool, fallback bool) bool {
	if value == nil {
		return fallback
	}
	return *value
}

// hoursOr returns the hours, or the fallback when unset. Values outside 0..MaxUpdateHours are clamped.
func hoursOr(value *int, fallback int) int {
	if value == nil {
		return fallback
	}
	return min(max(*value, 0), MaxUpdateHours)
}

func hoursDuration(hours int) time.Duration {
	return time.Duration(hours) * time.Hour
}
