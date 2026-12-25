import { describe, expect, it } from "vitest";
import {
	MAX_RENDERED_TILES,
	ROW_GAP_PX,
	aheadRange,
	gridLayout,
	gridWindow,
	indexesIn,
	listLayout,
	rowCount,
	sectionWindow,
	type GridLayout
} from "./gridWindow";

/** A 3:4 cover with 140 px columns, the same as the default card size before the setting. */
const POSTER = { ratio: 3 / 4, minColumnPx: 140 };
const WIDE = { ratio: 16 / 9, minColumnPx: 240 };
const SQUARE = { ratio: 1, minColumnPx: 140 };

/** A 1000 px wide poster grid: six columns of 155 px. */
const WIDE_POSTER = gridLayout(1000, POSTER.ratio, POSTER.minColumnPx);

function windowAt(total: number, layout: GridLayout, scrollTop: number, viewportHeight: number) {
	return gridWindow({ total, layout, scrollTop, viewportHeight });
}

describe("gridLayout", () => {
	it("fits as many columns as the minimum width allows", () => {
		expect(WIDE_POSTER.columns).toBe(6);
		// Six columns share the width minus five 12 px gaps.
		expect(WIDE_POSTER.tileWidth).toBeCloseTo(940 / 6);
	});

	it("uses one column on a narrow grid", () => {
		expect(gridLayout(100, POSTER.ratio, POSTER.minColumnPx).columns).toBe(1);
	});

	it("uses the cover ratio for the row height", () => {
		const wide = gridLayout(1000, WIDE.ratio, WIDE.minColumnPx);
		expect(wide.columns).toBe(4);
		// Four 241 px covers at 16:9 are 135.6 px high; the tile is the cover, then 12 px of gap.
		expect(wide.rowHeight).toBeCloseTo(147.5625);
	});

	it("makes each row the cover height plus the row gap, so rows never drift", () => {
		const layout = gridLayout(1000, POSTER.ratio, POSTER.minColumnPx);
		const coverHeight = layout.tileWidth / POSTER.ratio;
		expect(layout.rowHeight).toBeCloseTo(coverHeight + ROW_GAP_PX);
	});

	it("uses the minimum column width from the card size setting", () => {
		expect(gridLayout(1000, SQUARE.ratio, 260).columns).toBe(3);
		expect(gridLayout(1000, SQUARE.ratio, 100).columns).toBe(9);
	});

	it("changes the layout when the width changes", () => {
		expect(gridLayout(400, POSTER.ratio, POSTER.minColumnPx).columns).toBe(2);
		expect(gridLayout(1400, POSTER.ratio, POSTER.minColumnPx).columns).toBe(9);
	});
});

describe("rowCount", () => {
	it("rounds a partly filled last row up", () => {
		expect(rowCount(7, 3)).toBe(3);
	});

	it("is zero for an empty list", () => {
		expect(rowCount(0, 3)).toBe(0);
	});
});

describe("gridWindow", () => {
	it("renders nothing for an empty list and has no spacers", () => {
		expect(windowAt(0, WIDE_POSTER, 0, 900)).toEqual({
			start: 0,
			end: 0,
			topSpacer: 0,
			bottomSpacer: 0
		});
	});

	it("renders a single page in full when it fits the view", () => {
		const result = windowAt(40, WIDE_POSTER, 0, 2000);
		expect(result.start).toBe(0);
		expect(result.end).toBe(40);
		expect(result.bottomSpacer).toBe(0);
	});

	it("renders only the rows near the top of the view", () => {
		const result = windowAt(50_000, WIDE_POSTER, 0, 900);
		expect(result.start).toBe(0);
		expect(result.end).toBeLessThan(MAX_RENDERED_TILES);
		expect(result.topSpacer).toBe(0);
	});

	it("renders more rows when the view is taller, from the same first row", () => {
		const short = windowAt(50_000, WIDE_POSTER, 3000, 400);
		const tall = windowAt(50_000, WIDE_POSTER, 3000, 1600);
		expect(tall.end - tall.start).toBeGreaterThan(short.end - short.start);
		expect(tall.start).toBe(short.start);
	});

	it("re-lays out a narrower grid with fewer columns and starts on a row edge", () => {
		const narrow = gridLayout(400, POSTER.ratio, POSTER.minColumnPx);
		const result = windowAt(50_000, narrow, 2000, 900);
		expect(result.start % narrow.columns).toBe(0);
	});

	it("jumps straight to a far scroll position without rendering the rows in between", () => {
		const result = windowAt(50_000, WIDE_POSTER, 1_000_000, 900);
		expect(result.start).toBeGreaterThan(0);
		expect(result.end - result.start).toBeLessThanOrEqual(MAX_RENDERED_TILES);
		expect(result.topSpacer).toBeGreaterThan(900_000);
	});

	it("ends a partly filled last row at the last item, not at the row edge", () => {
		const layout = gridLayout(1000, POSTER.ratio, POSTER.minColumnPx);
		const result = windowAt(7, { ...layout, columns: 3 }, 0, 2000);
		expect(result.end).toBe(7);
	});

	it("keeps the spacers and the rendered rows equal to the full height", () => {
		const total = 1234;
		const result = windowAt(total, WIDE_POSTER, 9000, 800);
		const rendered = rowCount(result.end - result.start, WIDE_POSTER.columns);
		const fullHeight = rowCount(total, WIDE_POSTER.columns) * WIDE_POSTER.rowHeight;
		const drawn = result.topSpacer + rendered * WIDE_POSTER.rowHeight + result.bottomSpacer;
		expect(drawn).toBeCloseTo(fullHeight);
	});

	it("never renders more than the tile cap for a 50,000 item section", () => {
		const widths = [200, 800, 1400, 2400];
		const viewports = [0, 900, 3000];
		const scrolls = [0, 1000, 250_000, 2_000_000, 9_000_000];
		for (const width of widths) {
			for (const card of [POSTER, WIDE, SQUARE]) {
				const layout = gridLayout(width, card.ratio, card.minColumnPx);
				for (const viewportHeight of viewports) {
					for (const scrollTop of scrolls) {
						const result = gridWindow({
							total: 50_000,
							layout,
							scrollTop,
							viewportHeight
						});
						expect(result.end - result.start).toBeLessThanOrEqual(MAX_RENDERED_TILES);
					}
				}
			}
		}
	});
});

describe("indexesIn", () => {
	it("lists the indexes from start up to end, not including end", () => {
		expect(indexesIn({ start: 6, end: 9 })).toEqual([6, 7, 8]);
	});

	it("is empty for an empty window", () => {
		expect(indexesIn({ start: 0, end: 0 })).toEqual([]);
	});
});

describe("listLayout", () => {
	it("uses one full-width column with the row height and the row gap", () => {
		const layout = listLayout(800, 64);
		expect(layout.columns).toBe(1);
		expect(layout.tileWidth).toBe(800);
		expect(layout.rowHeight).toBe(64 + ROW_GAP_PX);
	});
});

describe("aheadRange", () => {
	it("is the band of items just past the drawn end, one overscan band deep", () => {
		expect(aheadRange(40, 1000, 4)).toEqual({ start: 40, end: 40 + 3 * 4 });
	});

	it("stops at the end of the list", () => {
		expect(aheadRange(30, 33, 4)).toEqual({ start: 30, end: 33 });
	});
});

describe("sectionWindow", () => {
	const LIST = listLayout(800, 64);
	const HEADER = 40;
	const sizesOf = (counts: number[], headerPx: number) =>
		counts.map((count) => ({ count, headerPx }));

	it("draws nothing and has no spacers for no sections", () => {
		expect(
			sectionWindow({
				sizes: sizesOf([], HEADER),
				emptyPx: 0,
				gapPx: 0,
				layout: LIST,
				scrollTop: 0,
				viewportHeight: 900
			})
		).toEqual({ topSpacer: 0, bottomSpacer: 0, slices: [] });
	});

	it("draws one section the same as the flat window when there are no headers", () => {
		const layout = WIDE_POSTER;
		const flat = gridWindow({ total: 500, layout, scrollTop: 4000, viewportHeight: 900 });
		const result = sectionWindow({
			sizes: sizesOf([500], 0),
			emptyPx: 0,
			gapPx: 0,
			layout,
			scrollTop: 4000,
			viewportHeight: 900
		});
		expect(result.slices).toHaveLength(1);
		expect(result.slices[0]).toEqual({ section: 0, ...flat });
		expect(result.topSpacer).toBe(0);
		expect(result.bottomSpacer).toBe(0);
	});

	it("skips sections far below the view and keeps the spacer height right", () => {
		const counts = [10, 10, 10, 10, 10];
		const sectionHeight = HEADER + 10 * LIST.rowHeight;
		const result = sectionWindow({
			sizes: sizesOf(counts, HEADER),
			emptyPx: 0,
			gapPx: 0,
			layout: LIST,
			scrollTop: 0,
			viewportHeight: 300
		});
		expect(result.slices.map((slice) => slice.section)).toEqual([0]);
		expect(result.bottomSpacer).toBeCloseTo(4 * sectionHeight);
	});

	it("draws the section under the scroll position with its header height above it", () => {
		const counts = [5, 5, 5, 5, 5];
		const sectionHeight = HEADER + 5 * LIST.rowHeight;
		const result = sectionWindow({
			sizes: sizesOf(counts, HEADER),
			emptyPx: 0,
			gapPx: 0,
			layout: LIST,
			scrollTop: 2 * sectionHeight + 10,
			viewportHeight: 200
		});
		expect(result.slices[0].section).toBe(1);
		expect(result.topSpacer).toBeCloseTo(sectionHeight);
	});

	it("numbers the items across sections with the section's first index", () => {
		const result = sectionWindow({
			sizes: sizesOf([3, 4], HEADER),
			emptyPx: 0,
			gapPx: 0,
			layout: LIST,
			scrollTop: 0,
			viewportHeight: 900
		});
		const second = result.slices.find((slice) => slice.section === 1);
		expect(second?.start).toBe(3);
		expect(second?.end).toBe(7);
	});

	it("keeps empty sections as headers with no items", () => {
		const result = sectionWindow({
			sizes: sizesOf([0, 2], HEADER),
			emptyPx: 0,
			gapPx: 0,
			layout: LIST,
			scrollTop: 0,
			viewportHeight: 900
		});
		const empty = result.slices.find((slice) => slice.section === 0);
		expect(empty && empty.end - empty.start).toBe(0);
	});

	it("adds the drawn heights to the spacers to give the full height", () => {
		const counts = [120, 7, 300, 0, 45];
		const total = counts.reduce(
			(sum, count) => sum + HEADER + rowCount(count, 1) * LIST.rowHeight,
			0
		);
		const result = sectionWindow({
			sizes: sizesOf(counts, HEADER),
			emptyPx: 0,
			gapPx: 0,
			layout: LIST,
			scrollTop: 2000,
			viewportHeight: 700
		});
		const drawn = result.slices.reduce((sum, slice) => {
			const rows = rowCount(slice.end - slice.start, 1);
			return sum + HEADER + slice.topSpacer + rows * LIST.rowHeight + slice.bottomSpacer;
		}, 0);
		expect(result.topSpacer + drawn + result.bottomSpacer).toBeCloseTo(total);
	});

	it("caps the drawn tiles of each section", () => {
		const result = sectionWindow({
			sizes: sizesOf([50_000, 50_000], HEADER),
			emptyPx: 0,
			gapPx: 0,
			layout: WIDE_POSTER,
			scrollTop: 1_000_000,
			viewportHeight: 900
		});
		for (const slice of result.slices) {
			expect(slice.end - slice.start).toBeLessThanOrEqual(MAX_RENDERED_TILES);
		}
	});

	it("gives an empty section the empty height instead of rows", () => {
		const result = sectionWindow({
			sizes: [
				{ count: 0, headerPx: HEADER },
				{ count: 2, headerPx: HEADER }
			],
			emptyPx: 200,
			gapPx: 0,
			layout: LIST,
			scrollTop: 0,
			viewportHeight: 900
		});
		const second = result.slices.find((slice) => slice.section === 1);
		expect(second?.topSpacer).toBe(0);
		expect(result.topSpacer).toBe(0);
		expect(result.bottomSpacer).toBe(0);
	});

	it("adds the gap after each section to its height", () => {
		const gap = 32;
		const sectionHeight = HEADER + LIST.rowHeight + gap;
		const result = sectionWindow({
			sizes: Array.from({ length: 5 }, () => ({ count: 1, headerPx: HEADER })),
			emptyPx: 0,
			gapPx: gap,
			layout: LIST,
			scrollTop: 0,
			viewportHeight: 10
		});
		expect(result.slices.map((slice) => slice.section)).toEqual([0, 1]);
		expect(result.bottomSpacer).toBeCloseTo(3 * sectionHeight);
	});

	it("uses each section's own header height", () => {
		const sizes = [
			{ count: 5, headerPx: 64 },
			{ count: 5, headerPx: 40 }
		];
		const first = 64 + 5 * LIST.rowHeight;
		const result = sectionWindow({
			sizes,
			emptyPx: 0,
			gapPx: 0,
			layout: LIST,
			scrollTop: first + 1000,
			viewportHeight: 200
		});
		expect(result.topSpacer).toBeCloseTo(first);
	});
});
