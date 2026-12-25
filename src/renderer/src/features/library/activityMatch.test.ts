import { describe, expect, it } from "vitest";
import type { Game } from "@lib/features/types";
import { findLibraryGame } from "./activityMatch";

function gameWith(fields: Partial<Game>): Game {
	return {
		id: 1,
		title: "",
		exePath: null,
		installDir: null,
		path: null,
		...fields
	} as unknown as Game;
}

describe("findLibraryGame", () => {
	it("matches the exe path, ignoring case and slash style", () => {
		const game = gameWith({ id: 7, exePath: "C:\\Games\\Foo\\foo.exe" });
		expect(findLibraryGame([game], "c:/games/foo/FOO.exe")).toBe(game);
	});

	it("matches a game whose folder holds the activity path", () => {
		const game = gameWith({ id: 8, installDir: "/games/bar" });
		expect(findLibraryGame([game], "/games/bar/bin/bar.exe")).toBe(game);
	});

	it("prefers the deepest folder when folders are nested", () => {
		const outer = gameWith({ id: 1, installDir: "/games" });
		const inner = gameWith({ id: 2, installDir: "/games/bar" });
		expect(findLibraryGame([outer, inner], "/games/bar/bar.exe")).toBe(inner);
	});

	it("does not match a folder that only shares a name prefix", () => {
		const game = gameWith({ installDir: "/games/bar" });
		expect(findLibraryGame([game], "/games/barbecue/bbq.exe")).toBeNull();
	});

	it("returns null when nothing matches or the path is empty", () => {
		const game = gameWith({ exePath: "/games/bar/bar.exe" });
		expect(findLibraryGame([game], "/games/other/other.exe")).toBeNull();
		expect(findLibraryGame([game], "")).toBeNull();
	});
});
