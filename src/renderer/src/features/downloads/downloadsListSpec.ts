import type { DropdownOption } from "../../components/shared/Dropdown.svelte";
import {
	applyListView,
	type ListQueryState,
	type ListSpec
} from "../../components/shared/listview/listQuery";
import type { ListFilterValue, ListOrder } from "../../components/shared/listview/listTypes";
import type { ListViewSnapshot } from "../../components/shared/listview/listViewMemory";
import { DOWNLOADS_LIST_TEXT } from "@lib/constants";
import type { SidebarGroup, SidebarOption } from "@lib/features/types";
import type { RowGroup, TransferRow } from "./downloadGroups";

export const STATE_GROUP = "state";
export const SORT_ADDED = "added";
export const SORT_NAME = "name";
export const SORT_SIZE = "size";

const STATE_OPTIONS: SidebarOption[] = [
	optionOf("active", DOWNLOADS_LIST_TEXT.stateActive),
	optionOf("queued", DOWNLOADS_LIST_TEXT.stateQueued),
	optionOf("finished", DOWNLOADS_LIST_TEXT.stateFinished),
	optionOf("failed", DOWNLOADS_LIST_TEXT.stateFailed)
];

/** The State group. A row shows when its state is one of the picked values. */
export const DOWNLOADS_STATE_GROUP: SidebarGroup = {
	type: "multi",
	id: STATE_GROUP,
	label: DOWNLOADS_LIST_TEXT.stateGroup,
	placeholder: "",
	options: STATE_OPTIONS,
	dynamic: false,
	searchable: false,
	orderable: false,
	default: null
};

export const DOWNLOADS_GROUPS: SidebarGroup[] = [DOWNLOADS_STATE_GROUP];

export const DOWNLOADS_VIEW_DEFAULTS: ListViewSnapshot = {
	sort: SORT_ADDED,
	order: "desc",
	values: {},
	panelOpen: false
};

export const DOWNLOADS_SORTS: DropdownOption[] = [
	{ value: SORT_ADDED, label: DOWNLOADS_LIST_TEXT.sortAdded },
	{ value: SORT_NAME, label: DOWNLOADS_LIST_TEXT.sortName },
	{ value: SORT_SIZE, label: DOWNLOADS_LIST_TEXT.sortSize }
];

/** The direction a sort starts in when it is picked: newest and biggest first, A to Z for Name. */
export const DOWNLOADS_SORT_ORDER: Record<string, ListOrder> = {
	[SORT_ADDED]: "desc",
	[SORT_NAME]: "asc",
	[SORT_SIZE]: "desc"
};

export const DOWNLOADS_LIST_SPEC: ListSpec<TransferRow> = {
	searchFields: (row) => [row.gameTitle ?? "", row.item.filename],
	sorts: [
		{ value: SORT_ADDED, compare: (a, b) => timeOf(a) - timeOf(b) },
		{ value: SORT_NAME, compare: (a, b) => nameOf(a).localeCompare(nameOf(b)) },
		{ value: SORT_SIZE, compare: (a, b) => a.item.size - b.item.size }
	],
	groups: {
		[STATE_GROUP]: (row, selected) => pickedStrings(selected).includes(row.group)
	}
};

function optionOf(value: string, label: string): SidebarOption {
	return { value, label, icon: null, count: null };
}

function timeOf(row: TransferRow): number {
	return Date.parse(row.item.createdAt) || 0;
}

/** The game title when the install has one, otherwise the file name, as the row shows it. */
function nameOf(row: TransferRow): string {
	return row.gameTitle ?? row.item.filename;
}

function pickedStrings(value: ListFilterValue | undefined): RowGroup[] {
	if (Array.isArray(value)) return value as RowGroup[];
	if (typeof value === "string" && value !== "") return [value as RowGroup];
	return [];
}

/** The rows that match the search and the picked states, in the chosen order. */
export function downloadRowsOf(rows: TransferRow[], state: ListQueryState): TransferRow[] {
	return applyListView(rows, DOWNLOADS_LIST_SPEC, state);
}
