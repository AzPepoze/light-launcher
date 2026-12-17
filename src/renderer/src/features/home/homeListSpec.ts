import type { DropdownOption } from "../../components/shared/Dropdown.svelte";
import { activeValueCount, type ListSpec } from "../../components/shared/listview/listQuery";
import type { ListOrder, ListValues } from "../../components/shared/listview/listTypes";
import { HOME_LIST_TEXT } from "@lib/constants";
import type { SidebarGroup, SidebarOption } from "@lib/features/types";
import type { GameInfo } from "@shared";
import { NO_FOLDER_KEY } from "./state/homeSections";

// ============================
// Config
// ============================

export const HOME_PREFIX_GROUP = "prefix";
export const HOME_FOLDER_GROUP = "folder";
export const HOME_SORT_TITLE = "title";
export const HOME_SORT_LAST_PLAYED = "lastPlayed";

const HOME_SORT_ORDERS: Record<string, ListOrder> = {
	[HOME_SORT_TITLE]: "asc",
	[HOME_SORT_LAST_PLAYED]: "desc"
};

export const HOME_VIEW_DEFAULTS = {
	sort: HOME_SORT_TITLE,
	order: HOME_SORT_ORDERS[HOME_SORT_TITLE],
	values: {},
	panelOpen: false
};

// ============================
// Types
// ============================

/** One game on the Home page, with the folder it is listed in and when it was last played. */
export interface HomeEntry {
	game: GameInfo;
	folderKey: string;
	lastPlayedAt: number;
}

/** A watched folder and the games found in it. */
export interface HomeFolder {
	folderPath: string;
	folderName: string;
	games: GameInfo[];
}

// ============================
// Helpers
// ============================

function matchesPrefix(game: GameInfo, prefix: string): boolean {
	const prefixPath = game.config?.PrefixPath ?? "";
	return prefixPath.endsWith("/" + prefix) || prefixPath.endsWith("\\" + prefix);
}

function option(value: string, label: string, count: number | null): SidebarOption {
	return { value, label, icon: null, count };
}

function group(
	type: SidebarGroup["type"],
	id: string,
	label: string,
	options: SidebarOption[]
): SidebarGroup {
	return {
		type,
		id,
		label,
		placeholder: "",
		options,
		dynamic: false,
		searchable: false,
		orderable: false,
		default: null
	};
}

function prefixGroup(prefixes: string[]): SidebarGroup {
	const options = prefixes
		.filter((prefix) => prefix !== HOME_LIST_TEXT.allPrefixes)
		.map((prefix) => option(prefix, prefix, null));
	return group("single", HOME_PREFIX_GROUP, HOME_LIST_TEXT.prefixGroup, options);
}

function folderGroup(manualCount: number, folders: HomeFolder[]): SidebarGroup {
	const options = [
		option(NO_FOLDER_KEY, HOME_LIST_TEXT.noFolder, manualCount),
		...folders.map((folder) => option(folder.folderPath, folder.folderName, folder.games.length))
	];
	return group("multi", HOME_FOLDER_GROUP, HOME_LIST_TEXT.folderGroup, options);
}

// ============================
// Main logic
// ============================

/** The sort direction a sort starts with. */
export function defaultOrderOf(sort: string): ListOrder {
	return HOME_SORT_ORDERS[sort] ?? "asc";
}

export function homeSortOptions(): DropdownOption[] {
	return [
		{ value: HOME_SORT_TITLE, label: HOME_LIST_TEXT.sortTitle },
		{ value: HOME_SORT_LAST_PLAYED, label: HOME_LIST_TEXT.sortLastPlayed }
	];
}

/** Lists every game once: the games with no folder, then the games of each watched folder. */
export function homeEntries(
	manualGames: GameInfo[],
	folders: HomeFolder[],
	lastPlayedOf: (game: GameInfo) => number
): HomeEntry[] {
	const manual = manualGames.map((game) => entryOf(game, NO_FOLDER_KEY, lastPlayedOf));
	const scanned = folders.flatMap((folder) =>
		folder.games.map((game) => entryOf(game, folder.folderPath, lastPlayedOf))
	);
	return [...manual, ...scanned];
}

function entryOf(
	game: GameInfo,
	folderKey: string,
	lastPlayedOf: (game: GameInfo) => number
): HomeEntry {
	return { game, folderKey, lastPlayedAt: lastPlayedOf(game) };
}

/** The games of one folder, in the order the entries are in. */
export function gamesInFolder(entries: HomeEntry[], folderKey: string): GameInfo[] {
	return entries.filter((entry) => entry.folderKey === folderKey).map((entry) => entry.game);
}

/** The prefix and folder filter groups of the Home page. */
export function homeGroups(
	prefixes: string[],
	folders: HomeFolder[],
	manualCount: number
): SidebarGroup[] {
	return [prefixGroup(prefixes), folderGroup(manualCount, folders)];
}

/** True when a search or a filter narrows the list. */
export function isHomeNarrowed(search: string, values: ListValues): boolean {
	return search.trim() !== "" || activeValueCount(values) > 0;
}

export const HOME_LIST_SPEC: ListSpec<HomeEntry> = {
	searchFields: (entry) => [entry.game.name],
	sorts: [
		{ value: HOME_SORT_TITLE, compare: (a, b) => a.game.name.localeCompare(b.game.name) },
		{ value: HOME_SORT_LAST_PLAYED, compare: (a, b) => a.lastPlayedAt - b.lastPlayedAt }
	],
	groups: {
		[HOME_PREFIX_GROUP]: (entry, selected) =>
			typeof selected === "string" && matchesPrefix(entry.game, selected),
		[HOME_FOLDER_GROUP]: (entry, selected) =>
			Array.isArray(selected) && selected.includes(entry.folderKey)
	}
};

