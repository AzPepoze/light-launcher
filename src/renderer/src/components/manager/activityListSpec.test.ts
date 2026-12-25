import { describe, expect, it } from "vitest";
import { applyListView, type ListQueryState } from "../shared/listview/listQuery";
import type { GameActivity } from "@shared";
import {
	ACTIVITY_ENGINE_GROUP,
	ACTIVITY_SORT_NAME,
	ACTIVITY_SORT_PLAYTIME,
	activitySpec,
	defaultActivityOrder,
	engineNamesOf,
	totalSecondsOf,
	type ActivityEntry
} from "./activityListSpec";

const NOW = 100_000;

function row(
	name: string,
	lastPlayedAt: number,
	totalPlaytimeSeconds: number,
	engine: string
): ActivityEntry {
	const activity = {
		gamePath: `/games/${name}.exe`,
		gameName: name,
		lastPlayedAt,
		totalPlaytimeSeconds,
		activeSince: 0
	} as GameActivity;
	return { activity, engine };
}

const ROWS = [
	row("Mid", 200, 50, "unity"),
	row("alpha", 100, 900, "godot"),
	row("Zeta", 300, 10, "")
];

function state(overrides: Partial<ListQueryState>): ListQueryState {
	return { search: "", sort: "lastPlayed", order: "desc", values: {}, ...overrides };
}

function names(list: ActivityEntry[]): string[] {
	return list.map((entry) => entry.activity.gameName);
}

describe("totalSecondsOf", () => {
	it("adds the running session to the saved playtime", () => {
		const activity = { totalPlaytimeSeconds: 60, activeSince: NOW - 30_000 } as GameActivity;
		expect(totalSecondsOf(activity, NOW)).toBe(90);
	});

	it("keeps the saved playtime when no session runs", () => {
		const activity = { totalPlaytimeSeconds: 60, activeSince: 0 } as GameActivity;
		expect(totalSecondsOf(activity, NOW)).toBe(60);
	});
});

describe("activitySpec", () => {
	it("sorts by last played, playtime and name", () => {
		const spec = activitySpec(NOW);
		expect(names(applyListView(ROWS, spec, state({ sort: "lastPlayed", order: "desc" })))).toEqual([
			"Zeta",
			"Mid",
			"alpha"
		]);
		expect(
			names(applyListView(ROWS, spec, state({ sort: ACTIVITY_SORT_PLAYTIME, order: "desc" })))
		).toEqual(["alpha", "Mid", "Zeta"]);
		expect(
			names(applyListView(ROWS, spec, state({ sort: ACTIVITY_SORT_NAME, order: "asc" })))
		).toEqual(["alpha", "Mid", "Zeta"]);
	});

	it("filters by the picked engines and by the search text", () => {
		const spec = activitySpec(NOW);
		expect(
			names(
				applyListView(
					ROWS,
					spec,
					state({ values: { [ACTIVITY_ENGINE_GROUP]: ["godot", "unity"] } })
				)
			)
		).toEqual(["Mid", "alpha"]);
		expect(names(applyListView(ROWS, spec, state({ search: "ZET" })))).toEqual(["Zeta"]);
	});
});

describe("engineNamesOf", () => {
	it("lists each engine once in name order and leaves out rows with none", () => {
		expect(engineNamesOf(ROWS.concat(row("Beta", 1, 1, "godot")))).toEqual(["godot", "unity"]);
	});
});

describe("defaultActivityOrder", () => {
	it("starts last played and playtime descending, and name ascending", () => {
		expect(defaultActivityOrder("lastPlayed")).toBe("desc");
		expect(defaultActivityOrder(ACTIVITY_SORT_PLAYTIME)).toBe("desc");
		expect(defaultActivityOrder(ACTIVITY_SORT_NAME)).toBe("asc");
	});
});
