import { describe, expect, it } from "vitest";
import type { Game, LibrarySource } from "../../lib/features/types";
import { closesDetailOn, gameActionsOf } from "./detailPanel";

describe("closesDetailOn", () => {
	it("closes on Escape while the panel is open", () => {
		expect(closesDetailOn("Escape", true, false)).toBe(true);
	});

	it("ignores other keys", () => {
		expect(closesDetailOn("Enter", true, false)).toBe(false);
	});

	it("leaves an open dialog to handle Escape", () => {
		expect(closesDetailOn("Escape", true, true)).toBe(false);
	});

	it("does nothing when no panel is open", () => {
		expect(closesDetailOn("Escape", false, false)).toBe(false);
	});
});

describe("gameActionsOf", () => {
	const sources = [
		{
			source: "steam",
			actions: [
				{ id: "a", scope: "game" },
				{ id: "b", scope: "library" }
			]
		}
	] as unknown as LibrarySource[];

	it("returns the game-scope actions of the game's source", () => {
		const actions = gameActionsOf(sources, { source: "steam" } as unknown as Game);
		expect(actions.map((action) => action.id)).toEqual(["a"]);
	});

	it("returns nothing without a game or a known source", () => {
		expect(gameActionsOf(sources, null)).toEqual([]);
		expect(gameActionsOf(sources, { source: "gog" } as unknown as Game)).toEqual([]);
	});
});
