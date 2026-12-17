import { describe, expect, it, vi } from "vitest";
import type {
	Game,
	LibraryListPage,
	LibraryPageRequest,
	LibraryQuery
} from "../../lib/features/types";
import { DEFAULT_FILTERS } from "./libraryFilters";
import {
	LibraryPager,
	MAX_CACHED_PAGES,
	PAGE_SIZE,
	pagesToLoad,
	type ListPage,
	type PagerSnapshot
} from "./libraryPager";
import { gridLayout, gridWindow } from "../../components/games/gridWindow";

const QUERY: LibraryQuery = {
	source: "manual",
	search: "",
	tags: [],
	engine: "",
	favorite: false,
	installed: false,
	updates: false,
	sort: DEFAULT_FILTERS.sort,
	order: DEFAULT_FILTERS.order
};

function makeGame(id: number): Game {
	return {
		id,
		source: "manual",
		url: "",
		title: `Game ${id}`,
		version: null,
		developer: null,
		engine: null,
		tags: [],
		cover: null,
		coverLocal: null,
		screenshots: [],
		screenshotLocals: [],
		description: null,
		favorite: false,
		notes: null,
		installed: false,
		installedVersion: null,
		installDir: null,
		installSize: null,
		exePath: null,
		exeArgs: null,
		playtimeS: 0,
		lastPlayedAt: null,
		addedAt: "",
		updateAvailable: false,
		origin: "plugin",
		sourceKind: "plugin",
		folderPath: null,
		scanFolder: null,
		localConfig: null,
		pinned: false,
		filesProblem: null
	};
}

/** A list of `total` games, cut into the pages the request asks for. */
function fakeList(total: number) {
	return vi.fn(async (_query: LibraryQuery, page: LibraryPageRequest): Promise<LibraryListPage> => {
		const first = page.offset;
		const last = Math.min(total, first + page.limit);
		const items = Array.from({ length: Math.max(0, last - first) }, (_, index) =>
			makeGame(first + index + 1)
		);
		return page.wantTotal ? { items, total } : { items };
	});
}

function deferred<T>() {
	let resolve!: (value: T) => void;
	let reject!: (reason: unknown) => void;
	const promise = new Promise<T>((done, fail) => {
		resolve = done;
		reject = fail;
	});
	return { promise, resolve, reject };
}

function makePager(listPage: ListPage) {
	const snapshots: PagerSnapshot[] = [];
	const pager = new LibraryPager({
		query: QUERY,
		listPage,
		onChange: (snapshot) => snapshots.push(snapshot)
	});
	return { pager, snapshots, last: () => snapshots[snapshots.length - 1] };
}

/** Lets the pending promise callbacks run. */
async function settle() {
	await new Promise((done) => setTimeout(done, 0));
}

describe("LibraryPager", () => {
	it("loads only the pages it is asked for, never the whole list", async () => {
		const list = fakeList(50_000);
		const { pager } = makePager(list);

		pager.requestPages([400], 0);
		await settle();

		expect(list).toHaveBeenCalledTimes(1);
		expect(list.mock.calls[0][1]).toEqual({
			offset: 400 * PAGE_SIZE,
			limit: PAGE_SIZE,
			wantTotal: false
		});
	});

	it("asks for the total on the first page and reports it", async () => {
		const list = fakeList(130);
		const { pager, last } = makePager(list);

		pager.requestPages([0], 0);
		await settle();

		expect(list.mock.calls[0][1].wantTotal).toBe(true);
		expect(last().total).toBe(130);
		expect(pager.gameAt(0)?.id).toBe(1);
	});

	it("uses the number of items when the first page sends no total", async () => {
		const pager = new LibraryPager({
			query: QUERY,
			listPage: async () => ({ items: [makeGame(1), makeGame(2)] }),
			onChange: () => {}
		});
		pager.requestPages([0], 0);
		await settle();
		expect(pager.gameAt(1)?.id).toBe(2);
	});

	it("gives undefined for a game on a page that is not loaded", () => {
		const { pager } = makePager(fakeList(500));
		expect(pager.gameAt(250)).toBeUndefined();
	});

	it("does not ask twice for a page that is still loading", async () => {
		const answer = deferred<LibraryListPage>();
		const list = vi.fn(() => answer.promise);
		const { pager } = makePager(list);

		pager.requestPages([2], 0);
		pager.requestPages([2], 0);
		expect(list).toHaveBeenCalledTimes(1);

		answer.resolve({ items: [] });
		await settle();
	});

	it("keeps at most the cache size of pages and drops the oldest", async () => {
		const list = fakeList(PAGE_SIZE * 30);
		const { pager } = makePager(list);

		for (let page = 0; page < 25; page++) pager.requestPages([page], 0);
		await settle();

		expect(pager.pages.size).toBe(MAX_CACHED_PAGES);
		expect(pager.pages.has(0)).toBe(false);
		expect(pager.pages.has(24)).toBe(true);
	});

	it("does not reload a cached page that is asked for again", async () => {
		const list = fakeList(500);
		const { pager } = makePager(list);

		pager.requestPages([0, 1], 0);
		await settle();
		pager.requestPages([0, 1], 0);
		await settle();

		expect(list).toHaveBeenCalledTimes(2);
	});

	it("keeps the old pages and total while the new first page loads", async () => {
		const list = fakeList(500);
		const { pager, last } = makePager(list);
		pager.requestPages([0], 0);
		await settle();

		pager.setQuery({ ...QUERY, search: "dark" });

		expect(pager.pages.size).toBe(1);
		expect(pager.gameAt(0)?.id).toBe(1);
		expect(last().total).toBe(500);
		expect(last().reloading).toBe(true);
		expect(last().generation).toBe(1);
	});

	it("drops the old pages and clears reloading once the new first page arrives", async () => {
		const list = fakeList(500);
		const { pager, last } = makePager(list);
		pager.requestPages([0, 1], 0);
		await settle();

		pager.setQuery({ ...QUERY, search: "dark" });
		await settle();

		expect(pager.pages.has(1)).toBe(false);
		expect(pager.pages.has(0)).toBe(true);
		expect(last().reloading).toBe(false);
	});

	it("does nothing when the query is the same", async () => {
		const list = fakeList(500);
		const { pager, snapshots } = makePager(list);
		pager.requestPages([0], 0);
		await settle();
		const before = snapshots.length;

		pager.setQuery({ ...QUERY });

		expect(snapshots.length).toBe(before);
	});

	it("ignores an answer that arrives after the query changed", async () => {
		const answer = deferred<LibraryListPage>();
		// Only the first request waits for the answer; later loads never finish in this test.
		let calls = 0;
		const { pager, last } = makePager(() =>
			calls++ === 0 ? answer.promise : new Promise<LibraryListPage>(() => {})
		);
		pager.requestPages([0], 0);

		pager.setQuery({ ...QUERY, favorite: true });
		answer.resolve({ items: [makeGame(1)], total: 1 });
		await settle();

		expect(pager.gameAt(0)).toBeUndefined();
		expect(last().total).toBeNull();
		expect(last().reloading).toBe(true);
	});

	it("ignores requests made with an older generation", async () => {
		const list = fakeList(500);
		const { pager } = makePager(list);
		pager.reset();

		pager.requestPages([0], 0);
		await settle();

		// Only the reset's own first-page load runs; the stale request adds nothing.
		expect(list).toHaveBeenCalledTimes(1);
	});

	it("reports a failed page and loads it again after a reset", async () => {
		let fail = true;
		const list = vi.fn(async (): Promise<LibraryListPage> => {
			if (fail) throw new Error("offline");
			return { items: [makeGame(1)], total: 1 };
		});
		const { pager, last } = makePager(list);

		pager.requestPages([0], 0);
		await settle();
		expect(last().error).toBeInstanceOf(Error);

		fail = false;
		pager.reset();
		pager.requestPages([0], last().generation);
		await settle();

		expect(last().error).toBeNull();
		expect(pager.gameAt(0)?.id).toBe(1);
	});

	it("replaces a changed game in the cached page that holds it", async () => {
		const { pager } = makePager(fakeList(10));
		pager.requestPages([0], 0);
		await settle();

		pager.replaceGame({ ...makeGame(3), title: "Renamed" });

		expect(pager.gameAt(2)?.title).toBe("Renamed");
		expect(pager.gameAt(0)?.title).toBe("Game 1");
	});

	it("reports whether a game is in a cached page", async () => {
		const { pager } = makePager(fakeList(10));
		pager.requestPages([0], 0);
		await settle();

		expect(pager.hasGame(4)).toBe(true);
		expect(pager.hasGame(40)).toBe(false);
	});
});

describe("pagesToLoad", () => {
	it("asks for nothing when the window is empty", () => {
		expect(pagesToLoad({ start: 0, end: 0 }, 0)).toEqual([]);
	});

	it("asks for the first page and no more for a short list", () => {
		expect(pagesToLoad({ start: 0, end: 40 }, 40)).toEqual([0]);
	});

	it("asks for the page after the window, when there is one", () => {
		expect(pagesToLoad({ start: 0, end: 60 }, 500)).toEqual([0, 1]);
	});

	it("does not ask past the last page on an exact multiple", () => {
		expect(pagesToLoad({ start: 0, end: 120 }, 120)).toEqual([0, 1]);
	});

	it("asks for two pages only when the window jumps far down a long list", () => {
		const result = gridWindow({
			total: 50_000,
			layout: gridLayout(1000, 3 / 4, 140),
			scrollTop: 1_000_000,
			viewportHeight: 900
		});
		const pages = pagesToLoad(result, 50_000);
		expect(pages.length).toBeLessThanOrEqual(3);
		expect(pages[0]).toBe(Math.floor(result.start / PAGE_SIZE));
	});

	it("covers a window that crosses a page boundary", () => {
		expect(pagesToLoad({ start: 50, end: 130 }, 300, PAGE_SIZE, 0)).toEqual([0, 1, 2]);
	});
});
