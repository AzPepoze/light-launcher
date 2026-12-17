import { describe, expect, it } from "vitest";
import type { RunningSession } from "@shared";
import {
	libraryIdOf,
	runningNamesByPrefix,
	pickActivity,
	sessionOf,
	sessionsOfPrefix
} from "./gameActivityRules";

const SESSION: RunningSession = {
	pid: 42,
	gamePath: "/games/alpha/alpha.exe",
	gameName: "Alpha",
	startedAt: 0
} as RunningSession;

describe("sessionOf", () => {
	it("finds the session whose path is the game's path", () => {
		const game = { exePath: "/games/alpha/alpha.exe" };
		expect(sessionOf(game, [SESSION])).toBe(SESSION);
	});

	it("returns null for a game that has no session", () => {
		expect(sessionOf({ exePath: "/games/beta/beta.exe" }, [SESSION])).toBeNull();
	});
});

describe("libraryIdOf", () => {
	it("returns the numeric id of a library game", () => {
		expect(libraryIdOf({ id: 7 })).toBe(7);
	});

	it("returns zero for a folder game with no library id", () => {
		expect(libraryIdOf({ name: "Scanned" })).toBe(0);
	});
});

describe("pickActivity", () => {
	it("is playing when a session exists, even while a transfer runs", () => {
		const activity = pickActivity(SESSION, { kind: "installing", percent: 10 });
		expect(activity).toEqual({ kind: "playing", session: SESSION });
	});

	it("is installing when an install runs and the game is not playing", () => {
		expect(pickActivity(null, { kind: "installing", percent: 55 })).toEqual({
			kind: "installing",
			percent: 55
		});
	});

	it("is downloading when only a download runs", () => {
		expect(pickActivity(null, { kind: "downloading", percent: null })).toEqual({
			kind: "downloading",
			percent: null
		});
	});

	it("is idle when nothing runs", () => {
		expect(pickActivity(null, null)).toEqual({ kind: "idle" });
	});
});

const OTHER_SESSION: RunningSession = {
	pid: 43,
	gamePath: "/games/beta/beta.exe",
	gameName: "Beta",
	startedAt: 0
} as RunningSession;

const PREFIX_OF_GAME = {
	"/games/alpha/alpha.exe": "wine-one",
	"/games/beta/beta.exe": "wine-two"
};

describe("sessionsOfPrefix", () => {
	it("returns only the sessions of games in that prefix", () => {
		expect(sessionsOfPrefix([SESSION, OTHER_SESSION], PREFIX_OF_GAME, "wine-one")).toEqual([SESSION]);
	});

	it("matches a session by its game name when its path is not mapped", () => {
		const prefixOfGame = { Beta: "wine-two" };
		expect(sessionsOfPrefix([OTHER_SESSION], prefixOfGame, "wine-two")).toEqual([OTHER_SESSION]);
	});

	it("returns nothing for a prefix with no running game", () => {
		expect(sessionsOfPrefix([SESSION], PREFIX_OF_GAME, "wine-two")).toEqual([]);
	});
});

describe("runningNamesByPrefix", () => {
	it("lists the running game names under each prefix, empty when none run", () => {
		const names = runningNamesByPrefix(
			[SESSION, OTHER_SESSION],
			PREFIX_OF_GAME,
			["wine-one", "wine-two", "wine-three"]
		);
		expect(names).toEqual({
			"wine-one": ["Alpha"],
			"wine-two": ["Beta"],
			"wine-three": []
		});
	});
});
