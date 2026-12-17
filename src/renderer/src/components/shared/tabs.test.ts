import { describe, expect, it } from "vitest";
import {
	indicatorBox,
	indicatorStyle,
	nextTabId,
	shouldPlayEnter,
	slideDirection,
	stepForKey
} from "./tabs";

const IDS = ["games", "updates", "downloads"];

describe("stepForKey", () => {
	it("maps arrow left and right to steps in a horizontal strip", () => {
		expect(stepForKey("ArrowRight", "horizontal")).toBe("next");
		expect(stepForKey("ArrowLeft", "horizontal")).toBe("previous");
	});

	it("maps arrow down and up to steps in a vertical strip", () => {
		expect(stepForKey("ArrowDown", "vertical")).toBe("next");
		expect(stepForKey("ArrowUp", "vertical")).toBe("previous");
	});

	it("ignores the arrows of the other axis", () => {
		expect(stepForKey("ArrowDown", "horizontal")).toBeNull();
		expect(stepForKey("ArrowRight", "vertical")).toBeNull();
	});

	it("maps Home and End in both orientations", () => {
		expect(stepForKey("Home", "horizontal")).toBe("first");
		expect(stepForKey("End", "vertical")).toBe("last");
	});

	it("returns null for keys with no tab step, including prototype names", () => {
		expect(stepForKey("Enter", "horizontal")).toBeNull();
		expect(stepForKey("constructor", "vertical")).toBeNull();
	});
});

describe("nextTabId", () => {
	it("moves right and wraps from the last tab to the first", () => {
		expect(nextTabId(IDS, "games", "ArrowRight")).toBe("updates");
		expect(nextTabId(IDS, "downloads", "ArrowRight")).toBe("games");
	});

	it("moves left and wraps from the first tab to the last", () => {
		expect(nextTabId(IDS, "updates", "ArrowLeft")).toBe("games");
		expect(nextTabId(IDS, "games", "ArrowLeft")).toBe("downloads");
	});

	it("moves down and up, wrapping, in a vertical strip", () => {
		expect(nextTabId(IDS, "games", "ArrowDown", "vertical")).toBe("updates");
		expect(nextTabId(IDS, "games", "ArrowUp", "vertical")).toBe("downloads");
	});

	it("ignores the arrows of the other axis", () => {
		expect(nextTabId(IDS, "games", "ArrowRight", "vertical")).toBeNull();
		expect(nextTabId(IDS, "games", "ArrowDown", "horizontal")).toBeNull();
	});

	it("jumps to the first and last tab with Home and End", () => {
		expect(nextTabId(IDS, "updates", "Home")).toBe("games");
		expect(nextTabId(IDS, "updates", "End")).toBe("downloads");
	});

	it("returns null for other keys", () => {
		expect(nextTabId(IDS, "games", "Enter")).toBeNull();
	});

	it("returns null when there are no tabs", () => {
		expect(nextTabId([], "games", "ArrowRight")).toBeNull();
	});

	it("starts from the first tab when the current id is unknown", () => {
		expect(nextTabId(IDS, "missing", "ArrowRight")).toBe("updates");
	});
});

describe("indicatorBox", () => {
	const BOX = { left: 10, top: 4, width: 80, height: 30 };

	it("keeps the tab box for the pill variant", () => {
		expect(indicatorBox(BOX, "pill")).toEqual(BOX);
	});

	it("keeps the tab box for the rail variant in both orientations", () => {
		expect(indicatorBox(BOX, "rail")).toEqual(BOX);
		expect(indicatorBox(BOX, "rail", "vertical")).toEqual(BOX);
	});

	it("draws a 2px bar along the bottom edge for the horizontal underline variant", () => {
		expect(indicatorBox(BOX, "underline")).toEqual({ left: 10, top: 32, width: 80, height: 2 });
	});

	it("draws a 2px bar along the left edge for the vertical underline variant", () => {
		expect(indicatorBox(BOX, "underline", "vertical")).toEqual({
			left: 10,
			top: 4,
			width: 2,
			height: 30
		});
	});
});

describe("indicatorStyle", () => {
	const BOX = { left: 10, top: 4, width: 80, height: 30 };

	it("moves and sizes the indicator with a transform and explicit size", () => {
		expect(indicatorStyle(BOX)).toBe(
			"transform: translate(10px, 4px); width: 80px; height: 30px;"
		);
	});

	it("moves a vertical indicator on Y only and keeps its left edge", () => {
		expect(indicatorStyle(BOX, "vertical")).toBe(
			"transform: translateY(4px); left: 10px; width: 80px; height: 30px;"
		);
	});
});

describe("slideDirection", () => {
	it("slides forward when the new tab is later in the strip", () => {
		expect(slideDirection(IDS, "games", "downloads")).toBe(1);
	});

	it("slides backward when the new tab is earlier in the strip", () => {
		expect(slideDirection(IDS, "downloads", "updates")).toBe(-1);
	});

	it("does not slide for the same tab", () => {
		expect(slideDirection(IDS, "updates", "updates")).toBe(0);
	});

	it("does not slide when either tab is unknown", () => {
		expect(slideDirection(IDS, "missing", "updates")).toBe(0);
		expect(slideDirection(IDS, "updates", "missing")).toBe(0);
	});
});

describe("shouldPlayEnter", () => {
	it("plays when a hidden panel becomes active", () => {
		expect(shouldPlayEnter(false, true, false)).toBe(true);
	});

	it("does not play when the panel stays active or stays hidden", () => {
		expect(shouldPlayEnter(true, true, false)).toBe(false);
		expect(shouldPlayEnter(false, false, false)).toBe(false);
	});

	it("does not play when the panel becomes hidden", () => {
		expect(shouldPlayEnter(true, false, false)).toBe(false);
	});

	it("does not play under reduced motion", () => {
		expect(shouldPlayEnter(false, true, true)).toBe(false);
	});
});
