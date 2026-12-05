import { describe, expect, it } from "vitest";
import { homeSubtitle } from "./homeSubtitle";

const idle = { count: 336, isLoading: false, folderScan: null, status: null };

describe("homeSubtitle", () => {
	it("counts the games when nothing runs", () => {
		expect(homeSubtitle(idle)).toBe("336 games");
		expect(homeSubtitle({ ...idle, count: 1 })).toBe("1 game");
		expect(homeSubtitle({ ...idle, count: 0 })).toBe("No games");
	});

	it("names the folder and its share while it scans", () => {
		const folderScan = { folderName: "Games", text: "Scanning... 4 of 10 · 2 found", percent: 0.4 };
		expect(homeSubtitle({ ...idle, folderScan })).toBe("336 games · Scanning Games · 40%");
	});

	it("omits the share when the total is unknown", () => {
		const folderScan = { folderName: "Games", text: "Scanning...", percent: null };
		expect(homeSubtitle({ ...idle, folderScan })).toBe("336 games · Scanning Games");
	});

	it("shows the loading state before the count", () => {
		expect(homeSubtitle({ ...idle, isLoading: true })).toBe("Loading games");
	});

	it("uses the rescan status when no folder is named", () => {
		const status = { text: "Rescan complete · 3 games found", percent: 1 };
		expect(homeSubtitle({ ...idle, status })).toBe("336 games · Rescan complete · 3 games found");
	});
});
