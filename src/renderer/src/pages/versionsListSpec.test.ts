import { describe, expect, it } from "vitest";
import type { ProtonTool } from "@shared";
import { applyListView } from "../components/shared/listview/listQuery";
import { VERSIONS_LIST_DEFAULTS, familyOf, familyOptions, versionListSpec } from "./versionsListSpec";

function tool(name: string): ProtonTool {
	return { Name: name, Path: "", IsSteam: false, DisplayName: name, HasWayland: false };
}

const TOOLS: ProtonTool[] = [
	tool("GE-Proton9-20"),
	tool("Proton 9.0-4"),
	tool("Proton 10.0-1"),
	tool("Proton 9.0-10"),
	tool("Wine-GE-Proton8-26")
];

function viewOf(overrides: Partial<{ search: string; sort: string; order: "asc" | "desc"; values: Record<string, string | string[] | boolean> }>) {
	return {
		search: "",
		sort: VERSIONS_LIST_DEFAULTS.sort,
		order: VERSIONS_LIST_DEFAULTS.order,
		values: {},
		...overrides
	};
}

function namesOf(items: ProtonTool[]): string[] {
	return items.map((item) => item.Name);
}

describe("familyOf", () => {
	it("takes the name before the version number", () => {
		expect(familyOf("GE-Proton9-20")).toBe("GE-Proton");
		expect(familyOf("Proton 9.0-4")).toBe("Proton");
		expect(familyOf("Proton-CachyOS-9.0")).toBe("Proton-CachyOS");
		expect(familyOf("Wine-GE-Proton8-26")).toBe("Wine-GE-Proton");
	});

	it("uses the whole name when it has no version number", () => {
		expect(familyOf("custom-build")).toBe("custom-build");
	});
});

describe("familyOptions", () => {
	it("counts each family once, in natural order", () => {
		const options = familyOptions(TOOLS);
		expect(options.map((option) => [option.value, option.count])).toEqual([
			["GE-Proton", 1],
			["Proton", 3],
			["Wine-GE-Proton", 1]
		]);
	});
});

describe("version sort", () => {
	it("sorts by version number, newest first by default", () => {
		const result = applyListView(TOOLS, versionListSpec, viewOf({}));
		expect(namesOf(result)).toEqual([
			"Wine-GE-Proton8-26",
			"Proton 10.0-1",
			"Proton 9.0-10",
			"Proton 9.0-4",
			"GE-Proton9-20"
		]);
	});
});

describe("version filters", () => {
	it("keeps the tools of the picked families", () => {
		const result = applyListView(TOOLS, versionListSpec, viewOf({ values: { family: ["Proton"] } }));
		expect(result).toHaveLength(3);
		expect(result.every((item) => familyOf(item.Name) === "Proton")).toBe(true);
	});

	it("matches the installed choice, and nothing for not installed", () => {
		const installed = applyListView(TOOLS, versionListSpec, viewOf({ values: { installed: "installed" } }));
		const notInstalled = applyListView(TOOLS, versionListSpec, viewOf({ values: { installed: "not-installed" } }));
		expect(installed).toHaveLength(TOOLS.length);
		expect(notInstalled).toHaveLength(0);
	});

	it("searches the version name", () => {
		const result = applyListView(TOOLS, versionListSpec, viewOf({ search: "wine" }));
		expect(namesOf(result)).toEqual(["Wine-GE-Proton8-26"]);
	});
});
