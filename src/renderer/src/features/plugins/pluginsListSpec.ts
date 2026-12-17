import type { ListSpec } from "@components/shared/listview/listQuery";
import type { ListFilterValue } from "@components/shared/listview/listTypes";
import type { ListViewSnapshot } from "@components/shared/listview/listViewMemory";
import { PLUGINS_LIST_TEXT } from "@lib/constants";
import { staticGroup } from "../../components/shared/listview/listHelpers";
import type {
	PluginInfo,
	PluginRegistryEntry,
	PluginUpdateStatus,
	SidebarGroup
} from "@lib/features/types";

// ============================
// Config
// ============================

export const PLUGINS_PAGE_ID = "plugins";
export const PLUGINS_COMMUNITY_PAGE_ID = "plugins-community";

const NAME_SORT = "name";
const STATUS_GROUP = "status";
const STATUS_ENABLED = "enabled";
const STATUS_DISABLED = "disabled";
const STATUS_UPDATE = "update";

export const PLUGINS_LIST_DEFAULTS: ListViewSnapshot = {
	sort: NAME_SORT,
	order: "asc",
	values: {},
	panelOpen: false
};

export const PLUGINS_SORTS = [{ value: NAME_SORT, label: PLUGINS_LIST_TEXT.sortName }];

// ============================
// Types
// ============================

/** One installed plugin with the update check result that belongs to it. */
export interface PluginListItem {
	plugin: PluginInfo;
	update: PluginUpdateStatus | null;
}

// ============================
// Helpers
// ============================

function pickedValues(selected: ListFilterValue): string[] {
	return Array.isArray(selected) ? selected : [];
}

function hasUpdate(item: PluginListItem): boolean {
	return item.update?.available === true;
}

// ============================
// Main logic
// ============================

function matchesStatus(item: PluginListItem, selected: ListFilterValue): boolean {
	return pickedValues(selected).some((value) => {
		if (value === STATUS_ENABLED) return item.plugin.enabled;
		if (value === STATUS_DISABLED) return !item.plugin.enabled;
		if (value === STATUS_UPDATE) return hasUpdate(item);
		return false;
	});
}

export const pluginsListSpec: ListSpec<PluginListItem> = {
	searchFields: (item) => [item.plugin.name, item.plugin.description],
	sorts: [{ value: NAME_SORT, compare: (a, b) => a.plugin.name.localeCompare(b.plugin.name) }],
	groups: { [STATUS_GROUP]: matchesStatus }
};

/** The Status filter of the installed plugins. Its options never change. */
export function pluginGroups(): SidebarGroup[] {
	return [
		staticGroup("multi", STATUS_GROUP, PLUGINS_LIST_TEXT.statusGroup, [
			{ value: STATUS_ENABLED, label: PLUGINS_LIST_TEXT.statusEnabled },
			{ value: STATUS_DISABLED, label: PLUGINS_LIST_TEXT.statusDisabled },
			{ value: STATUS_UPDATE, label: PLUGINS_LIST_TEXT.statusUpdate }
		])
	];
}

/** The community list has no status to filter, since its entries are not installed. */
export const communityListSpec: ListSpec<PluginRegistryEntry> = {
	searchFields: (entry) => [entry.name, entry.description],
	sorts: [{ value: NAME_SORT, compare: (a, b) => a.name.localeCompare(b.name) }],
	groups: {}
};
