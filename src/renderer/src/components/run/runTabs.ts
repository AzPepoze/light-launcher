import type { PlatformFeatures } from "@shared";
import type { TabItem } from "@components/shared/tabs";

export const RUN_TAB = {
	runtime: "runtime",
	compatibility: "compatibility",
	performance: "performance",
	env: "env"
} as const;

/** The Run settings tabs this platform shows, in order. Env & args is always there. */
export function runTabs(features: PlatformFeatures, linux: boolean): TabItem[] {
	const tabs: TabItem[] = [];
	if (features.prefix || features.proton) {
		tabs.push({ id: RUN_TAB.runtime, label: "Runtime", icon: "memory" });
	}
	if (features.proton) {
		tabs.push({ id: RUN_TAB.compatibility, label: "Compatibility", icon: "extension" });
	}
	if (features.mangoHud || features.gameMode || features.lsfg || features.gamescope || linux) {
		tabs.push({ id: RUN_TAB.performance, label: "Performance", icon: "speed" });
	}
	tabs.push({ id: RUN_TAB.env, label: "Env & args", icon: "terminal" });
	return tabs;
}

/** The requested tab when this page shows it, otherwise the first tab. Empty when there are none. */
export function resolveRunTab(tabs: TabItem[], requested: string): string {
	return tabs.some((tab) => tab.id === requested) ? requested : (tabs[0]?.id ?? "");
}
