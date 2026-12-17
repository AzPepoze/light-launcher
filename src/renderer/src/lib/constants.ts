import * as core from "@shared";

export const DEFAULT_LAUNCH_OPTIONS: core.LaunchOptions = {
	...({
		Name: "Launcher",
		LauncherPath: "",
		GamePath: "",
		UseGamePath: false,
		PrefixPath: "",
		ProtonPath: "",
		CustomArgs: "",
		EnvVars: "",
		Extras: {
			EnableMangoHud: false,
			EnableGamemode: false,
			UseNativeDotNet: false,
			DisableXalia: false,
			ForceX11: false,
			UseWineWayland: false,
			Lsfg: {
				Enabled: false,
				Multiplier: core.DefaultMultiplier,
				PerfMode: false,
				DllPath: "",
				Gpu: "",
				FlowScale: "0.8",
				Pacing: "none",
				AllowFp16: false
			},
			Gamescope: {
				Enabled: false,
				Width: "1920",
				Height: "1080",
				RefreshRate: "60",
				ForceGrabCursor: false
			},
			Memory: {
				Enabled: false,
				Value: "4G"
			}
		}
	} as core.LaunchOptions)
};

/** Hosts the in-app downloader can fetch. The preferred-host setting offers these. */
export const RESOLVABLE_HOSTS: string[] = [
	"pixeldrain",
	"mediafire",
	"workupload",
	"datanodes",
	"krakenfiles",
	"buzzheavier",
	"mixdrop",
	"mega"
];

/** The stored value for "no preferred host". */
export const NO_PREFERRED_HOST = "";

/** Shown on a file the source says needs a sign-in the person has not given. */
export const NEEDS_SIGN_IN_TEXT = "Needs sign-in";

/** Tooltip on a file whose host the in-app downloader cannot fetch. */
export const UNRESOLVABLE_HOST_TEXT = "This host can't be downloaded in the app. Opens in browser.";

/** Words on the Downloads page rows and dialogs. */
export const DOWNLOAD_COPY = {
	installed: "Installed",
	downloaded: "Downloaded",
	notLinked: "Installed, not linked to a game",
	linkToGame: "Link to game",
	linkDialogTitle: "Link to game",
	linkChoose: "Choose a game",
	linkConfirm: "Link",
	cancel: "Cancel",
	linkNoGames: "No games in the library yet",
	play: "Play",
	openFolder: "Open folder",
	openFolderFailed: "Failed to open file location",
	clearFinished: "Clear finished",
	remove: "Remove from list"
};

export const REMOVE_GAME_COPY = {
	heading: "Remove game",
	removeLabel: "Remove from library",
	hideLabel: "Hide from library",
	keepNote: "Files stay on disk. You can add it again later.",
	localKeepNote: "Files stay on disk.",
	deleteLabel: "Delete game folder",
	deleteNote: "Erases the folder and every file in it.",
	cancel: "Cancel",
	remove: "Remove",
	hide: "Hide",
	deleteFolder: "Delete folder"
} as const;

export const REMOVE_GAMES_TEXT = {
	removed: "Removed",
	games: "games",
	failed: "could not be removed"
} as const;
