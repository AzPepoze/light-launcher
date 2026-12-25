import type { ListSpec } from "@components/shared/listview/listQuery";
import type { ListFilterValue } from "@components/shared/listview/listTypes";
import type { ListViewSnapshot } from "@components/shared/listview/listViewMemory";
import { NOTIFICATIONS_LIST_TEXT } from "@lib/constants";
import { staticGroup, type ChoiceOption } from "../../components/shared/listview/listHelpers";
import type { SidebarGroup } from "@lib/features/types";
import type { NotificationEntry, NotificationType } from "@stores/notificationStore";

// ============================
// Config
// ============================

export const NOTIFICATIONS_PAGE_ID = "notifications";

const DATE_SORT = "date";
const READ_GROUP = "read";
const LEVEL_GROUP = "level";
const CATEGORY_GROUP = "category";
const READ_ALL = "all";
const READ_UNREAD = "unread";
const LEVELS: NotificationType[] = ["info", "success", "warning", "error"];

export const NOTIFICATIONS_LIST_DEFAULTS: ListViewSnapshot = {
	sort: DATE_SORT,
	order: "desc",
	values: {},
	panelOpen: false
};

export const NOTIFICATIONS_SORTS = [{ value: DATE_SORT, label: NOTIFICATIONS_LIST_TEXT.sortDate }];

// ============================
// Helpers
// ============================

/** The source of a notice, or the launcher when it names none. */
export function categoryOf(entry: NotificationEntry): string {
	return entry.source ?? NOTIFICATIONS_LIST_TEXT.defaultCategory;
}

function pickedValues(selected: ListFilterValue): string[] {
	return Array.isArray(selected) ? selected : [];
}

function categoryOptions(history: NotificationEntry[]): ChoiceOption[] {
	const names = [...new Set(history.map(categoryOf))].sort((a, b) => a.localeCompare(b));
	return names.map((name) => ({ value: name, label: name }));
}

function levelOptions(): ChoiceOption[] {
	return LEVELS.map((level) => ({ value: level, label: NOTIFICATIONS_LIST_TEXT.levels[level] }));
}

// ============================
// Main logic
// ============================

function matchesRead(entry: NotificationEntry, selected: ListFilterValue): boolean {
	return selected === READ_UNREAD ? !entry.read : true;
}

function matchesLevel(entry: NotificationEntry, selected: ListFilterValue): boolean {
	return pickedValues(selected).includes(entry.type);
}

function matchesCategory(entry: NotificationEntry, selected: ListFilterValue): boolean {
	return pickedValues(selected).includes(categoryOf(entry));
}

export const notificationsListSpec: ListSpec<NotificationEntry> = {
	searchFields: (entry) => [entry.message],
	sorts: [{ value: DATE_SORT, compare: (a, b) => a.time - b.time }],
	groups: {
		[READ_GROUP]: matchesRead,
		[LEVEL_GROUP]: matchesLevel,
		[CATEGORY_GROUP]: matchesCategory
	}
};

/** The filter groups of the Notifications page, with the categories of the current history. */
export function notificationGroups(history: NotificationEntry[]): SidebarGroup[] {
	return [
		staticGroup("single", READ_GROUP, NOTIFICATIONS_LIST_TEXT.readGroup, [
			{ value: READ_ALL, label: NOTIFICATIONS_LIST_TEXT.readAll },
			{ value: READ_UNREAD, label: NOTIFICATIONS_LIST_TEXT.readUnread }
		]),
		staticGroup("multi", LEVEL_GROUP, NOTIFICATIONS_LIST_TEXT.levelGroup, levelOptions()),
		staticGroup(
			"multi",
			CATEGORY_GROUP,
			NOTIFICATIONS_LIST_TEXT.categoryGroup,
			categoryOptions(history)
		)
	];
}
