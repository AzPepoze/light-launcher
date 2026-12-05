import type { TabItem } from "@components/shared/tabs";

// ============================
// Types
// ============================

export type AddTab = "file" | "folder" | "link";

// ============================
// Config
// ============================

export const ADD_TABS: TabItem[] = [
	{ id: "file", label: "File", icon: "description" },
	{ id: "folder", label: "Folder", icon: "folder_open" },
	{ id: "link", label: "Search or link", icon: "travel_explore" }
];

export const DEFAULT_ADD_TAB: AddTab = "link";

// ============================
// Helpers
// ============================

export function isAddTab(value: string): value is AddTab {
	return ADD_TABS.some((tab) => tab.id === value);
}
