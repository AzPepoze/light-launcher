export const AppName = "light-launcher";
export const ConfigDirName = "config/executables";
export const PrefixesDirName = "prefixes";

export const DefaultWidth = "1280";
export const DefaultHeight = "720";
export const DefaultMultiplier = "2";

export const DefaultExcludeNames = [
	"UnityCrashHandler*.exe",
	"unins*.exe",
	"*redist*.exe",
	"DXSETUP.exe",
	"vc_redist*.exe",
	"CrashReport*.exe",
	"UE4PrereqSetup*.exe",
	"Uninstall*.exe",
	"setup*.exe",
	"EpicGamesLauncher.exe",
	"Steam.exe",
	"Touchup.exe",
	"Cleanup.exe",
	"EasyAntiCheat*.exe",
	"BEService*.exe",
	"dotNetFx*.exe",
	"vcredist*.exe",
	"installer*.exe"
];

export const PROBLEM_ACCOUNT_LABEL = "Open {source} account";
export const PROBLEM_SETTINGS_LABEL = "Open {source} settings";
export const PROBLEM_RETRY_LABEL = "Try again";
export const PROBLEM_URL_LABEL = "Open {host}";

/* Mirrors contract.ErrAuthRequired in core/internal/contract/problem.go; the history stores this text for sign-in needs. */
export const AUTH_REQUIRED_ERROR = "the source needs a sign-in or an API key";
export const SIGN_IN_LABEL = "Sign in to {source}";

export const DownloadDetailWords = {
	connections: "connections",
	hostAllows: "host allows",
	started: "started",
	avg: "avg",
	speedLimited: "speed limited",
	piece: "Piece",
	of: "of"
} as const;

export const DOWNLOADING_TEXT = "Downloading";
export const INSTALLING_TEXT = "Installing";
export const QUEUED_TEXT = "Queued";
export const PAUSED_TEXT = "Paused";
export const PAUSE_TEXT = "Pause";
export const RESUME_TEXT = "Resume";
export const CANCEL_TEXT = "Cancel";
export const PLAYING_TEXT = "Playing";
export const STOP_GAME_TEXT = "Stop game";

export const STALE_HINT_TEXT = "Not played in 30 days";
export const FAILED_TEXT = "Failed";
