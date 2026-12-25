import { describe, expect, it } from "vitest";
import { activeValueCount, applyListView, isPicked, type ListSpec } from "./listQuery";

interface Game {
	id: number;
	title: string;
	developer: string;
	tags: string[];
	installed: boolean;
	year: number;
}

const GAMES: Game[] = [
	{ id: 1, title: "Alpha Quest", developer: "Nova", tags: ["rpg"], installed: true, year: 2019 },
	{
		id: 2,
		title: "Beta Racer",
		developer: "Helix",
		tags: ["racing", "arcade"],
		installed: false,
		year: 2021
	},
	{
		id: 3,
		title: "Gamma Quest",
		developer: "Nova",
		tags: ["rpg", "arcade"],
		installed: false,
		year: 2021
	},
	{ id: 4, title: "delta run", developer: "Orbit", tags: [], installed: true, year: 2015 }
];

const SPEC: ListSpec<Game> = {
	searchFields: (game) => [game.title, game.developer, ...game.tags],
	sorts: [
		{ value: "title", compare: (a, b) => a.title.localeCompare(b.title) },
		{ value: "year", compare: (a, b) => a.year - b.year }
	],
	groups: {
		installed: (game, selected) => game.installed === selected,
		tags: (game, selected) =>
			Array.isArray(selected) && selected.every((tag) => game.tags.includes(tag)),
		developer: (game, selected) => game.developer === selected
	}
};

const NONE = { search: "", sort: "", order: "asc" as const, values: {} };

function ids(games: Game[]): number[] {
	return games.map((game) => game.id);
}

describe("isPicked", () => {
	it("counts an on toggle, a chosen value and some values", () => {
		expect(isPicked(true)).toBe(true);
		expect(isPicked("nova")).toBe(true);
		expect(isPicked(["rpg"])).toBe(true);
	});

	it("ignores an off toggle, an empty choice and no values", () => {
		expect(isPicked(false)).toBe(false);
		expect(isPicked("")).toBe(false);
		expect(isPicked([])).toBe(false);
		expect(isPicked(undefined)).toBe(false);
	});
});

describe("activeValueCount", () => {
	it("counts each picked value once", () => {
		expect(
			activeValueCount({ installed: true, tags: ["rpg", "arcade"], developer: "", favorite: false })
		).toBe(3);
	});
});

describe("applyListView search", () => {
	it("matches case-insensitively over every search field", () => {
		expect(ids(applyListView(GAMES, SPEC, { ...NONE, search: "QUEST" }))).toEqual([1, 3]);
		expect(ids(applyListView(GAMES, SPEC, { ...NONE, search: "orbit" }))).toEqual([4]);
		expect(ids(applyListView(GAMES, SPEC, { ...NONE, search: "arcade" }))).toEqual([2, 3]);
	});

	it("ignores spaces at the ends of the query and an empty query keeps everything", () => {
		expect(ids(applyListView(GAMES, SPEC, { ...NONE, search: "  beta  " }))).toEqual([2]);
		expect(ids(applyListView(GAMES, SPEC, { ...NONE, search: "   " }))).toEqual([1, 2, 3, 4]);
	});
});

describe("applyListView groups", () => {
	it("filters a toggle group on and off", () => {
		expect(ids(applyListView(GAMES, SPEC, { ...NONE, values: { installed: true } }))).toEqual([
			1, 4
		]);
		expect(ids(applyListView(GAMES, SPEC, { ...NONE, values: { installed: false } }))).toEqual([
			1, 2, 3, 4
		]);
	});

	it("filters a single choice group", () => {
		expect(ids(applyListView(GAMES, SPEC, { ...NONE, values: { developer: "Nova" } }))).toEqual([
			1, 3
		]);
	});

	it("filters a multi group with AND across its values", () => {
		expect(
			ids(applyListView(GAMES, SPEC, { ...NONE, values: { tags: ["rpg", "arcade"] } }))
		).toEqual([3]);
	});

	it("combines groups with AND", () => {
		const state = { ...NONE, values: { installed: true, developer: "Nova" } };
		expect(ids(applyListView(GAMES, SPEC, state))).toEqual([1]);
	});
});

describe("applyListView sort", () => {
	it("sorts ascending by the chosen compare", () => {
		expect(ids(applyListView(GAMES, SPEC, { ...NONE, sort: "title", order: "asc" }))).toEqual([
			1, 2, 4, 3
		]);
	});

	it("reverses the compare for descending", () => {
		expect(ids(applyListView(GAMES, SPEC, { ...NONE, sort: "year", order: "desc" }))).toEqual([
			2, 3, 1, 4
		]);
	});

	it("keeps the input order for ties in both directions", () => {
		expect(ids(applyListView(GAMES, SPEC, { ...NONE, sort: "year", order: "asc" }))).toEqual([
			4, 1, 2, 3
		]);
		expect(ids(applyListView(GAMES, SPEC, { ...NONE, sort: "year", order: "desc" }))).toEqual([
			2, 3, 1, 4
		]);
	});

	it("keeps the input order when the sort is unknown", () => {
		expect(ids(applyListView(GAMES, SPEC, { ...NONE, sort: "missing" }))).toEqual([1, 2, 3, 4]);
	});

	it("does not change the input array", () => {
		const copy = [...GAMES];
		applyListView(GAMES, SPEC, { ...NONE, sort: "title", order: "desc" });
		expect(GAMES).toEqual(copy);
	});
});
