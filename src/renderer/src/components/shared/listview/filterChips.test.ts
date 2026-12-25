import { describe, expect, it } from "vitest";
import type { SidebarGroup } from "@lib/features/types";
import { clearedChipValue, filterChipsOf } from "./filterChips";

function group(
	partial: Partial<SidebarGroup> & Pick<SidebarGroup, "type" | "id" | "label">
): SidebarGroup {
	return {
		placeholder: "",
		dynamic: false,
		searchable: false,
		orderable: false,
		default: null,
		options: [],
		engines: [],
		tags: [],
		...partial
	} as SidebarGroup;
}

const option = (value: string, label: string) => ({ value, label, icon: null, count: null });

const GROUPS: SidebarGroup[] = [
	group({ type: "sort", id: "sort", label: "Sort", options: [option("added", "Recently added")] }),
	group({
		type: "toggles",
		id: "status",
		label: "Status",
		options: [option("installed", "Installed"), option("favorite", "Favorites")]
	}),
	group({ type: "single", id: "engine", label: "Engine", options: [option("unity", "Unity")] }),
	group({
		type: "multi",
		id: "tags",
		label: "Tags",
		options: [option("rpg", "RPG"), option("arcade", "Arcade")]
	})
];

describe("filterChipsOf", () => {
	it("makes one chip per picked value, in group order, and skips the sort group", () => {
		const values = { installed: true, favorite: false, engine: "unity", tags: ["arcade", "rpg"] };
		expect(filterChipsOf(GROUPS, values)).toEqual([
			{ key: "installed", value: "installed", groupLabel: "Status", label: "Installed" },
			{ key: "engine", value: "unity", groupLabel: "Engine", label: "Unity" },
			{ key: "tags", value: "arcade", groupLabel: "Tags", label: "Arcade" },
			{ key: "tags", value: "rpg", groupLabel: "Tags", label: "RPG" }
		]);
	});

	it("shows a value with no matching option by its own text", () => {
		expect(filterChipsOf(GROUPS, { tags: ["old"] })[0]).toMatchObject({ label: "old" });
	});

	it("makes no chips when nothing is picked", () => {
		expect(filterChipsOf(GROUPS, { installed: false, tags: [] })).toEqual([]);
	});
});

describe("clearedChipValue", () => {
	it("drops only the chip's value from a multi group", () => {
		const chip = { key: "tags", value: "rpg", groupLabel: "Tags", label: "RPG" };
		expect(clearedChipValue({ tags: ["rpg", "arcade"] }, chip)).toEqual(["arcade"]);
	});

	it("turns a toggle off", () => {
		const chip = { key: "installed", value: "installed", groupLabel: "Status", label: "Installed" };
		expect(clearedChipValue({ installed: true }, chip)).toBe(false);
	});

	it("empties a single choice", () => {
		const chip = { key: "engine", value: "unity", groupLabel: "Engine", label: "Unity" };
		expect(clearedChipValue({ engine: "unity" }, chip)).toBe("");
	});
});
