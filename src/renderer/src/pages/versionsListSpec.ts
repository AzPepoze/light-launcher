import type { ProtonTool } from "@shared";
import type { SidebarGroup, SidebarOption } from "@lib/features/types";
import { VERSIONS_LIST_TEXT } from "@lib/constants";
import { naturalCompare } from "@lib/naturalCompare";
import type { ListSpec } from "../components/shared/listview/listQuery";
import type { ListFilterValue } from "../components/shared/listview/listTypes";
import type { ListViewSnapshot } from "../components/shared/listview/listViewMemory";

export const VERSION_SORT = "version";
export const FAMILY_GROUP = "family";

/** The name before the first version number, such as "GE-Proton" in "GE-Proton9-20". */
const FAMILY_PREFIX_PATTERN = /^(.*?)[\s_-]*v?\d/;

export const VERSIONS_LIST_DEFAULTS: ListViewSnapshot = {
	sort: VERSION_SORT,
	order: "desc",
	values: {},
	panelOpen: false
};

export const VERSION_SORT_OPTIONS = [
	{ value: VERSION_SORT, label: VERSIONS_LIST_TEXT.sortVersion }
];

/** The name before the version number. A name with no number is its own family. */
export function familyOf(name: string): string {
	const trimmed = name.trim();
	const match = FAMILY_PREFIX_PATTERN.exec(trimmed);
	const prefix = match ? match[1].trim() : "";
	return prefix === "" ? trimmed : prefix;
}

function countByFamily(tools: ProtonTool[]): Map<string, number> {
	const counts = new Map<string, number>();
	for (const tool of tools) {
		const family = familyOf(tool.Name);
		counts.set(family, (counts.get(family) ?? 0) + 1);
	}
	return counts;
}

/** One option per family found in the tools, in natural order, with how many tools it has. */
export function familyOptions(tools: ProtonTool[]): SidebarOption[] {
	const counts = countByFamily(tools);
	return [...counts.keys()].sort(naturalCompare).map((family) => ({
		value: family,
		label: family,
		icon: null,
		count: counts.get(family) ?? 0
	}));
}

function staticGroup(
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

/** The sidebar groups of the Versions page: one Family group made from the names. */
export function versionGroups(tools: ProtonTool[]): SidebarGroup[] {
	return [staticGroup("multi", FAMILY_GROUP, VERSIONS_LIST_TEXT.familyGroup, familyOptions(tools))];
}

function matchesFamily(tool: ProtonTool, selected: ListFilterValue): boolean {
	return Array.isArray(selected) && selected.includes(familyOf(tool.Name));
}

export const versionListSpec: ListSpec<ProtonTool> = {
	searchFields: (tool) => [tool.Name],
	sorts: [{ value: VERSION_SORT, compare: (a, b) => naturalCompare(a.Name, b.Name) }],
	groups: {
		[FAMILY_GROUP]: matchesFamily
	}
};
