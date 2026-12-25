import { describe, expect, it } from "vitest";
import { applyListView, type ListQueryState } from "../../components/shared/listview/listQuery";
import type { PluginInfo, PluginRegistryEntry, PluginUpdateStatus } from "../../lib/features/types";
import {
	communityListSpec,
	pluginGroups,
	pluginsListSpec,
	type PluginListItem
} from "./pluginsListSpec";

function plugin(overrides: Partial<PluginInfo>): PluginInfo {
	return { id: "p", name: "Plugin", description: "", enabled: true, ...overrides } as PluginInfo;
}

function update(id: string, available: boolean): PluginUpdateStatus {
	return { id, installedVersion: "1.0.0", available } as PluginUpdateStatus;
}

const ITEMS: PluginListItem[] = [
	{ plugin: plugin({ id: "a", name: "Zeta", enabled: true }), update: null },
	{
		plugin: plugin({ id: "b", name: "alpha", enabled: false, description: "Music tools" }),
		update: null
	},
	{ plugin: plugin({ id: "c", name: "Mid", enabled: true }), update: update("c", true) }
];

const NONE: ListQueryState = { search: "", sort: "name", order: "asc", values: {} };

function ids(state: Partial<ListQueryState>): string[] {
	return applyListView(ITEMS, pluginsListSpec, { ...NONE, ...state }).map((item) => item.plugin.id);
}

describe("plugins name sort", () => {
	it("sorts by name ascending without case", () => {
		expect(ids({})).toEqual(["b", "c", "a"]);
	});

	it("reverses for descending", () => {
		expect(ids({ order: "desc" })).toEqual(["a", "c", "b"]);
	});
});

describe("plugins search", () => {
	it("matches the name", () => {
		expect(ids({ search: "zet" })).toEqual(["a"]);
	});

	it("matches the description", () => {
		expect(ids({ search: "music" })).toEqual(["b"]);
	});
});

describe("plugins status group", () => {
	it("keeps the enabled plugins", () => {
		expect(ids({ values: { status: ["enabled"] } })).toEqual(["c", "a"]);
	});

	it("keeps the disabled plugins", () => {
		expect(ids({ values: { status: ["disabled"] } })).toEqual(["b"]);
	});

	it("keeps the plugins with an update", () => {
		expect(ids({ values: { status: ["update"] } })).toEqual(["c"]);
	});

	it("keeps a plugin that matches any picked status", () => {
		expect(ids({ values: { status: ["disabled", "update"] } })).toEqual(["b", "c"]);
	});

	it("does not count an update that is not available", () => {
		const items: PluginListItem[] = [{ plugin: plugin({ id: "d" }), update: update("d", false) }];
		const found = applyListView(items, pluginsListSpec, {
			...NONE,
			values: { status: ["update"] }
		});
		expect(found).toEqual([]);
	});
});

describe("plugins groups", () => {
	it("offers the three status choices", () => {
		const status = pluginGroups().find((group) => group.id === "status");
		expect(status?.options.map((option) => option.value)).toEqual([
			"enabled",
			"disabled",
			"update"
		]);
	});
});

describe("community list spec", () => {
	const ENTRIES = [
		{ id: "x", name: "Beta", description: "Adds a clock" },
		{ id: "y", name: "Alpha", description: "Weather" }
	] as PluginRegistryEntry[];

	it("sorts by name and searches the description", () => {
		const sorted = applyListView(ENTRIES, communityListSpec, NONE).map((entry) => entry.id);
		expect(sorted).toEqual(["y", "x"]);
		const found = applyListView(ENTRIES, communityListSpec, { ...NONE, search: "clock" });
		expect(found.map((entry) => entry.id)).toEqual(["x"]);
	});
});
