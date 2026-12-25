import type { TabItem } from "@components/shared/tabs";
import type { AuthState, PluginGuide, PluginInfo } from "../../lib/features/types";
import { accountTone, allUnconfigured } from "./pluginAccountStatus";

export type PluginTabId = "guide" | "settings" | "account" | "logs";

export function hasGuideContent(guide: PluginGuide | undefined): boolean {
	return Boolean(guide?.intro || guide?.steps?.length || guide?.account?.steps?.length);
}

export function hasAccountSteps(guide: PluginGuide | undefined): boolean {
	return Boolean(guide?.account?.steps?.length);
}

function guideTab(plugin: PluginInfo): TabItem[] {
	return hasGuideContent(plugin.guide) ? [{ id: "guide", label: "Guide" }] : [];
}

function settingsTab(plugin: PluginInfo): TabItem[] {
	return plugin.hasSettings ? [{ id: "settings", label: "Settings" }] : [];
}

function accountTab(plugin: PluginInfo, statuses: Record<string, AuthState>): TabItem[] {
	if (plugin.sources.length === 0) return [];
	return [{ id: "account", label: "Account", dot: accountTone(plugin.sources, statuses) }];
}

export function buildPluginTabs(
	plugin: PluginInfo,
	statuses: Record<string, AuthState>
): TabItem[] {
	return [
		...guideTab(plugin),
		...settingsTab(plugin),
		...accountTab(plugin, statuses),
		{ id: "logs", label: "Logs" }
	];
}

export function defaultTabId(
	plugin: PluginInfo,
	ids: string[],
	statuses: Record<string, AuthState>
): PluginTabId {
	const needsSetup = hasAccountSteps(plugin.guide) && allUnconfigured(plugin.sources, statuses);
	if (needsSetup && ids.includes("account")) return "account";
	if (ids.includes("guide")) return "guide";
	if (ids.includes("settings")) return "settings";
	return "logs";
}
