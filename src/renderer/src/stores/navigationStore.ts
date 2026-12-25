import { writable } from "svelte/store";
import type { LaunchOptions } from "@shared";
import { runState } from "@stores/runState";
import type { PluginTabId } from "../features/plugins/pluginTabs";

interface NavigationCommand {
	page: string;
	gamePath?: string;
	section?: string;
}

export const navigationCommand = writable<NavigationCommand | null>(null);

/** The Settings section to scroll to once the Settings page is shown. */
export const pendingSettingsSection = writable<string | null>(null);

/** The plugin source and tab to open on the Plugins page. */
export const pendingPluginTab = writable<{ source: string; tab: PluginTabId } | null>(null);

export function navigateTo(page: string) {
	navigationCommand.set({
		page
	});
}

export function navigateToSettingsSection(section: string) {
	pendingSettingsSection.set(section);
	navigationCommand.set({
		page: "settings",
		section
	});
}

export function navigateToPluginTab(source: string, tab: PluginTabId) {
	pendingPluginTab.set({ source, tab });
	navigateTo("plugins");
}

/** Opens the Run page with these launch options loaded. */
export function openRunPage(options: LaunchOptions) {
	runState.update((state) => ({
		...state,
		options
	}));
	navigationCommand.set({ page: "run" });
}
