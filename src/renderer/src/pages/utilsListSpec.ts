import { UTILITIES_LIST_TEXT } from "@lib/constants";
import { naturalCompare } from "@lib/naturalCompare";
import type { ListSpec } from "../components/shared/listview/listQuery";
import type { ListViewSnapshot } from "../components/shared/listview/listViewMemory";

export const UTILITY_SORT = "name";
const HTML_TAG_PATTERN = /<[^>]*>/g;

/** The part of a utility the list needs. The page's utility objects also carry their install actions. */
export interface UtilityListItem {
	name: string;
	description: string[];
}

export const UTILITIES_LIST_DEFAULTS: ListViewSnapshot = {
	sort: UTILITY_SORT,
	order: "asc",
	values: {},
	panelOpen: false
};

export const UTILITY_SORT_OPTIONS = [{ value: UTILITY_SORT, label: UTILITIES_LIST_TEXT.sortName }];

/** Drops the markup of a description, so the search matches its words and not its tags. */
export function plainText(html: string): string {
	return html.replace(HTML_TAG_PATTERN, "");
}

export const utilitiesListSpec: ListSpec<UtilityListItem> = {
	searchFields: (item) => [item.name, ...item.description.map(plainText)],
	sorts: [{ value: UTILITY_SORT, compare: (a, b) => naturalCompare(a.name, b.name) }],
	groups: {}
};
