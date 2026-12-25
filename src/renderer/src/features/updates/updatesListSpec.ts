import type { DropdownOption } from "../../components/shared/Dropdown.svelte";
import {
	applyListView,
	type ListQueryState,
	type ListSpec
} from "../../components/shared/listview/listQuery";
import type {
	ListFilterValue,
	ListOrder,
	ListValues
} from "../../components/shared/listview/listTypes";
import type { ListViewSnapshot } from "../../components/shared/listview/listViewMemory";
import { UPDATES_LIST_TEXT } from "@lib/constants";
import type { SidebarGroup, SidebarOption } from "@lib/features/types";
import { checkedTime, collapseUpToDate, type UpdateHistoryItem } from "./updatesView";

export const STATUS_GROUP = "status";
export const SORT_DATE = "date";
export const SORT_GAME = "game";
export const STATUS_ALL = "all";
export const STATUS_ATTENTION = "attention";
export const STATUS_UPDATE = "update";
export const STATUS_ERROR = "error";
export const STATUS_CURRENT = "current";

const ATTENTION_RESULTS = [STATUS_UPDATE, STATUS_ERROR];

const STATUS_OPTIONS: SidebarOption[] = [
	optionOf(STATUS_ATTENTION, UPDATES_LIST_TEXT.statusAttention),
	optionOf(STATUS_ALL, UPDATES_LIST_TEXT.statusAll),
	optionOf(STATUS_UPDATE, UPDATES_LIST_TEXT.statusUpdate),
	optionOf(STATUS_ERROR, UPDATES_LIST_TEXT.statusError),
	optionOf(STATUS_CURRENT, UPDATES_LIST_TEXT.statusCurrent)
];

/** The Status group. Several values can be picked; a check shows when any picked value matches it. */
export const UPDATES_STATUS_GROUP: SidebarGroup = {
	type: "multi",
	id: STATUS_GROUP,
	label: UPDATES_LIST_TEXT.statusGroup,
	placeholder: "",
	options: STATUS_OPTIONS,
	dynamic: false,
	searchable: false,
	orderable: false,
	default: null
};

export const UPDATES_GROUPS: SidebarGroup[] = [UPDATES_STATUS_GROUP];

/** Updates and failures by default, as the page always opened on. */
export const UPDATES_DEFAULT_VALUES: ListValues = { [STATUS_GROUP]: [STATUS_ATTENTION] };

export const UPDATES_VIEW_DEFAULTS: ListViewSnapshot = {
	sort: SORT_DATE,
	order: "desc",
	values: UPDATES_DEFAULT_VALUES,
	panelOpen: false
};

export const UPDATES_SORTS: DropdownOption[] = [
	{ value: SORT_DATE, label: UPDATES_LIST_TEXT.sortDate },
	{ value: SORT_GAME, label: UPDATES_LIST_TEXT.sortGame }
];

/** The direction a sort starts in when it is picked: newest first for Date, A to Z for Game. */
export const UPDATES_SORT_ORDER: Record<string, ListOrder> = {
	[SORT_DATE]: "desc",
	[SORT_GAME]: "asc"
};

export const UPDATES_LIST_SPEC: ListSpec<UpdateHistoryItem> = {
	searchFields: (item) => [item.title],
	sorts: [
		{ value: SORT_DATE, compare: (a, b) => checkedTime(a.checkedAt) - checkedTime(b.checkedAt) },
		{ value: SORT_GAME, compare: (a, b) => a.title.localeCompare(b.title) }
	],
	groups: {
		[STATUS_GROUP]: (item, selected) =>
			pickedStrings(selected).some((value) => statusMatches(value, item.result))
	}
};

function optionOf(value: string, label: string): SidebarOption {
	return { value, label, icon: null, count: null };
}

function pickedStrings(value: ListFilterValue | undefined): string[] {
	if (Array.isArray(value)) return value;
	if (typeof value === "string" && value !== "") return [value];
	return [];
}

/** All checks show every result. Attention shows updates and failures, never skipped games. */
export function statusMatches(value: string, result: string): boolean {
	if (value === STATUS_ALL) return true;
	if (value === STATUS_ATTENTION) return ATTENTION_RESULTS.includes(result);
	return result === value;
}

/** The history rows to show. Under All, repeated up-to-date checks collapse to the newest per game. */
export function updatesRows(
	history: UpdateHistoryItem[],
	state: ListQueryState
): UpdateHistoryItem[] {
	const picked = pickedStrings(state.values[STATUS_GROUP]);
	const base = picked.includes(STATUS_ALL) ? collapseUpToDate(history) : history;
	return applyListView(base, UPDATES_LIST_SPEC, state);
}
