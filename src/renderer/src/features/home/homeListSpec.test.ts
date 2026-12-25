import { describe, expect, it } from "vitest";
import { applyListView, type ListQueryState } from "../../components/shared/listview/listQuery";
import type { GameInfo } from "@shared";
import {
	HOME_FOLDER_GROUP,
	HOME_LIST_SPEC,
	HOME_PREFIX_GROUP,
	HOME_SORT_LAST_PLAYED,
	HOME_SORT_TITLE,
	defaultOrderOf,
	gamesInFolder,
	homeEntries,
	homeGroups,
	isHomeNarrowed,
	type HomeEntry,
	type HomeFolder
} from "./homeListSpec";
import { NO_FOLDER_KEY } from "./state/homeSections";

function game(name: string, prefixPath = ""): GameInfo {
	return { name, config: { PrefixPath: prefixPath } } as unknown as GameInfo;
}

const MANUAL = [game("Zeta", "/prefixes/wine-a"), game("alpha", "/prefixes/wine-b")];
const FOLDERS: HomeFolder[] = [
	{ folderPath: "/scan/one", folderName: "one", games: [game("Mid", "/prefixes/wine-a")] },
	{ folderPath: "/scan/two", folderName: "two", games: [game("Beta")] }
];
const PLAYED: Record<string, number> = { Zeta: 300, alpha: 100, Mid: 500, Beta: 0 };

function entries(): HomeEntry[] {
	return homeEntries(MANUAL, FOLDERS, (item) => PLAYED[item.name] ?? 0);
}

function names(list: HomeEntry[]): string[] {
	return list.map((entry) => entry.game.name);
}

function state(overrides: Partial<ListQueryState>): ListQueryState {
	return { search: "", sort: HOME_SORT_TITLE, order: "asc", values: {}, ...overrides };
}

describe("homeEntries", () => {
	it("lists the manual games with no folder, then each folder's games", () => {
		const list = entries();
		expect(list.map((entry) => entry.folderKey)).toEqual([
			NO_FOLDER_KEY,
			NO_FOLDER_KEY,
			"/scan/one",
			"/scan/two"
		]);
	});

	it("carries the last played time of each game", () => {
		expect(entries().map((entry) => entry.lastPlayedAt)).toEqual([300, 100, 500, 0]);
	});
});

describe("HOME_LIST_SPEC", () => {
	it("sorts by title ignoring case, in the chosen direction", () => {
		const asc = applyListView(
			entries(),
			HOME_LIST_SPEC,
			state({ sort: HOME_SORT_TITLE, order: "asc" })
		);
		expect(names(asc)).toEqual(["alpha", "Beta", "Mid", "Zeta"]);
		const desc = applyListView(
			entries(),
			HOME_LIST_SPEC,
			state({ sort: HOME_SORT_TITLE, order: "desc" })
		);
		expect(names(desc)).toEqual(["Zeta", "Mid", "Beta", "alpha"]);
	});

	it("sorts by last played", () => {
		const list = applyListView(
			entries(),
			HOME_LIST_SPEC,
			state({ sort: HOME_SORT_LAST_PLAYED, order: "desc" })
		);
		expect(names(list)).toEqual(["Mid", "Zeta", "alpha", "Beta"]);
	});

	it("keeps games whose name matches the search", () => {
		expect(names(applyListView(entries(), HOME_LIST_SPEC, state({ search: " ETA " })))).toEqual([
			"Beta",
			"Zeta"
		]);
	});

	it("filters by the single prefix picked, and by the folders picked", () => {
		const byPrefix = applyListView(
			entries(),
			HOME_LIST_SPEC,
			state({ values: { [HOME_PREFIX_GROUP]: "wine-a" } })
		);
		expect(names(byPrefix)).toEqual(["Mid", "Zeta"]);
		const byFolder = applyListView(
			entries(),
			HOME_LIST_SPEC,
			state({ values: { [HOME_FOLDER_GROUP]: ["/scan/two", NO_FOLDER_KEY] } })
		);
		expect(names(byFolder)).toEqual(["alpha", "Beta", "Zeta"]);
	});

	it("ignores a folder list with nothing picked", () => {
		expect(
			applyListView(entries(), HOME_LIST_SPEC, state({ values: { [HOME_FOLDER_GROUP]: [] } }))
		).toHaveLength(4);
	});
});

describe("homeGroups", () => {
	it("builds the prefix group without the all-prefixes entry and the folder group with counts", () => {
		const [prefix, folder] = homeGroups(["All Prefixes", "wine-a"], FOLDERS, 2);
		expect(prefix.options.map((option) => option.value)).toEqual(["wine-a"]);
		expect(folder.options.map((option) => option.count)).toEqual([2, 1, 1]);
	});
});

describe("gamesInFolder", () => {
	it("returns the games of one folder in list order", () => {
		expect(gamesInFolder(entries(), "/scan/one").map((item) => item.name)).toEqual(["Mid"]);
		expect(gamesInFolder(entries(), "/scan/two").map((item) => item.name)).toEqual(["Beta"]);
	});
});

describe("isHomeNarrowed", () => {
	it("is true for a search or a picked value only", () => {
		expect(isHomeNarrowed("", {})).toBe(false);
		expect(isHomeNarrowed("  ", {})).toBe(false);
		expect(isHomeNarrowed("a", {})).toBe(true);
		expect(isHomeNarrowed("", { [HOME_PREFIX_GROUP]: "wine-a" })).toBe(true);
	});
});

describe("defaultOrderOf", () => {
	it("starts titles ascending and last played descending", () => {
		expect(defaultOrderOf(HOME_SORT_TITLE)).toBe("asc");
		expect(defaultOrderOf(HOME_SORT_LAST_PLAYED)).toBe("desc");
		expect(defaultOrderOf("unknown")).toBe("asc");
	});
});
