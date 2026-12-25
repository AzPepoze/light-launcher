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
	install: "Install",
	linkFolder: "Link folder",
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

/** Words on the game page's Install section. */
export const INSTALL_COPY = {
	notInstalled: "Not installed. Download a file above, install from a file, or link a folder.",
	installFromFile: "Install from file…",
	pickArchiveTitle: "Choose an archive to install",
	installing: "Installing"
};

/** The archive types the Install from file dialog offers. */
export const ARCHIVE_FILE_FILTERS = [{ displayName: "Archives", pattern: "*.zip;*.7z;*.rar" }];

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

/** Fixed words of the list pages: the filter panel, the toolbar, the filter chips and the filter groups. */
export const FILTER_TEXT = {
	filters: "Filters",
	clear: "Clear",
	clearAll: "Clear all",
	closeFilters: "Close filters",
	sort: "Sort",
	sortAscending: "Sort ascending",
	sortDescending: "Sort descending",
	searchLabel: "Search",
	any: "Any",
	noChoices: "No choices.",
	noneDeclared: "None declared.",
	noMatches: "No matches",
	loadingChoices: "Loading choices...",
	refreshChoices: "Refresh choices",
	retry: "Retry",
	removeChip: "Remove"
} as const;

/** The width under which the filter panel becomes a slide-over. Keep in step with the SCSS mixin. */
export const FILTER_PANEL_NARROW_QUERY = "(max-width: 899px)";

/** Fixed words of the Library page's filters. */
export const LIBRARY_TEXT = {
	noEngines: "No engines yet",
	noTags: "No tags yet"
} as const;

/** Fixed words of the Proton Versions list. */
export const VERSIONS_LIST_TEXT = {
	searchPlaceholder: "Search versions",
	sortVersion: "Version",
	familyGroup: "Family",
	noMatches: "No versions match these filters."
} as const;

/** Fixed words of the Utilities list. */
export const UTILITIES_LIST_TEXT = {
	searchPlaceholder: "Search utilities",
	sortName: "Name",
	noMatches: "No utilities match this search."
} as const;

/** Fixed words of the Notifications list: search, sort, filter groups and empty states. */
export const NOTIFICATIONS_LIST_TEXT = {
	searchPlaceholder: "Search notifications",
	sortDate: "Date",
	readGroup: "Read",
	readAll: "All",
	readUnread: "Unread",
	levelGroup: "Level",
	categoryGroup: "Category",
	defaultCategory: "Launcher",
	levels: { info: "Info", success: "Success", warning: "Warning", error: "Error" },
	emptyTitle: "No notifications yet",
	emptyHint: "Downloads, updates and plugin messages show up here.",
	noMatchTitle: "No matching notifications",
	noMatchHint: "Change the search or the filters to see more."
} as const;

/** Fixed words of the Plugins list: search, sort, filter groups and empty states. */
export const PLUGINS_LIST_TEXT = {
	searchPlaceholder: "Search plugins",
	communitySearchPlaceholder: "Search community plugins",
	sortName: "Name",
	statusGroup: "Status",
	statusEnabled: "Enabled",
	statusDisabled: "Disabled",
	statusUpdate: "Has update",
	noMatchTitle: "No plugins match",
	noMatchHint: "Change the search or the filters to see more."
} as const;

/** Fixed words of the Home page's list: the toolbar sorts, the filter groups and their empty texts. */
export const HOME_LIST_TEXT = {
	searchPlaceholder: "Search games...",
	allPrefixes: "All Prefixes",
	sortTitle: "Title",
	sortLastPlayed: "Last played",
	prefixGroup: "Prefix",
	folderGroup: "Folder",
	noFolder: "No Folder",
	noPrefixes: "No prefixes yet",
	noFolders: "No folders yet"
} as const;

/** Fixed words of the Activity page's list: the toolbar sorts, the engine group and the subtitle. */
export const ACTIVITY_LIST_TEXT = {
	searchPlaceholder: "Search games...",
	sortLastPlayed: "Last played",
	sortPlaytime: "Playtime",
	sortName: "Name",
	engineGroup: "Engine",
	noEngines: "No engines yet",
	sortedBy: "sorted by"
} as const;

/** Fixed words of the Library Updates list: the search, the sorts, the status filter and its empty text. */
export const UPDATES_LIST_TEXT = {
	searchPlaceholder: "Search game title",
	sortDate: "Date",
	sortGame: "Game",
	statusGroup: "Status",
	statusAttention: "Updates and failures",
	statusAll: "All checks",
	statusUpdate: "Updates",
	statusError: "Failed",
	statusCurrent: "Up to date",
	noMatches: "No checks match these filters."
} as const;

/** Fixed words of the Library Downloads list: the search, the sorts, the state filter and its empty text. */
export const DOWNLOADS_LIST_TEXT = {
	searchPlaceholder: "Search game or file name",
	sortAdded: "Added",
	sortName: "Name",
	sortSize: "Size",
	stateGroup: "State",
	stateActive: "Active",
	stateQueued: "Queued",
	stateFinished: "Finished",
	stateFailed: "Failed",
	noMatches: "No downloads match these filters."
} as const;

/** Fixed words of the Library Incoming list: the search, the sorts, the state and match filters and the empty text. */
export const INCOMING_LIST_TEXT = {
	searchPlaceholder: "Search file name",
	sortDate: "Date",
	sortName: "Name",
	stateGroup: "State",
	stateReady: "Ready",
	stateCopying: "Still copying",
	matchGroup: "Match",
	matchMatched: "Matched",
	matchNone: "No match",
	noMatches: "No files match these filters."
} as const;
