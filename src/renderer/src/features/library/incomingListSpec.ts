import type { DropdownOption } from "../../components/shared/Dropdown.svelte";
import {
	applyListView,
	type ListQueryState,
	type ListSpec
} from "../../components/shared/listview/listQuery";
import type { ListFilterValue, ListOrder } from "../../components/shared/listview/listTypes";
import type { ListViewSnapshot } from "../../components/shared/listview/listViewMemory";
import { INCOMING_LIST_TEXT } from "@lib/constants";
import type { IncomingItem, SidebarGroup, SidebarOption } from "@lib/features/types";

export const STATE_GROUP = "state";
export const MATCH_GROUP = "match";
export const SORT_DATE = "date";
export const SORT_NAME = "name";

/** The State group: a file is ready once it has stopped growing. */
export const INCOMING_STATE_GROUP: SidebarGroup = groupOf(
	STATE_GROUP,
	INCOMING_LIST_TEXT.stateGroup,
	[
		optionOf("ready", INCOMING_LIST_TEXT.stateReady),
		optionOf("copying", INCOMING_LIST_TEXT.stateCopying)
	]
);

/** The Match group: whether the watcher found a game the file may belong to. */
export const INCOMING_MATCH_GROUP: SidebarGroup = groupOf(
	MATCH_GROUP,
	INCOMING_LIST_TEXT.matchGroup,
	[
		optionOf("matched", INCOMING_LIST_TEXT.matchMatched),
		optionOf("none", INCOMING_LIST_TEXT.matchNone)
	]
);

export const INCOMING_GROUPS: SidebarGroup[] = [INCOMING_STATE_GROUP, INCOMING_MATCH_GROUP];

export const INCOMING_VIEW_DEFAULTS: ListViewSnapshot = {
	sort: SORT_DATE,
	order: "desc",
	values: {},
	panelOpen: false
};

export const INCOMING_SORTS: DropdownOption[] = [
	{ value: SORT_DATE, label: INCOMING_LIST_TEXT.sortDate },
	{ value: SORT_NAME, label: INCOMING_LIST_TEXT.sortName }
];

/** The direction a sort starts in when it is picked: newest first for Date, A to Z for Name. */
export const INCOMING_SORT_ORDER: Record<string, ListOrder> = {
	[SORT_DATE]: "desc",
	[SORT_NAME]: "asc"
};

export const INCOMING_LIST_SPEC: ListSpec<IncomingItem> = {
	searchFields: (item) => [item.name],
	sorts: [
		{ value: SORT_DATE, compare: (a, b) => timeOf(a) - timeOf(b) },
		{ value: SORT_NAME, compare: (a, b) => a.name.localeCompare(b.name) }
	],
	groups: {
		[STATE_GROUP]: (item, selected) =>
			pickedStrings(selected).some((value) => stateMatches(value, item)),
		[MATCH_GROUP]: (item, selected) =>
			pickedStrings(selected).some((value) => matchMatches(value, item))
	}
};

function groupOf(id: string, label: string, options: SidebarOption[]): SidebarGroup {
	return {
		type: "multi",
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

function optionOf(value: string, label: string): SidebarOption {
	return { value, label, icon: null, count: null };
}

function timeOf(item: IncomingItem): number {
	return Date.parse(item.mtime) || 0;
}

function pickedStrings(value: ListFilterValue | undefined): string[] {
	if (Array.isArray(value)) return value;
	if (typeof value === "string" && value !== "") return [value];
	return [];
}

function stateMatches(value: string, item: IncomingItem): boolean {
	return value === "ready" ? item.ready : !item.ready;
}

function matchMatches(value: string, item: IncomingItem): boolean {
	const matched = item.suggestions.length > 0;
	return value === "matched" ? matched : !matched;
}

/** The files that match the search and the picked groups, in the chosen order. */
export function incomingRowsOf(items: IncomingItem[], state: ListQueryState): IncomingItem[] {
	return applyListView(items, INCOMING_LIST_SPEC, state);
}
