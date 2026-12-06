import type { PlatformFeatures } from "@shared";
import { describe, expect, it } from "vitest";
import { RUN_TAB, resolveRunTab, runTabs } from "./runTabs";

const ALL: PlatformFeatures = {
	proton: true,
	prefix: true,
	lsfg: true,
	gamescope: true,
	mangoHud: true,
	gameMode: true,
	liveTerminalLogs: true
};

const NONE: PlatformFeatures = {
	...ALL,
	proton: false,
	prefix: false,
	lsfg: false,
	gamescope: false,
	mangoHud: false,
	gameMode: false
};

const ids = (features: PlatformFeatures, linux = false) => runTabs(features, linux).map((tab) => tab.id);

describe("runTabs", () => {
	it("shows every tab when all features are on", () => {
		expect(ids(ALL)).toEqual([RUN_TAB.runtime, RUN_TAB.compatibility, RUN_TAB.performance, RUN_TAB.env]);
	});

	it("shows only Env & args when no feature is on and the platform is not Linux", () => {
		expect(ids(NONE)).toEqual([RUN_TAB.env]);
	});

	it("shows Performance on Linux even when its tools are off", () => {
		expect(ids(NONE, true)).toEqual([RUN_TAB.performance, RUN_TAB.env]);
	});

	it("shows Runtime when only the prefix feature is on", () => {
		expect(ids({ ...NONE, prefix: true })).toEqual([RUN_TAB.runtime, RUN_TAB.env]);
	});

	it("shows Compatibility only with Proton", () => {
		expect(ids({ ...NONE, proton: true })).toEqual([RUN_TAB.runtime, RUN_TAB.compatibility, RUN_TAB.env]);
	});
});

describe("resolveRunTab", () => {
	it("keeps the requested tab when this page shows it", () => {
		expect(resolveRunTab(runTabs(ALL, false), RUN_TAB.performance)).toBe(RUN_TAB.performance);
	});

	it("falls back to the first tab when the requested one is hidden", () => {
		expect(resolveRunTab(runTabs(NONE, false), RUN_TAB.compatibility)).toBe(RUN_TAB.env);
	});

	it("returns an empty id when there are no tabs", () => {
		expect(resolveRunTab([], RUN_TAB.env)).toBe("");
	});
});
