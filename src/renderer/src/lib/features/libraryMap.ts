import type {
	BrowsePage,
	BrowseQuery,
	FilterOption,
	Game,
	GameChange,
	GameFile,
	GamePreview,
	IncomingItem,
	IncomingListResponse,
	IncomingSuggestion,
	LibraryEditableFields,
	LibraryGetResponse,
	LibraryListPage,
	LibraryOverview,
	LibraryPageRequest,
	LibraryQuery,
	LibrarySort,
	LibraryStats,
	NameCount,
	PreviewFile,
	SearchResponse,
	SidebarGroup,
	SidebarGroupType,
	SidebarOption,
	SidebarSort,
	SourceAction,
	SourceBadge,
	SourceCard,
	SourceTile,
	UpdateCheckEvent,
	UpdateCheckIssue,
	UpdateCheckOutcome,
	UpdateHistoryEntry,
	UpdateResult,
	UpdateStatus,
	UpdatesResponse,
	SourceProblem,
	SourceProblemAction
} from "./types";
import type {
	WireBrowsePage,
	WireBrowseRequest,
	WireCheck,
	WireFileCandidate,
	WireFilterOption,
	WireGame,
	WireGameDetail,
	WireGameDTO,
	WireGameFile,
	WireGameUpdate,
	WireIncomingItem,
	WireIncomingReport,
	WireLibraryFilter,
	WireLibraryList,
	WireLibraryOverview,
	WireLibraryStats,
	WireNameCount,
	WirePreview,
	WireSearchResult,
	WireSourceProblem,
	WireSidebarGroup,
	WireSidebarOption,
	WireSortDefault,
	WireSourceAction,
	WireSourceCard,
	WireSuggestion,
	WireUpdateCheckEvent,
	WireUpdateCheckIssue,
	WireUpdateCheckOutcome,
	WireUpdateHistoryEntry,
	WireUpdateStatus,
	WireUpdatesSummary
} from "./wire";

const HTML_ENTITIES: Record<string, string> = {
	"&amp;": "&",
	"&lt;": "<",
	"&gt;": ">",
	"&quot;": '"',
	"&#39;": "'",
	"&nbsp;": " "
};

/** Turns source descriptions (HTML) into plain text with line breaks. */
export function htmlToText(html: string | null | undefined): string | null {
	if (!html) return null;
	const text = html
		.replace(/<br\s*\/?>/gi, "\n")
		.replace(/<\/p>/gi, "\n\n")
		.replace(/<[^>]*>/g, "")
		.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (entity) => HTML_ENTITIES[entity])
		.trim();
	return text || null;
}

function orNull(value: string | null | undefined): string | null {
	return value || null;
}

/** Same rule as the Go "updates" filter: a stored version that differs from the installed one. */
export function hasNewVersion(version: string | null, installedVersion: string | null): boolean {
	return Boolean(installedVersion) && Boolean(version) && version !== installedVersion;
}

export function toGame(wire: WireGame): Game {
	return {
		id: wire.id,
		source: wire.source,
		url: wire.url,
		title: wire.title,
		version: wire.version,
		developer: wire.developer,
		engine: wire.engine,
		tags: wire.tags ?? [],
		cover: wire.coverUrl,
		coverLocal: wire.coverLocal,
		screenshots: wire.screenshots ?? [],
		screenshotLocals: wire.screenshotsLocal ?? [],
		description: wire.descriptionText,
		favorite: wire.favorite === 1,
		notes: wire.notes,
		installed: Boolean(wire.installDir),
		installedVersion: wire.installedVersion,
		installDir: wire.installDir,
		installSize: wire.installSize,
		exePath: wire.exePath,
		exeArgs: wire.exeArgs,
		playtimeS: wire.playtimeS,
		lastPlayedAt: wire.lastPlayedAt,
		addedAt: wire.addedAt,
		updateAvailable: hasNewVersion(wire.version, wire.installedVersion),
		origin: wire.origin,
		sourceKind: wire.sourceKind === "local" ? "local" : "plugin",
		folderPath: wire.folderPath ?? null,
		scanFolder: wire.scanFolder ?? null,
		localConfig: wire.localConfig ?? null,
		pinned: wire.pinned === 1,
		filesProblem: toSourceProblem(wire.filesProblem)
	};
}

function toStats(wire: WireLibraryStats): LibraryStats {
	return {
		total: wire.total,
		installed: wire.installed,
		updates: wire.updates,
		bytes: wire.bytes,
		playtime: wire.playtime
	};
}

const SOURCE_TILES: SourceTile[] = ["poster", "wide", "square"];

/** Unknown or missing tile names fall back to the portrait poster. */
export function toSourceTile(value: string | undefined): SourceTile {
	return SOURCE_TILES.find((tile) => tile === value) ?? "poster";
}

const SIDEBAR_TYPES: SidebarGroupType[] = ["search", "toggles", "select", "multi", "sort"];

/** Unknown group types are dropped so a newer plugin cannot break the sidebar. */
export function toSidebarGroups(groups: WireSidebarGroup[] | null | undefined): SidebarGroup[] {
	const mapped: SidebarGroup[] = [];
	for (const group of groups ?? []) {
		const type = SIDEBAR_TYPES.find((known) => known === group.type);
		if (!type) continue;
		mapped.push({
			type,
			id: group.id,
			label: group.label ?? "",
			placeholder: group.placeholder ?? "",
			options: (group.options ?? []).map(toSidebarOption),
			dynamic: group.dynamic === true,
			searchable: group.searchable === true,
			orderable: group.orderable === true,
			default: toSortDefault(group.default)
		});
	}
	return mapped;
}

function toSidebarOption(option: WireSidebarOption | WireFilterOption): SidebarOption {
	return {
		value: option.value,
		label: option.label,
		icon: "icon" in option && option.icon ? option.icon : null,
		count: "count" in option && typeof option.count === "number" ? option.count : null
	};
}

function toSortDefault(value: WireSortDefault | undefined): SidebarSort | null {
	if (!value) return null;
	if (value.order !== "asc" && value.order !== "desc") return null;
	return { value: value.value, order: value.order };
}

/** A browse result is not in the library yet, so it has no id and no local state. */
export function toBrowseGame(wire: WireGameDTO): Game {
	return {
		id: 0,
		source: wire.source,
		url: wire.url,
		title: wire.title,
		version: orNull(wire.version),
		developer: orNull(wire.developer),
		engine: orNull(wire.engine),
		tags: wire.tags ?? [],
		cover: orNull(wire.coverUrl),
		coverLocal: null,
		screenshots: wire.screenshots ?? [],
		screenshotLocals: [],
		description: htmlToText(wire.descriptionHtml),
		favorite: false,
		notes: null,
		installed: false,
		installedVersion: null,
		installDir: null,
		installSize: null,
		exePath: null,
		exeArgs: null,
		playtimeS: 0,
		lastPlayedAt: null,
		addedAt: "",
		updateAvailable: false,
		origin: "plugin",
		sourceKind: "plugin",
		folderPath: null,
		scanFolder: null,
		localConfig: null,
		pinned: false,
		filesProblem: null
	};
}

export function toBrowsePage(wire: WireBrowsePage): BrowsePage {
	return {
		games: (wire.games ?? []).map(toBrowseGame),
		nextCursor: wire.nextCursor ?? null,
		total: typeof wire.total === "number" ? wire.total : null
	};
}

export function toFilterOptions(options: WireFilterOption[] | null | undefined): FilterOption[] {
	return (options ?? []).map((option) => ({
		value: option.value,
		label: option.label,
		count: typeof option.count === "number" ? option.count : null
	}));
}

export function toWireBrowseRequest(query: BrowseQuery): WireBrowseRequest {
	const request: WireBrowseRequest = { source: query.source, limit: query.limit };
	if (query.query) request.query = query.query;
	if (Object.keys(query.filters).length > 0) request.filters = query.filters;
	if (query.sort) request.sort = query.sort;
	if (query.order) request.order = query.order;
	if (query.cursor) request.cursor = query.cursor;
	return request;
}

/** The launcher uses library scope when a plugin names none. */
function toActionScope(scope: string | undefined): "library" | "game" {
	return scope === "game" ? "game" : "library";
}

function toSourceActions(actions: WireSourceAction[] | null | undefined): SourceAction[] {
	return (actions ?? []).map((action) => ({
		id: action.id,
		label: action.label,
		icon: action.icon,
		method: action.method,
		scope: toActionScope(action.scope)
	}));
}

/** The server sends only the three known badge names, so the cast is safe. */
function toSourceCard(card: WireSourceCard | null | undefined): SourceCard | null {
	if (!card) return null;
	return { ...card, badges: card.badges as SourceBadge[] | undefined };
}

function toNameCounts(wire: WireNameCount[] | null | undefined): NameCount[] {
	return (wire ?? []).map((item) => ({ name: item.name, count: item.count }));
}

export function toLibraryOverview(wire: WireLibraryOverview): LibraryOverview {
	return {
		sources: (wire.sources ?? []).map((source) => ({
			source: source.id,
			label: source.label,
			kind: source.kind === "local" ? "local" : "plugin",
			plugin: source.plugin ?? null,
			capabilities: source.capabilities ?? [],
			sync: source.sync === true,
			updateCheck: source.updateCheck === true,
			count: source.count,
			tile: toSourceTile(source.tile),
			cover: source.cover,
			actions: toSourceActions(source.actions),
			card: toSourceCard(source.card),
			sidebar: toSidebarGroups(source.sidebar),
			gamesFolder: orNull(source.gamesFolder),
			engines: toNameCounts(source.engines),
			tags: toNameCounts(source.tags)
		})),
		tags: (wire.tags ?? []).map((tag) => ({ tag: tag.tag, count: tag.count })),
		stats: toStats(wire.stats)
	};
}

export function toLibraryListPage(wire: WireLibraryList): LibraryListPage {
	const page: LibraryListPage = { items: (wire.items ?? []).map(toGame) };
	if (typeof wire.total === "number") page.total = wire.total;
	return page;
}

/** The server names for each sort. Titles read A to Z; dates and play times read newest first. */
const SORT_REQUESTS: Record<LibrarySort, { sort: string; order: "asc" | "desc" }> = {
	title: { sort: "title", order: "asc" },
	added: { sort: "added", order: "desc" },
	lastPlayed: { sort: "lastPlayed", order: "desc" }
};

export function toWireListRequest(
	query: LibraryQuery,
	page: LibraryPageRequest
): WireLibraryFilter {
	const request: WireLibraryFilter = {
		search: query.search,
		source: query.source,
		tags: query.tags,
		engine: query.engine,
		status: null,
		favorite: query.favorite,
		// Go takes a pointer here: null means "any install state", not false.
		installed: query.installed ? true : null,
		updates: query.updates,
		hidden: false,
		sort: SORT_REQUESTS[query.sort].sort,
		order: SORT_REQUESTS[query.sort].order,
		offset: page.offset,
		limit: page.limit,
		wantTotal: page.wantTotal
	};
	return request;
}

function toGameFile(wire: WireGameFile): GameFile {
	return {
		id: wire.id,
		label: wire.label,
		url: wire.url,
		filename: wire.filename,
		size: wire.size,
		host: wire.host,
		kind: wire.kind,
		platform: wire.platform,
		requiresAuth: wire.requiresAuth === 1,
		group: wire.group,
		resolvable: wire.resolvable
	};
}

function toGameChange(wire: WireCheck): GameChange {
	return {
		id: wire.id,
		checkedAt: wire.checkedAt,
		from: wire.oldVersion,
		to: wire.newVersion,
		changelog: wire.changelog,
		seen: wire.seen === 1,
		applied: wire.applied === 1
	};
}

export function toGameDetail(wire: WireGameDetail): LibraryGetResponse {
	return {
		game: toGame(wire),
		files: (wire.files ?? []).map(toGameFile),
		changes: (wire.changes ?? []).map(toGameChange)
	};
}

export function toGameUpdate(id: number, fields: LibraryEditableFields): WireGameUpdate {
	return { id, ...fields };
}

function toSearchErrors(results: WireSearchResult[]): string[] {
	return results
		.filter((result) => result.error)
		.map((result) => `${result.source}: ${result.error}`);
}

export function toSearchResponse(results: WireSearchResult[]): SearchResponse {
	const hits = results.flatMap((result) =>
		(result.games ?? []).map((game) => ({
			url: game.url,
			title: game.title,
			source: result.source,
			score: game.score
		}))
	);
	return { hits, errors: toSearchErrors(results) };
}

function toPreviewFile(wire: WireFileCandidate): PreviewFile {
	return {
		id: wire.id,
		label: wire.label,
		url: wire.url,
		filename: orNull(wire.filename),
		size: wire.size || null,
		host: orNull(wire.host),
		kind: wire.kind,
		platform: wire.platform || "unknown",
		requiresAuth: wire.requiresAuth ?? false
	};
}

export function toPreview(wire: WirePreview): GamePreview {
	const game: WireGameDTO = wire.game;
	return {
		source: game.source,
		title: game.title,
		version: orNull(game.version),
		developer: orNull(game.developer),
		engine: orNull(game.engine),
		tags: game.tags ?? [],
		description: htmlToText(game.descriptionHtml),
		cover: orNull(game.coverUrl),
		url: game.url,
		existing: wire.existing,
		files: (wire.files ?? []).map(toPreviewFile),
		sourceLabel: wire.sourceLabel
	};
}

/** Turns the updates summary into the updates view. Games with a newer version come from the given list. */
export function toUpdatesSummary(summary: WireUpdatesSummary, games: Game[]): UpdatesResponse {
	const updatable = games.filter((game) => game.updateAvailable);
	const last = summary.last;
	return {
		count: summary.unseen,
		games: updatable,
		errors: (last?.results ?? [])
			.filter((result) => result.error)
			.map((result) => `${result.title}: ${result.error}`),
		lastCheckedAt: last?.checkedAt ?? null
	};
}

/** Unknown result values are treated as a check that found nothing. */
function toUpdateResult(value: string): UpdateResult {
	return value === "update" || value === "error" ? value : "current";
}

/** Maps the check history. Unknown result values are treated as a check that found nothing. */
export function toUpdateHistory(entries: WireUpdateHistoryEntry[]): UpdateHistoryEntry[] {
	return entries.map((entry) => ({
		id: entry.id,
		gameId: entry.gameId,
		title: entry.title,
		checkedAt: entry.checkedAt,
		from: entry.from,
		to: entry.to,
		result: toUpdateResult(entry.result),
		error: entry.error,
		coverPath: entry.coverPath,
		coverUrl: entry.coverUrl,
		source: entry.source
	}));
}

/** A skipped game is not a check result from the source, so it keeps its own value. */
function toOutcomeResult(value: string): UpdateCheckOutcome["result"] {
	return value === "skipped" ? "skipped" : toUpdateResult(value);
}

function toUpdateCheckOutcome(wire: WireUpdateCheckOutcome): UpdateCheckOutcome {
	return {
		gameId: wire.gameId,
		title: wire.title,
		from: wire.from,
		to: wire.to,
		result: toOutcomeResult(wire.result),
		error: wire.error,
		coverPath: wire.coverPath,
		coverUrl: wire.coverUrl
	};
}

/** Only the "auth" kind is sent today. Unknown kinds are shown as errors. */
function toUpdateCheckIssue(wire: WireUpdateCheckIssue): UpdateCheckIssue {
	return {
		source: wire.source,
		label: wire.label,
		kind: wire.kind === "auth" ? "auth" : "error",
		message: wire.message,
		games: wire.games
	};
}

export function toUpdateCheckEvent(wire: WireUpdateCheckEvent): UpdateCheckEvent {
	return {
		state: wire.state === "done" ? "done" : "running",
		done: wire.done,
		total: wire.total,
		skipped: wire.skipped,
		current: wire.current,
		result: wire.result ? toUpdateCheckOutcome(wire.result) : null,
		issues: (wire.issues ?? []).map(toUpdateCheckIssue)
	};
}

export function toUpdateStatus(wire: WireUpdateStatus): UpdateStatus {
	return {
		lastCheckedAt: wire.lastCheckedAt,
		running: wire.running,
		progress: wire.progress,
		count: wire.count,
		nextRunAt: wire.nextRunAt,
		games: (wire.games ?? []).map(toGame)
	};
}

function toSuggestion(wire: WireSuggestion): IncomingSuggestion {
	return {
		gameId: wire.gameId,
		title: wire.title,
		cover: wire.cover,
		version: wire.version,
		installed: wire.installed,
		confidence: wire.confidence
	};
}

function toIncomingItem(wire: WireIncomingItem): IncomingItem {
	return {
		name: wire.name,
		size: wire.size,
		mtime: wire.mtime,
		ready: wire.ready,
		ignored: wire.ignored,
		auto: wire.auto,
		suggestions: (wire.suggestions ?? []).map(toSuggestion)
	};
}

export function toIncomingList(wire: WireIncomingReport): IncomingListResponse {
	return {
		configured: wire.configured,
		folder: wire.folder,
		items: (wire.items ?? []).map(toIncomingItem),
		count: wire.count,
		warning: wire.warning
	};
}

const SOURCE_PROBLEM_ACTIONS: readonly SourceProblemAction[] = ["openAccount", "openSettings", "retry", "openUrl"];

function toSourceProblemAction(action: string | undefined): SourceProblemAction | undefined {
	return SOURCE_PROBLEM_ACTIONS.find((known) => known === action);
}

export function toSourceProblem(wire: WireSourceProblem | null | undefined): SourceProblem | null {
	if (!wire) return null;
	return { ...wire, action: toSourceProblemAction(wire.action) };
}
