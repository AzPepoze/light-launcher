import { untrack } from "svelte";
import { notifications } from "@stores/notificationStore";
import { createLogger } from "../../lib/logger";
import {
	LIBRARY_CHANGED_EVENT,
	LIBRARY_GAME_EVENT,
	LIBRARY_REMOVED_EVENT,
	LIBRARY_SYNC_EVENT
} from "../../lib/features/events";
import { createLatest } from "../../lib/latest";
import { plainMessage } from "../../lib/plainMessage";
import { listen } from "../../lib/features/rpc";
import { libraryApi } from "../../lib/features/libraryApi";
import type {
	Game,
	LibraryOverview,
	LibraryQuery,
	LibrarySource,
	LibrarySyncProgress,
	SidebarGroup,
	SourceAction
} from "../../lib/features/types";
import { BrowseFeed } from "./browseFeed.svelte";
import {
	browseQuery,
	hasBrowseFilters,
	setBrowseValue,
	setOrder,
	setSort,
	type BrowseFilters
} from "./browseFilters";
import {
	anyPicked,
	clearedFilters,
	LIBRARY_VIEW_DEFAULTS,
	libraryQuery,
	sourceValues,
	switchedFilters,
	toLibraryFilters,
	withLibraryFilters,
	type LibraryOrder
} from "./libraryFilters";
import { createListView } from "../../components/shared/listview/listViewState.svelte";
import type { ListFilterValue } from "../../components/shared/listview/listTypes";
import { libraryErrorMessage } from "./libraryError";
import { LibraryPager, PAGE_SIZE, pagesToLoad, type PagerSnapshot } from "./libraryPager";
import { librarySections, pickSection, showsSection } from "./librarySections";
import { LOCAL_SOURCE } from "../../lib/features/librarySources";
import { loadSavedFilters, storeSavedFilters, type SavedFilter } from "./savedFilters";
import { choiceGroupsOf, pluginGroupsOf, sidebarGroupsFor } from "./sidebarGroups";

/** Library events come often during an import. Reloading waits this long, then runs once. */
const REFRESH_DELAY_MS = 1000;
const SEARCH_DELAY_MS = 150;
/** A select or toggle waits this long, so a quick run of clicks reloads the lists once. */
const FILTER_DELAY_MS = 120;

const EMPTY_OVERVIEW: LibraryOverview = {
	sources: [],
	tags: [],
	stats: { total: 0, installed: 0, updates: 0, bytes: 0, playtime: 0 }
};
/** The list of a source that has not loaded yet. */
const NO_LIST: SectionList = { total: null, generation: 0, error: "", reloading: false };
const log = createLogger("Library");

/** What one source's list shows on the page. */
export interface SectionList {
	/** Games that match the filters, or null until the first page arrives. */
	total: number | null;
	/** Changes whenever the source's pages are dropped. The grid asks again when it does. */
	generation: number;
	/** The message of the last failed load, or an empty string. */
	error: string;
	/** True while a filter change reloads the first page. The old games stay on screen until then. */
	reloading: boolean;
}

/**
 * What the library page shows. Every source has its own list (one pager and one grid), and all
 * lists share one filter set. A plugin group shows its browse instead of its list while a choice is picked.
 */
export class LibraryState {
	overview = $state<LibraryOverview>(EMPTY_OVERVIEW);
	overviewLoaded = $state(false);
	overviewError = $state("");
	/** The sort, direction, values and panel of the page. Kept across restarts. */
	view = createListView("library-games", LIBRARY_VIEW_DEFAULTS);
	/** The filters every source uses, read from the page's list view. */
	filters = $derived<BrowseFilters>({
		query: this.view.search,
		values: this.view.values,
		sort: this.view.sort,
		order: this.view.order
	});
	savedFilters = $state<SavedFilter[]>(loadSavedFilters());
	/** The list of each source on the page, by source id. */
	lists = $state<Record<string, SectionList>>({});
	syncs = $state<Record<string, LibrarySyncProgress>>({});
	/** The id of the plugin action that is running, or an empty string. */
	runningAction = $state("");

	/** One pager per source. Created on first use, so each source loads its own pages. */
	private readonly pagers = new Map<string, LibraryPager>();
	private readonly overviewLatest = createLatest<LibraryOverview>();
	/** Plugin choices for the sidebar. Loaded when a source opens. */
	readonly browse = new BrowseFeed();
	sections = $derived(librarySections(this.overview.sources));
	/** The sources that show in the rail. Empty plugin sources are left out. */
	visibleSections = $derived(this.sections.filter((source) => this.isShown(source)));
	/** The source the rail picked, or an empty string for none yet. */
	activeSource = $state("");
	/** The one source on the page. The sidebar and the grid both follow it. */
	activeSection = $derived(pickSection(this.visibleSections, this.activeSource));
	sidebarGroups = $derived(
		sidebarGroupsFor(this.activeSection, this.overview.tags, this.browse.choices)
	);
	filtersActive = $derived(hasBrowseFilters(this.filters));

	private refreshTimer: ReturnType<typeof setTimeout> | undefined;
	private applyTimer: ReturnType<typeof setTimeout> | undefined;

	/** The list of a source. Reads as empty until its first page arrives. */
	listOf(source: string): SectionList {
		if (this.browse.shows(source)) {
			return {
				total: this.browse.total,
				generation: this.browse.version,
				error: this.browse.error,
				reloading: false
			};
		}
		return this.lists[source] ?? NO_LIST;
	}

	/** Asks again for the rows that failed: the plugin browse when it shows, then the overview. */
	retry(source: string): void {
		if (this.browse.shows(source)) this.browse.reloadCurrent();
		void this.refresh();
	}

	/** Loads the counts and tags, then the list of each source. Pages load when the grid asks. */
	async start(): Promise<void> {
		await this.loadOverview();
		this.syncPagers();
		this.loadActiveChoices();
	}

	/** Drops every loaded list page and reloads the overview. Saved sidebar choices are kept. */
	async refresh(): Promise<void> {
		for (const pager of this.pagers.values()) pager.reset();
		await this.loadOverview();
		this.syncPagers();
		this.loadActiveChoices();
	}

	/** Reloads soon, once per burst of library events. */
	scheduleRefresh(): void {
		if (this.refreshTimer !== undefined) return;
		this.refreshTimer = setTimeout(() => {
			this.refreshTimer = undefined;
			void this.refresh();
		}, REFRESH_DELAY_MS);
	}

	/** Asks for the pages of one source behind a visible range. Only missing pages are loaded. */
	requestRange(source: string, start: number, end: number): void {
		// Reading the generation here makes the caller run again after that source's pages were dropped.
		const generation = this.listOf(source).generation;
		untrack(() => {
			if (this.browse.shows(source)) {
				this.browse.requestRange(start, end);
				return;
			}
			const total = this.listOf(source).total ?? PAGE_SIZE;
			this.pagers.get(source)?.requestPages(pagesToLoad({ start, end }, total), generation);
		});
	}

	/** The game at one index of a source's list. Undefined while its page loads. */
	gameAt(source: string, index: number): Game | undefined {
		if (this.browse.shows(source)) return this.browse.gameAt(index);
		return this.pagers.get(source)?.gameAt(index);
	}

	setQuery(text: string): void {
		this.view.setSearch(text);
		this.scheduleApply(SEARCH_DELAY_MS);
	}

	/** Sets one filter value by its key: a toggle's option, or a group id. Used by every filter group. */
	setValue(key: string, value: ListFilterValue): void {
		this.commit(setBrowseValue(this.filters, key, value));
		this.scheduleApply(FILTER_DELAY_MS);
	}

	setSort(value: string): void {
		this.commit(setSort(this.filters, value));
		this.applyFilters();
	}

	setOrder(order: LibraryOrder): void {
		this.commit(setOrder(this.filters, order));
		this.applyFilters();
	}

	/** Writes the filters into the list view, which keeps them. */
	private commit(next: BrowseFilters): void {
		this.view.update({
			search: next.query,
			sort: next.sort,
			order: next.order,
			values: next.values
		});
	}

	/**
	 * Shows another source's groups in the sidebar. The choices and the plugin browse of the source
	 * left are dropped, and no plugin is asked.
	 */
	selectSource(source: string): void {
		if (source === this.activeSource) return;
		this.activeSource = source;
		this.browse.stop();
		this.commit(switchedFilters(this.filters, this.sidebarGroups));
		this.applyFilters();
		this.loadActiveChoices();
	}

	/** A section shows when it is local, or a plugin source with games, an error or a live browse. */
	private isShown(source: LibrarySource): boolean {
		if (this.browse.shows(source.source)) return true;
		const list = this.listOf(source.source);
		return showsSection(source, source.count, list.error !== "");
	}

	/** The text typed into a dynamic group's search. */
	choiceQuery(groupId: string): string {
		return this.browse.choiceSearch[groupId] ?? "";
	}

	/** Whether a dynamic group's choices have arrived for the sidebar. */
	choicesLoaded(groupId: string): boolean {
		return this.browse.choices[groupId] !== undefined;
	}

	choicesLoading(groupId: string): boolean {
		return this.browse.choiceStatus[groupId] === "loading";
	}

	choicesFailed(groupId: string): boolean {
		return this.browse.choiceStatus[groupId] === "failed";
	}

	/** Asks the plugin again for one dynamic group's choices. Only the refresh and retry buttons call this. */
	refreshChoices(group: SidebarGroup): void {
		this.browse.refreshChoices(group);
	}

	/** Asks the plugin for the choices the active source's dynamic groups lack. Saved ones are not asked again. */
	private loadActiveChoices(): void {
		const section = this.activeSection;
		if (!section) return;
		this.browse.showChoices(section.source, choiceGroupsOf(section));
	}

	searchChoices(group: SidebarGroup, text: string): void {
		this.browse.searchChoices(group, text);
	}

	/** Clears every filter but the sort, which the user keeps. */
	clearFilters(): void {
		clearTimeout(this.applyTimer);
		this.commit(clearedFilters(this.filters, this.sidebarGroups));
		this.applyFilters();
	}

	saveCurrentFilter(name: string): void {
		const trimmed = name.trim();
		if (!trimmed) return;
		const entry: SavedFilter = {
			id: `${Date.now()}`,
			name: trimmed,
			filters: toLibraryFilters(this.filters)
		};
		this.savedFilters = [...this.savedFilters, entry];
		storeSavedFilters(this.savedFilters);
	}

	applySavedFilter(entry: SavedFilter): void {
		clearTimeout(this.applyTimer);
		this.commit(withLibraryFilters(this.filters, entry.filters));
		this.applyFilters();
	}

	deleteSavedFilter(id: string): void {
		this.savedFilters = this.savedFilters.filter((entry) => entry.id !== id);
		storeSavedFilters(this.savedFilters);
	}

	/** Puts a changed game into the cached pages, so its tile updates at once. */
	replaceGame(game: Game): void {
		for (const pager of this.pagers.values()) pager.replaceGame(game);
	}

	isSyncing(source: string): boolean {
		return this.syncs[source]?.phase === "running";
	}

	/** Starts an import from a plugin source. Progress arrives as library.sync events. */
	async startSync(source: string): Promise<void> {
		this.setSyncProgress({ source, phase: "running", imported: 0, skipped: 0, failed: 0 });
		try {
			await libraryApi.syncSource(source);
		} catch (err) {
			this.setSyncProgress({
				source,
				phase: "error",
				imported: 0,
				skipped: 0,
				failed: 0,
				message: plainMessage(err)
			});
		}
	}

	/** Runs one action a source declares. Refreshes the lists when the plugin asks. */
	async runSourceAction(source: string, action: SourceAction): Promise<void> {
		if (this.runningAction) return;
		this.runningAction = action.id;
		try {
			const result = await libraryApi.runAction(source, action.id, null);
			if (result.message) notifications.success(result.message);
			if (result.refresh) {
				await this.refresh();
				if (this.browse.shows(source)) this.browse.reloadCurrent();
			}
		} catch (err) {
			notifications.error(libraryErrorMessage(err));
		} finally {
			this.runningAction = "";
		}
	}

	/** Keeps the lists in step with library events. Returns a function that stops them. */
	subscribe(): () => void {
		const stops = [
			listen<unknown>(LIBRARY_CHANGED_EVENT, () => this.scheduleRefresh()),
			listen<unknown>(LIBRARY_REMOVED_EVENT, () => this.scheduleRefresh()),
			listen<LibrarySyncProgress>(LIBRARY_SYNC_EVENT, (event) => this.applySyncEvent(event)),
			listen<{ id: number }>(LIBRARY_GAME_EVENT, (event) => this.refreshGame(event.id))
		];
		return () => {
			stops.forEach((stop) => stop());
			clearTimeout(this.refreshTimer);
			clearTimeout(this.applyTimer);
			this.browse.stop();
			this.refreshTimer = undefined;
		};
	}

	private async loadOverview(): Promise<void> {
		try {
			const reply = await this.overviewLatest(libraryApi.overview());
			if (!reply.current) return;
			this.overview = reply.value;
			this.overviewError = "";
			this.overviewLoaded = true;
		} catch (err) {
			this.overviewError = plainMessage(err);
			this.overviewLoaded = true;
		}
	}

	/** Makes sure every section has a pager. A new pager loads its first page at once. */
	private syncPagers(): void {
		for (const section of this.sections) this.pagerFor(section.source);
	}

	private pagerFor(source: string): LibraryPager {
		const existing = this.pagers.get(source);
		if (existing) return existing;
		const pager = new LibraryPager({
			query: this.queryFor(source),
			listPage: libraryApi.list,
			onChange: (snapshot) => this.applyPagerSnapshot(source, snapshot)
		});
		this.pagers.set(source, pager);
		pager.reset();
		return pager;
	}

	private queryFor(source: string): LibraryQuery {
		return libraryQuery(source, toLibraryFilters(this.filters));
	}

	/** Runs applyFilters after the delay. A newer change inside the delay replaces the older one. */
	private scheduleApply(delayMs: number): void {
		clearTimeout(this.applyTimer);
		this.applyTimer = setTimeout(() => this.applyFilters(), delayMs);
	}

	/** Reads every list again with the current filters. Only a user filter change gets here. */
	private applyFilters(): void {
		for (const [source, pager] of this.pagers) pager.setQuery(this.queryFor(source));
		this.applyBrowse();
	}

	/**
	 * Shows the plugin browse of the active source while it has a picked choice, and asks the plugin
	 * for it. With no choice picked, the grid goes back to the local list and the plugin is not asked.
	 */
	private applyBrowse(): void {
		const section = this.activeSection;
		if (!section || section.source === LOCAL_SOURCE) return;
		const values = sourceValues(this.filters.values, pluginGroupsOf(section));
		if (!anyPicked(values)) {
			this.browse.clearResults();
			return;
		}
		this.browse.reload(browseQuery(section.source, { ...this.filters, values }));
	}

	private applyPagerSnapshot(source: string, snapshot: PagerSnapshot): void {
		this.lists = {
			...this.lists,
			[source]: {
				total: snapshot.total,
				generation: snapshot.generation,
				error: snapshot.error ? libraryErrorMessage(snapshot.error) : "",
				reloading: snapshot.reloading
			}
		};
	}

	private applySyncEvent(event: LibrarySyncProgress): void {
		this.setSyncProgress(event);
		if (event.phase !== "running") this.scheduleRefresh();
	}

	private setSyncProgress(progress: LibrarySyncProgress): void {
		this.syncs = { ...this.syncs, [progress.source]: progress };
	}

	private hasGame(id: number): boolean {
		return [...this.pagers.values()].some((pager) => pager.hasGame(id));
	}

	/** Reloads one game when its tile is on screen. Other games wait for the next reload. */
	private async refreshGame(id: number): Promise<void> {
		if (!this.hasGame(id)) return;
		try {
			const { game } = await libraryApi.get(id);
			this.replaceGame(game);
		} catch (err) {
			log.warn(`could not refresh game ${id}`, plainMessage(err));
		}
	}
}
