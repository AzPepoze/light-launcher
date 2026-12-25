import { describe, expect, it } from "vitest";
import { applyListView } from "../components/shared/listview/listQuery";
import {
	UTILITIES_LIST_DEFAULTS,
	plainText,
	utilitiesListSpec,
	type UtilityListItem
} from "./utilsListSpec";

const ITEMS: UtilityListItem[] = [
	{
		name: "LSFG-VK",
		description: ["<strong>lsfg-vk</strong> is a Vulkan layer.", "Frame generation."]
	},
	{ name: "Able Tool", description: ["Converts saves."] },
	{ name: "Zeta Helper", description: ["Tunes <em>fan</em> curves."] }
];

function viewOf(search: string) {
	return {
		search,
		sort: UTILITIES_LIST_DEFAULTS.sort,
		order: UTILITIES_LIST_DEFAULTS.order,
		values: {}
	};
}

describe("plainText", () => {
	it("drops the tags and keeps the words", () => {
		expect(plainText("<strong>lsfg-vk</strong> is a layer.")).toBe("lsfg-vk is a layer.");
	});
});

describe("utilities search", () => {
	it("matches the description words", () => {
		const result = applyListView(ITEMS, utilitiesListSpec, viewOf("frame generation"));
		expect(result.map((item) => item.name)).toEqual(["LSFG-VK"]);
	});

	it("does not match the markup in a description", () => {
		expect(applyListView(ITEMS, utilitiesListSpec, viewOf("strong"))).toHaveLength(0);
	});
});

describe("utilities sort", () => {
	it("sorts by name ascending by default", () => {
		const result = applyListView(ITEMS, utilitiesListSpec, viewOf(""));
		expect(result.map((item) => item.name)).toEqual(["Able Tool", "LSFG-VK", "Zeta Helper"]);
	});
});
