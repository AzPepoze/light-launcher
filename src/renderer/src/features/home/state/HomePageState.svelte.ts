import {
	ClearPreferredLauncher,
	GetAutoScannedGames,
	SetPreferredLauncher,
	onEvent
} from "@lib/api";
import * as service from "@lib/homeService";
import { getGamePath } from "@lib/gameUtils";
import { createLogger } from "@lib/logger";
import { openRunPage } from "@stores/navigationStore";
import { notifications } from "@stores/notificationStore";
import { plainMessage } from "@lib/plainMessage";
import { getHomeView, saveHomeViewMode } from "@stores/homeViewStore";
import { gameActivity } from "@stores/gameActivity.svelte";
import {
	createListView,
	type ListViewFilters
} from "@components/shared/listview/listViewState.svelte";
import { applyListView } from "@components/shared/listview/listQuery";
import type { ListFilterValue, ListOrder } from "@components/shared/listview/listTypes";
import { HOME_SCAN_EVENT } from "@lib/features/events";
import { loadAppSettings } from "@lib/settingsService";
import { isPartialScan, toHomeScan, toScanGroup, type HomeScan } from "@lib/homeScan";
import type { GameInfo } from "@shared";
import { cardIcons } from "../../../components/games/cardIcons.svelte";
import { needsExeIcon, type CoverFields } from "@lib/iconService";
import { SelectionState } from "./SelectionState.svelte";
import { droppedFiles } from "./homeEvents";
import { droppedPaths } from "@lib/features/droppedPaths";
import type { HomeViewMode } from "./homeViewMemory";
import { NO_FOLDER_KEY } from "./homeSections";
import {
	HOME_LIST_SPEC,
	HOME_VIEW_DEFAULTS,
	defaultOrderOf,
	gamesInFolder,
	homeEntries,
	homeGroups,
	isHomeNarrowed
} from "../homeListSpec";
import { homeStatus, runningFolderScan, type RescanPhase } from "./homeLoadingStatus";
import {
	addLoadingGroups,
	addScanBatch,
	loadedGroups,
	upsertGroup,
	withLibraryCovers,
	type HomeFolderGroup
} from "./scanGroups";

const log = createLogger("HomePage");

function gameIdentity(game: GameInfo): string {
	return getGamePath(game) || game.name || "";
}

function gamesSignature(games: GameInfo[]): string {
	return games
		.map(
			(game) =>
				`${gameIdentity(game)}|${game.name}|${game.config?.PrefixPath ?? ""}|${game.config?.CustomIconPath ?? ""}|${game.isAutoScanned ? "1" : "0"}`
		)
		.sort()
		.join(";");
}

function groupsSignature(groups: HomeFolderGroup[]): string {
	return groups
		.map(
			(group) => `${group.folderPath}:${group.loading ? "1" : "0"}#${gamesSignature(group.games)}`
		)
		.sort()
		.join(";");
}

export class HomePageState {
	games = $state<GameInfo[]>([]);
	scannedFolderGroups = $state<HomeFolderGroup[]>([]);
	prefixes = $state<string[]>(["All Prefixes"]);
	showHelpModal = $state(false);
	showAddModal = $state(false);
	dragging = $state(false);
	isLoading = $state(true);
	scan = $state<HomeScan | null>(null);
	rescanPhase = $state<RescanPhase>("idle");
	rescanFound = $state(0);
	rescanTimer: ReturnType<typeof setTimeout> | null = null;
	status = $derived(
		homeStatus(this.isLoading, this.scan, {
			phase: this.rescanPhase,
			found: this.rescanFound
		})
	);
	/** Progress shown in the header of the folder being scanned. */
	folderScan = $derived(runningFolderScan(this.scan));
	/** True once the library and folder scan are both done and nothing is listed. */
	showEmptyState = $derived(
		!this.isLoading &&
			this.scan?.state !== "running" &&
			this.games.length === 0 &&
			this.scannedFolderGroups.length === 0
	);
	currentView = $state<HomeViewMode>(getHomeView().view);
	/** The search, sort, direction, prefix and folder values of the Home list. Kept across restarts. */
	listView = createListView("home-games", HOME_VIEW_DEFAULTS);

	icons = cardIcons;
	selection = new SelectionState();

	constructor() {
		$effect(() => {
			saveHomeViewMode(this.currentView);
		});
	}

	/** Scanned folders with the cover fields of their library games. Recomputed when either changes. */
	scannedFolderGroupsWithCovers = $derived(withLibraryCovers(this.scannedFolderGroups, this.games));

	/** The games that are not found in a watched folder. */
	manualGames = $derived(this.games.filter((game) => !game.isAutoScanned));

	/** Every game the list can show, each with its folder and last played time. */
	listEntries = $derived(
		homeEntries(this.manualGames, this.scannedFolderGroupsWithCovers, (game) =>
			gameActivity.lastPlayedOf(game)
		)
	);

	/** The entries that pass the search, the prefix and folder values, in the chosen order. */
	visibleEntries = $derived(applyListView(this.listEntries, HOME_LIST_SPEC, this.listView));

	/** The prefix and folder filter groups of the Home list. */
	listGroups = $derived(
		homeGroups(this.prefixes, this.scannedFolderGroupsWithCovers, this.manualGames.length)
	);

	filteredGames = $derived(gamesInFolder(this.visibleEntries, NO_FOLDER_KEY));

	filteredScannedFolderGroups = $derived.by(() => {
		const narrowed = isHomeNarrowed(this.listView.search, this.listView.values);
		return this.scannedFolderGroupsWithCovers
			.map((group) => ({ ...group, games: gamesInFolder(this.visibleEntries, group.folderPath) }))
			.filter((group) => (narrowed ? group.games.length > 0 : true));
	});

	dropUnsubscribe: (() => void) | null = null;
	scanUnsubscribe: (() => void) | null = null;
	iconWarmTimer: ReturnType<typeof setTimeout> | null = null;

	async refreshData(forceScan = false) {
		// Kick the heavier folder scan off now so it overlaps the library fetch.
		const scannedPromise = GetAutoScannedGames(forceScan).catch((error) => {
			log.error("Failed to load scanned folders", error);
			return null;
		});
		const folderPromise = this.prefillScanGroups();

		try {
			const data = await service.refreshHomeData();

			if (gamesSignature(data.games) !== gamesSignature(this.games)) {
				this.games = data.games;
			}
			const nextPrefixes = data.prefixes || ["All Prefixes"];
			if (nextPrefixes.join("|") !== this.prefixes.join("|")) {
				this.prefixes = nextPrefixes;
			}
		} catch (error) {
			log.error("Failed to load library", error);
			notifications.add("Failed to load your library", "error");
		}

		// Render the library before waiting on the scan.
		this.isLoading = false;

		// Wait for the placeholders so none is added after the final result.
		await folderPromise;
		const scannedGroups = await scannedPromise;
		if (scannedGroups) {
			const loaded = loadedGroups(scannedGroups);
			if (groupsSignature(loaded) !== groupsSignature(this.scannedFolderGroups)) {
				this.scannedFolderGroups = loaded;
			}
		}

		this.scheduleIconWarm();
	}

	/**
	 * Rescans watched folders. The top status strip shows the live found count, so the
	 * user never needs a toast for this.
	 */
	async rescan() {
		if (this.rescanPhase === "running") return;
		this.rescanPhase = "running";
		this.rescanFound = 0;
		try {
			await this.refreshData(true);
		} finally {
			if (this.rescanPhase === "running") this.finishRescan();
		}
	}

	/** Keeps the completion line visible briefly, then returns the strip to idle. */
	private finishRescan() {
		this.rescanPhase = "done";
		if (this.rescanTimer) clearTimeout(this.rescanTimer);
		this.rescanTimer = setTimeout(() => {
			this.rescanPhase = "idle";
			this.rescanTimer = null;
		}, 2400);
	}

	/** Lists each configured scan folder as loading until its result arrives. */
	private async prefillScanGroups() {
		const settings = await loadAppSettings();
		if (!settings) return;
		this.scannedFolderGroups = addLoadingGroups(
			this.scannedFolderGroups,
			settings.ScanFolders ?? []
		);
	}

	private scheduleIconWarm() {
		if (this.iconWarmTimer) return;
		this.iconWarmTimer = setTimeout(() => {
			this.iconWarmTimer = null;
			for (const game of [
				...this.games,
				...this.scannedFolderGroupsWithCovers.flatMap((group) => group.games || [])
			]) {
				const path = getGamePath(game);
				if (path && needsExeIcon(game as CoverFields)) {
					void this.icons.request(path, game.config?.CustomIconPath ?? null, "low");
				}
			}
		}, 1200);
	}

	initialize() {
		// Subscribe before the first refresh so the scan's first progress event is not missed.
		this.scanUnsubscribe = onEvent(HOME_SCAN_EVENT, (event: unknown) => {
			const scan = toHomeScan(event);
			if (scan) {
				this.scan = scan;
				if (this.rescanPhase === "running" && scan.state === "running") {
					this.rescanFound = scan.found;
				}
				if (this.rescanPhase !== "idle" && scan.state === "done") {
					this.rescanFound = scan.found;
					if (this.rescanPhase === "running") this.finishRescan();
				}
			}
			const group = toScanGroup(event);
			if (group) {
				this.scannedFolderGroups = isPartialScan(event)
					? addScanBatch(this.scannedFolderGroups, group)
					: upsertGroup(this.scannedFolderGroups, group);
			}
		});
		this.refreshData(false);

		this.dropUnsubscribe = onEvent("FilesDropped", (event: unknown) =>
			this.addDroppedPaths(droppedFiles(event))
		);
	}

	/** Adds dragged-in .exe files and folders. Reads the paths from the drag data. */
	async handleDrop(dataTransfer: DataTransfer) {
		const paths = droppedPaths(dataTransfer);
		if (paths.length === 0) {
			notifications.add("Could not read the dropped path. Use Add game instead.", "error");
			return;
		}
		await this.addDroppedPaths(paths);
	}

	private async addDroppedPaths(paths: string[]) {
		const added = await service.processDroppedFiles(paths);
		if (added === 0) {
			notifications.add("Nothing to add. Drop an .exe file or a folder.", "info");
			return;
		}
		notifications.add(`Successfully added ${added} item(s)`, "success");
		this.refreshData(true);
	}

	destroy() {
		if (this.dropUnsubscribe) this.dropUnsubscribe();
		if (this.scanUnsubscribe) this.scanUnsubscribe();
		if (this.iconWarmTimer) clearTimeout(this.iconWarmTimer);
		if (this.rescanTimer) {
			clearTimeout(this.rescanTimer);
			this.rescanTimer = null;
		}
	}

	async handleQuickLaunch(game: GameInfo, showLogs = false) {
		try {
			await service.quickLaunchGame(game, showLogs);
			this.refreshData();
		} catch (error) {
			log.warn("Quick launch failed", error);
		}
	}

	handleConfigure(game: GameInfo) {
		openRunPage(game.config);
	}

	/** Remembers the picked launcher of a game folder, or clears it when launcherPath is null. */
	async chooseLauncher(game: GameInfo, launcherPath: string | null) {
		try {
			if (launcherPath) {
				await SetPreferredLauncher(game.folder, launcherPath);
			} else {
				await ClearPreferredLauncher(game.folder);
			}
			this.refreshData();
		} catch (error) {
			log.error("Failed to choose launcher", error);
			notifications.add(`Failed to choose launcher: ${plainMessage(error)}`, "error");
		}
	}

	setSearch(text: string): void {
		this.listView.setSearch(text);
	}

	/** Sorts the list, starting each sort in its own direction. */
	setSort(sort: string): void {
		this.listView.update({ ...this.listFilters(), sort, order: defaultOrderOf(sort) });
	}

	setOrder(order: ListOrder): void {
		this.listView.update({ ...this.listFilters(), order });
	}

	/** Sets one filter value by its group id. */
	setValue(key: string, value: ListFilterValue): void {
		const values = { ...this.listView.values, [key]: value };
		this.listView.update({ ...this.listFilters(), values });
	}

	/** Clears the search and every filter value. The sort stays. */
	clearFilters(): void {
		this.listView.update({ ...this.listFilters(), search: "", values: {} });
	}

	togglePanel(): void {
		this.listView.setPanelOpen(!this.listView.panelOpen);
	}

	private listFilters(): ListViewFilters {
		return {
			search: this.listView.search,
			sort: this.listView.sort,
			order: this.listView.order,
			values: this.listView.values
		};
	}

	/** The paths of the games the grid shows, for select all. */
	visiblePaths(): string[] {
		return this.getVisibleGames().map((game) => getGamePath(game));
	}

	getVisibleGames(): GameInfo[] {
		const visible: GameInfo[] = [...this.filteredGames];
		for (const group of this.filteredScannedFolderGroups) {
			visible.push(...group.games);
		}
		return visible;
	}
}
