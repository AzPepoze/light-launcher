import { describe, expect, it } from "vitest";
import {
	allKeys,
	boxBetween,
	clickSelection,
	edgeScrollStep,
	emptySelection,
	marqueeSelection,
	rectsOverlap,
	type GridSelection
} from "./gridSelection";

const keyAt = (index: number) => (index >= 0 && index < 10 ? `k${index}` : null);
const PLAIN = { shift: false, ctrl: false };
const SHIFT = { shift: true, ctrl: false };

function clickAt(state: GridSelection, index: number, modifiers = PLAIN) {
	return clickSelection(state, { index, key: `k${index}` }, modifiers, keyAt);
}

describe("clickSelection", () => {
	it("selects a card on a plain click and makes it the anchor", () => {
		const next = clickAt(emptySelection(), 3);
		expect([...next.keys]).toEqual(["k3"]);
		expect(next.anchor).toBe(3);
	});

	it("deselects a selected card on a click and keeps the others", () => {
		const start = clickAt(clickAt(emptySelection(), 1), 2);
		const next = clickAt(start, 1);
		expect([...next.keys]).toEqual(["k2"]);
		expect(next.anchor).toBe(1);
	});

	it("does not change the state it was given", () => {
		const start = clickAt(emptySelection(), 1);
		clickAt(start, 5);
		expect([...start.keys]).toEqual(["k1"]);
	});

	it("adds the range from the anchor on a shift click, in either direction", () => {
		const start = clickAt(emptySelection(), 2);
		expect([...clickAt(start, 5, SHIFT).keys].sort()).toEqual(["k2", "k3", "k4", "k5"]);
		const back = clickAt(clickAt(emptySelection(), 6), 4, SHIFT);
		expect([...back.keys].sort()).toEqual(["k4", "k5", "k6"]);
	});

	it("moves the anchor to the shift-clicked card, so a second shift click extends from it", () => {
		const start = clickAt(emptySelection(), 2);
		const extended = clickAt(clickAt(start, 4, SHIFT), 6, SHIFT);
		expect(extended.anchor).toBe(6);
		expect(extended.keys.size).toBe(5);
	});

	it("clears the range on a shift click when the anchor is not selected", () => {
		const start = clickAt(clickAt(emptySelection(), 1), 1);
		const next = clickAt(start, 3, SHIFT);
		expect([...next.keys]).toEqual([]);
	});

	it("only adds on a ctrl click, so a selected card stays selected", () => {
		const start = clickAt(emptySelection(), 4);
		const next = clickAt(start, 4, { shift: false, ctrl: true });
		expect([...next.keys]).toEqual(["k4"]);
		expect(next.anchor).toBe(4);
	});

	it("toggles like a plain click when there is no anchor for a shift click", () => {
		const next = clickAt(emptySelection(), 7, SHIFT);
		expect([...next.keys]).toEqual(["k7"]);
	});

	it("skips indexes with no item yet", () => {
		const sparse = (index: number) => (index === 2 ? null : `k${index}`);
		const next = clickSelection(
			clickAt(emptySelection(), 0),
			{ index: 4, key: "k4" },
			SHIFT,
			sparse
		);
		expect([...next.keys].sort()).toEqual(["k0", "k1", "k3", "k4"]);
	});
});

describe("marqueeSelection", () => {
	it("replaces the selection when not additive", () => {
		const start = clickAt(emptySelection(), 9);
		expect([...marqueeSelection(start, ["k1", "k2"], false).keys]).toEqual(["k1", "k2"]);
	});

	it("adds the hits to the selection when additive", () => {
		const start = clickAt(emptySelection(), 9);
		expect([...marqueeSelection(start, ["k1"], true).keys].sort()).toEqual(["k1", "k9"]);
	});

	it("keeps the anchor", () => {
		const start = clickAt(emptySelection(), 9);
		expect(marqueeSelection(start, [], false).anchor).toBe(9);
	});
});

describe("allKeys", () => {
	it("lists every key in order", () => {
		expect(allKeys(3, keyAt)).toEqual(["k0", "k1", "k2"]);
	});

	it("is empty for no items", () => {
		expect(allKeys(0, keyAt)).toEqual([]);
	});
});

describe("rectsOverlap", () => {
	const box = { x: 10, y: 10, w: 20, h: 20 };

	it("is true for a rectangle that crosses the box", () => {
		expect(rectsOverlap({ x: 25, y: 25, w: 20, h: 20 }, box)).toBe(true);
	});

	it("is true when one rectangle is inside the other", () => {
		expect(rectsOverlap({ x: 12, y: 12, w: 2, h: 2 }, box)).toBe(true);
	});

	it("is false for a rectangle beside the box", () => {
		expect(rectsOverlap({ x: 40, y: 10, w: 5, h: 5 }, box)).toBe(false);
		expect(rectsOverlap({ x: 10, y: 40, w: 5, h: 5 }, box)).toBe(false);
	});

	it("is false when the edges only touch", () => {
		expect(rectsOverlap({ x: 30, y: 10, w: 5, h: 5 }, box)).toBe(false);
	});
});

describe("edgeScrollStep", () => {
	const box = { top: 100, bottom: 500 };

	it("is zero away from the edges", () => {
		expect(edgeScrollStep(300, box, 70, 18)).toBe(0);
	});

	it("scrolls up near the top edge and down near the bottom edge", () => {
		expect(edgeScrollStep(110, box, 70, 18)).toBeLessThan(0);
		expect(edgeScrollStep(490, box, 70, 18)).toBeGreaterThan(0);
	});

	it("is faster the closer the pointer is to the edge, and never more than the maximum", () => {
		const near = Math.abs(edgeScrollStep(101, box, 70, 18));
		const far = Math.abs(edgeScrollStep(160, box, 70, 18));
		expect(near).toBeGreaterThan(far);
		expect(near).toBeLessThanOrEqual(18);
	});
});

describe("boxBetween", () => {
	const bounds = { x: 0, y: 0, w: 100, h: 100 };

	it("is the box between the two points, whichever way they are dragged", () => {
		expect(boxBetween({ x: 10, y: 20 }, { x: 40, y: 60 }, bounds)).toEqual({
			x: 10,
			y: 20,
			w: 30,
			h: 40
		});
		expect(boxBetween({ x: 40, y: 60 }, { x: 10, y: 20 }, bounds)).toEqual({
			x: 10,
			y: 20,
			w: 30,
			h: 40
		});
	});

	it("is clipped to the bounds", () => {
		expect(boxBetween({ x: -20, y: 50 }, { x: 150, y: 120 }, bounds)).toEqual({
			x: 0,
			y: 50,
			w: 100,
			h: 50
		});
	});

	it("has no size when the points are outside the bounds on the same side", () => {
		const box = boxBetween({ x: 150, y: 10 }, { x: 160, y: 20 }, bounds);
		expect(box.w).toBe(0);
	});
});
