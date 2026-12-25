import { describe, expect, it } from "vitest";
import {
	filtersOf,
	staticGroup,
	withoutValues,
	withOrder,
	withSort,
	withValue
} from "./listHelpers";

const VIEW = { search: "boot", sort: "date", order: "desc" as const, values: { read: "unread" } };

describe("list view helpers", () => {
	it("copies only the four list fields", () => {
		const copy = filtersOf(VIEW);
		expect(copy).toEqual(VIEW);
		expect(copy.values).not.toBe(VIEW.values);
	});

	it("sets one value and keeps the others", () => {
		expect(withValue(VIEW, "level", ["error"]).values).toEqual({
			read: "unread",
			level: ["error"]
		});
	});

	it("clears every value and keeps the search and sort", () => {
		expect(withoutValues(VIEW)).toEqual({
			search: "boot",
			sort: "date",
			order: "desc",
			values: {}
		});
	});

	it("changes the sort and the direction alone", () => {
		expect(withSort(VIEW, "name")).toEqual({ ...VIEW, sort: "name" });
		expect(withOrder(VIEW, "asc")).toEqual({ ...VIEW, order: "asc" });
	});

	it("builds a static group with plain options", () => {
		const group = staticGroup("multi", "level", "Level", [{ value: "info", label: "Info" }]);
		expect(group.options).toEqual([{ value: "info", label: "Info", icon: null, count: null }]);
		expect(group.dynamic).toBe(false);
	});
});
