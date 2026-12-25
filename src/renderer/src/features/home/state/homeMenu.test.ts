import { describe, expect, it } from "vitest";
import type { GameInfo } from "@shared";
import { libraryIdOf } from "@stores/gameActivityRules";
import { menuEntriesFor, removeActionList, removeMessage } from "./homeMenu";

function game(overrides: Record<string, unknown> = {}): GameInfo {
	return {
		name: "Alpha",
		path: "/games/alpha.exe",
		folder: "/games",
		launchers: [],
		launcherCount: 0,
		isAutoScanned: false,
		id: 1,
		config: {},
		...overrides
	} as unknown as GameInfo;
}

function ids(entries: ReturnType<typeof menuEntriesFor>): string[] {
	return entries.map((entry) => (typeof entry === "string" ? entry : entry.id));
}

describe("menuEntriesFor", () => {
	it("offers launch and logs for a game that is not running", () => {
		expect(ids(menuEntriesFor(game(), false)).slice(0, 2)).toEqual(["launch", "launch-logs"]);
	});

	it("offers stop instead of launch for a running game", () => {
		const entries = ids(menuEntriesFor(game(), true));
		expect(entries[0]).toBe("stop");
		expect(entries).not.toContain("launch");
	});

	it("adds the custom icon entries to a profile, and the clear entry only with a custom icon", () => {
		expect(ids(menuEntriesFor(game(), false))).toContain("set-icon");
		expect(ids(menuEntriesFor(game({ config: { CustomIconPath: "/i.png" } }), false))).toContain(
			"clear-icon"
		);
		expect(ids(menuEntriesFor(game({ isAutoScanned: true }), false))).not.toContain("set-icon");
	});

	it("names the remove action by the kind of game", () => {
		const profile = menuEntriesFor(game(), false).find(
			(entry) => typeof entry !== "string" && entry.id === "remove"
		);
		const scanned = menuEntriesFor(game({ isAutoScanned: true }), false).find(
			(entry) => typeof entry !== "string" && entry.id === "remove"
		);
		expect(profile && typeof profile !== "string" && profile.label).toBe("Remove Profile");
		expect(scanned && typeof scanned !== "string" && scanned.label).toBe("Hide / Blacklist");
	});
});

describe("removeMessage and removeActionList", () => {
	it("offers delete folder only for a saved game with a folder", () => {
		expect(removeActionList(game()).map((action) => action.id)).toEqual(["keep", "delete"]);
		expect(removeActionList(game({ id: 0 })).map((action) => action.id)).toEqual(["keep"]);
	});

	it("reads the library id, zero when the game has none", () => {
		expect(libraryIdOf(game())).toBe(1);
		expect(libraryIdOf(game({ id: undefined }))).toBe(0);
	});

	it("warns about the folder when delete is offered", () => {
		expect(removeMessage(game())).toContain("Deleting also erases");
		expect(removeMessage(null)).toBe("");
	});
});
