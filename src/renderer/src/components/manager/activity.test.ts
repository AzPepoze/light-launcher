import { describe, expect, it } from "vitest";
import type { GameActivity, GameInfo } from "@shared";
import { formatClock, libraryEntries, staleActivities } from "./activity";

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date(2026, 5, 15, 12, 0, 0).getTime();

function activity(gamePath: string, lastPlayedAt: number, extra: Partial<GameActivity> = {}): GameActivity {
	return { gamePath, gameName: gamePath, lastPlayedAt, totalPlaytimeSeconds: 0, ...extra } as GameActivity;
}

describe("staleActivities", () => {
	it("lists never-played library games and games idle for 30 days, oldest first", () => {
		const library = libraryEntries(
			[
				{ name: "Never", path: "/games/never" },
				{ name: "Old", path: "/games/old" },
				{ name: "Fresh", path: "/games/fresh" }
			] as GameInfo[],
			[]
		);
		const list = staleActivities(
			[activity("/games/old", NOW - 40 * DAY), activity("/games/fresh", NOW - DAY)],
			library,
			NOW
		);
		expect(list.map((item) => item.gamePath)).toEqual(["/games/never", "/games/old"]);
		expect(list[0].lastPlayedAt).toBe(0);
	});

	it("skips running and recent games, keeps stale games outside the library", () => {
		const list = staleActivities(
			[
				activity("/games/running", NOW - 90 * DAY, { activeSince: NOW - 1000 }),
				activity("/tmp/gone", NOW - 90 * DAY),
				activity("/games/recent", NOW - DAY)
			],
			new Map(),
			NOW
		);
		expect(list.map((item) => item.gamePath)).toEqual(["/tmp/gone"]);
	});
});

describe("formatClock", () => {
	it("uses the largest two units", () => {
		expect(formatClock(0)).toBe("0s");
		expect(formatClock(59)).toBe("59s");
		expect(formatClock(125)).toBe("2m");
		expect(formatClock(3725)).toBe("1h 2m");
	});
});
