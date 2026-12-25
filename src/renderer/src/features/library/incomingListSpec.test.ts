import { describe, expect, it } from "vitest";
import type { IncomingItem, IncomingSuggestion } from "@lib/features/types";
import {
	INCOMING_LIST_SPEC,
	MATCH_GROUP,
	SORT_NAME,
	STATE_GROUP,
	incomingRowsOf
} from "./incomingListSpec";

function sampleItem(overrides: Partial<IncomingItem>): IncomingItem {
	return {
		name: "file.zip",
		size: 10,
		mtime: "2026-01-01T00:00:00Z",
		ready: true,
		ignored: false,
		auto: false,
		suggestions: [],
		...overrides
	};
}

const SUGGESTION: IncomingSuggestion = {
	gameId: 1,
	title: "Game",
	cover: null,
	version: null,
	installed: false,
	confidence: 0.9
};

const ITEMS: IncomingItem[] = [
	sampleItem({
		name: "b.zip",
		mtime: "2026-01-01T00:00:00Z",
		ready: true,
		suggestions: [SUGGESTION]
	}),
	sampleItem({ name: "a.zip", mtime: "2026-01-03T00:00:00Z", ready: false, suggestions: [] }),
	sampleItem({ name: "c.zip", mtime: "2026-01-02T00:00:00Z", ready: true, suggestions: [] })
];

function stateWith(
	values: Record<string, string[]>,
	sort = "date",
	order: "asc" | "desc" = "desc"
) {
	return { search: "", sort, order, values };
}

function namesOf(items: IncomingItem[]): string[] {
	return items.map((item) => item.name);
}

describe("incomingRowsOf", () => {
	it("sorts by date, newest first by default", () => {
		expect(namesOf(incomingRowsOf(ITEMS, stateWith({})))).toEqual(["a.zip", "c.zip", "b.zip"]);
	});

	it("sorts by name in the order given", () => {
		expect(namesOf(incomingRowsOf(ITEMS, stateWith({}, SORT_NAME, "asc")))).toEqual([
			"a.zip",
			"b.zip",
			"c.zip"
		]);
	});

	it("keeps the files that are ready or still copying", () => {
		expect(namesOf(incomingRowsOf(ITEMS, stateWith({ [STATE_GROUP]: ["copying"] })))).toEqual([
			"a.zip"
		]);
		expect(namesOf(incomingRowsOf(ITEMS, stateWith({ [STATE_GROUP]: ["ready"] })))).toEqual([
			"c.zip",
			"b.zip"
		]);
	});

	it("keeps the files that have a match or none", () => {
		expect(namesOf(incomingRowsOf(ITEMS, stateWith({ [MATCH_GROUP]: ["none"] })))).toEqual([
			"a.zip",
			"c.zip"
		]);
		expect(namesOf(incomingRowsOf(ITEMS, stateWith({ [MATCH_GROUP]: ["matched"] })))).toEqual([
			"b.zip"
		]);
	});

	it("searches the file name ignoring case", () => {
		expect(namesOf(incomingRowsOf(ITEMS, { ...stateWith({}), search: "B.ZIP" }))).toEqual([
			"b.zip"
		]);
	});
});

describe("INCOMING_LIST_SPEC", () => {
	it("defines the Date and Name sorts", () => {
		expect(INCOMING_LIST_SPEC.sorts.map((sort) => sort.value)).toEqual(["date", "name"]);
	});
});
