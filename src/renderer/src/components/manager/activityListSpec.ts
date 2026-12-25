import type { DropdownOption } from "../shared/Dropdown.svelte";
import type { ListSpec } from "../shared/listview/listQuery";
import type { ListOrder, ListValues } from "../shared/listview/listTypes";
import type { SidebarGroup, SidebarOption } from "@lib/features/types";
import { ACTIVITY_LIST_TEXT } from "@lib/constants";
import type { GameActivity } from "@shared";

// ============================
// Config
// ============================

export const ACTIVITY_ENGINE_GROUP = "engine";
export const ACTIVITY_SORT_LAST_PLAYED = "lastPlayed";
export const ACTIVITY_SORT_PLAYTIME = "playtime";
export const ACTIVITY_SORT_NAME = "name";

const ACTIVITY_SORTS: { value: string; label: string; order: ListOrder }[] = [
	{ value: ACTIVITY_SORT_LAST_PLAYED, label: ACTIVITY_LIST_TEXT.sortLastPlayed, order: "desc" },
	{ value: ACTIVITY_SORT_PLAYTIME, label: ACTIVITY_LIST_TEXT.sortPlaytime, order: "desc" },
	{ value: ACTIVITY_SORT_NAME, label: ACTIVITY_LIST_TEXT.sortName, order: "asc" }
];

export const ACTIVITY_VIEW_DEFAULTS = {
	sort: ACTIVITY_SORT_LAST_PLAYED,
	order: ACTIVITY_SORTS[0].order,
	values: {} as ListValues,
	panelOpen: false
};

// ============================
// Types
// ============================

/** One row of the Activity lists, with the engine of the library game it belongs to. */
export interface ActivityEntry {
	activity: GameActivity;
	engine: string;
}

// ============================
// Helpers
// ============================

function option(value: string, label: string): SidebarOption {
	return { value, label, icon: null, count: null };
}

/** The play time of a game in seconds, counting the session that is running now. */
export function totalSecondsOf(activity: GameActivity, now: number): number {
	const active = activity.activeSince
		? Math.max(0, Math.floor((now - activity.activeSince) / 1000))
		: 0;
	return activity.totalPlaytimeSeconds + active;
}

function engineMatches(entry: ActivityEntry, selected: unknown): boolean {
	return Array.isArray(selected) && selected.includes(entry.engine);
}

// ============================
// Main logic
// ============================

export function activitySortOptions(): DropdownOption[] {
	return ACTIVITY_SORTS.map(({ value, label }) => ({ value, label }));
}

/** The direction a sort starts with. */
export function defaultActivityOrder(sort: string): ListOrder {
	return ACTIVITY_SORTS.find((item) => item.value === sort)?.order ?? "asc";
}

/** The subtitle of a tab, followed by the sort it is in. */
export function withSortText(base: string, sort: string): string {
	const label = activitySortOptions().find((item) => item.value === sort)?.label ?? "";
	return `${base} · ${ACTIVITY_LIST_TEXT.sortedBy} ${label}`;
}

/** The distinct engines of the rows, in name order. Rows with no engine are left out. */
export function engineNamesOf(entries: ActivityEntry[]): string[] {
	const names = new Set(entries.map((entry) => entry.engine).filter((engine) => engine !== ""));
	return [...names].sort((a, b) => a.localeCompare(b));
}

/** The Engine filter group, one option per engine. */
export function activityGroups(engines: string[]): SidebarGroup[] {
	return [
		{
			type: "multi",
			id: ACTIVITY_ENGINE_GROUP,
			label: ACTIVITY_LIST_TEXT.engineGroup,
			placeholder: "",
			options: engines.map((engine) => option(engine, engine)),
			dynamic: false,
			searchable: false,
			orderable: false,
			default: null
		}
	];
}

export function activitySpec(now: number): ListSpec<ActivityEntry> {
	return {
		searchFields: (entry) => [entry.activity.gameName],
		sorts: [
			{
				value: ACTIVITY_SORT_LAST_PLAYED,
				compare: (a, b) => a.activity.lastPlayedAt - b.activity.lastPlayedAt
			},
			{
				value: ACTIVITY_SORT_PLAYTIME,
				compare: (a, b) => totalSecondsOf(a.activity, now) - totalSecondsOf(b.activity, now)
			},
			{
				value: ACTIVITY_SORT_NAME,
				compare: (a, b) => a.activity.gameName.localeCompare(b.activity.gameName)
			}
		],
		groups: {
			[ACTIVITY_ENGINE_GROUP]: engineMatches
		}
	};
}
