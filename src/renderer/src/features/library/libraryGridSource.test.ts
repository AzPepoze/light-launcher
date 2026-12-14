import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Game } from "../../lib/features/types";
import { preloadCover } from "../../lib/features/useMedia.svelte";
import { PAGE_SIZE } from "./libraryPager";
import { libraryGridSource } from "./libraryGridSource";
import type { LibraryState } from "./libraryState.svelte";

vi.mock("../../lib/features/useMedia.svelte", () => ({ preloadCover: vi.fn() }));

const GAMES = [{ id: 10 }, { id: 11 }, { id: 12 }] as unknown as Game[];

function fakeLibrary(total: number | null) {
	return {
		listOf: vi.fn(() => ({ total })),
		gameAt: vi.fn((_source: string, index: number) => GAMES[index]),
		requestRange: vi.fn()
	};
}

describe("libraryGridSource", () => {
	beforeEach(() => vi.mocked(preloadCover).mockClear());

	it("reports the list total", () => {
		const source = libraryGridSource(fakeLibrary(40) as unknown as LibraryState, "steam");
		expect(source.total).toBe(40);
	});

	it("shows one page of placeholders while the total is not known", () => {
		const source = libraryGridSource(fakeLibrary(null) as unknown as LibraryState, "steam");
		expect(source.total).toBe(PAGE_SIZE);
	});

	it("returns the game at an index, or null while it is not loaded", () => {
		const library = fakeLibrary(3);
		const source = libraryGridSource(library as unknown as LibraryState, "steam");
		expect(source.itemAt(1)).toEqual({ id: 11 });
		expect(source.itemAt(9)).toBeNull();
		expect(library.gameAt).toHaveBeenCalledWith("steam", 1);
	});

	it("passes the range on to the library", () => {
		const library = fakeLibrary(3);
		libraryGridSource(library as unknown as LibraryState, "steam").requestRange?.(0, 2);
		expect(library.requestRange).toHaveBeenCalledWith("steam", 0, 2);
	});

	it("preloads the covers of the loaded games in the range and skips the rest", () => {
		const source = libraryGridSource(fakeLibrary(3) as unknown as LibraryState, "steam");
		source.prefetch?.(1, 5);
		expect(preloadCover).toHaveBeenCalledTimes(2);
		expect(preloadCover).toHaveBeenCalledWith({ id: 11 });
		expect(preloadCover).toHaveBeenCalledWith({ id: 12 });
	});
});
