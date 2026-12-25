import { describe, expect, it } from "vitest";
import type { UpdateHistoryItem } from "./updatesView";
import {
	STATUS_GROUP,
	SORT_DATE,
	SORT_GAME,
	UPDATES_LIST_SPEC,
	UPDATES_SORT_ORDER,
	statusMatches,
	updatesRows
} from "./updatesListSpec";

function sampleItem(overrides: Partial<UpdateHistoryItem>): UpdateHistoryItem {
	return {
		id: 1,
		gameId: 1,
		title: "Sample Game",
		checkedAt: "2026-01-01T00:00:00Z",
		from: null,
		to: null,
		result: "current",
		error: null,
		coverPath: null,
		coverUrl: null,
		source: "sample",
		...overrides
	};
}

const HISTORY: UpdateHistoryItem[] = [
	sampleItem({
		id: 4,
		gameId: 1,
		title: "Zeta",
		checkedAt: "2026-01-04T00:00:00Z",
		result: "current"
	}),
	sampleItem({
		id: 3,
		gameId: 1,
		title: "Zeta",
		checkedAt: "2026-01-03T00:00:00Z",
		result: "current"
	}),
	sampleItem({
		id: 2,
		gameId: 2,
		title: "Alpha",
		checkedAt: "2026-01-02T00:00:00Z",
		result: "error"
	}),
	sampleItem({
		id: 1,
		gameId: 3,
		title: "Mid",
		checkedAt: "2026-01-01T00:00:00Z",
		result: "skipped"
	})
];

function stateWith(
	values: Record<string, string[]>,
	sort = SORT_DATE,
	order: "asc" | "desc" = "desc"
) {
	return { search: "", sort, order, values };
}

function idsOf(rows: UpdateHistoryItem[]): number[] {
	return rows.map((row) => row.id);
}

describe("statusMatches", () => {
	it("keeps skipped games out of the attention value", () => {
		expect(statusMatches("attention", "update")).toBe(true);
		expect(statusMatches("attention", "error")).toBe(true);
		expect(statusMatches("attention", "skipped")).toBe(false);
	});

	it("shows every result under all, and only the same result otherwise", () => {
		expect(statusMatches("all", "skipped")).toBe(true);
		expect(statusMatches("current", "current")).toBe(true);
		expect(statusMatches("update", "current")).toBe(false);
	});
});

describe("updatesRows", () => {
	it("shows updates and failures by default", () => {
		expect(idsOf(updatesRows(HISTORY, stateWith({ [STATUS_GROUP]: ["attention"] })))).toEqual([2]);
	});

	it("shows the union of several picked statuses", () => {
		expect(
			idsOf(updatesRows(HISTORY, stateWith({ [STATUS_GROUP]: ["current", "error"] })))
		).toEqual([4, 3, 2]);
	});

	it("collapses repeated up-to-date checks when all is picked", () => {
		expect(idsOf(updatesRows(HISTORY, stateWith({ [STATUS_GROUP]: ["all"] })))).toEqual([4, 2, 1]);
	});

	it("shows every check when no status is picked", () => {
		expect(idsOf(updatesRows(HISTORY, stateWith({})))).toEqual([4, 3, 2, 1]);
	});

	it("sorts by date, newest first by default", () => {
		expect(idsOf(updatesRows(HISTORY, stateWith({ [STATUS_GROUP]: ["all"] })))).toEqual([4, 2, 1]);
	});

	it("sorts by game title in the order given", () => {
		const state = stateWith({ [STATUS_GROUP]: ["all"] }, SORT_GAME, UPDATES_SORT_ORDER[SORT_GAME]);
		expect(updatesRows(HISTORY, state).map((row) => row.title)).toEqual(["Alpha", "Mid", "Zeta"]);
	});

	it("searches the game title ignoring case", () => {
		const state = { ...stateWith({ [STATUS_GROUP]: ["all"] }), search: "ZET" };
		expect(idsOf(updatesRows(HISTORY, state))).toEqual([4]);
	});
});

describe("UPDATES_LIST_SPEC", () => {
	it("defines the Date and Game sorts", () => {
		expect(UPDATES_LIST_SPEC.sorts.map((sort) => sort.value)).toEqual([SORT_DATE, SORT_GAME]);
	});
});
