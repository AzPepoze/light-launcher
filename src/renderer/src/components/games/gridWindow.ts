import { clamp } from "@lib/math";

// ============================
// Config
// ============================

/** Gap between columns. Covers form a dense wall. */
export const COLUMN_GAP_PX = 12;
/** Space under each row. The grid draws it inside the row, so rows stay exactly rowHeight. */
export const ROW_GAP_PX = 12;
/** Height of one list row, without the gap under it. */
export const LIST_ROW_PX = 64;
/** Most tiles in the DOM at once. The rest of the list is spacer height. */
export const MAX_RENDERED_TILES = 240;
/** Rows drawn above and below the visible rows, and loaded past the drawn ones. */
export const OVERSCAN_ROWS = 3;

// ============================
// Types
// ============================

export interface GridLayout {
	columns: number;
	tileWidth: number;
	/** Height of one row, including the gap under it. */
	rowHeight: number;
}

export interface GridWindow {
	/** First item index to render. */
	start: number;
	/** Index after the last item to render. */
	end: number;
	topSpacer: number;
	bottomSpacer: number;
}

export interface WindowInput {
	total: number;
	layout: GridLayout;
	/** Top of the visible area, measured from the top of the grid. */
	scrollTop: number;
	viewportHeight: number;
}

/** One section that is drawn: its index, the items to render in it, and the spacers inside its grid. */
export interface SectionSlice extends GridWindow {
	section: number;
}

export interface SectionWindow {
	/** Height above the first drawn section. */
	topSpacer: number;
	/** Height below the last drawn section. */
	bottomSpacer: number;
	slices: SectionSlice[];
}

/** The size of one section: its item count, and the height of its header row. */
export interface SectionSize {
	count: number;
	/** Zero for no header. */
	headerPx: number;
}

export interface SectionWindowInput {
	/** Sections in order. Item indexes run on across sections. */
	sizes: readonly SectionSize[];
	layout: GridLayout;
	/** Height of the body of a section with no items, such as an empty-state box. */
	emptyPx: number;
	/** Space after each section. */
	gapPx: number;
	scrollTop: number;
	viewportHeight: number;
}

interface SectionSpan {
	index: number;
	/** Top of the section, including its header. */
	top: number;
	height: number;
	headerPx: number;
	/** Index of the section's first item. */
	start: number;
	count: number;
}

const NOTHING: GridWindow = { start: 0, end: 0, topSpacer: 0, bottomSpacer: 0 };

// ============================
// Helpers
// ============================

/** Columns and row height for a grid of this width, cover ratio (width / height) and minimum column width. */
export function gridLayout(width: number, ratio: number, minColumnPx: number): GridLayout {
	const columns = Math.max(1, Math.floor((width + COLUMN_GAP_PX) / (minColumnPx + COLUMN_GAP_PX)));
	const tileWidth = Math.max(0, (width - (columns - 1) * COLUMN_GAP_PX) / columns);
	const rowHeight = tileWidth / ratio + ROW_GAP_PX;
	return { columns, tileWidth, rowHeight };
}

/** One full-width column with a fixed row height, for list rows. */
export function listLayout(width: number, rowPx = LIST_ROW_PX): GridLayout {
	return { columns: 1, tileWidth: Math.max(0, width), rowHeight: rowPx + ROW_GAP_PX };
}

/** Rows needed for the items. The last row may be partly filled. */
export function rowCount(total: number, columns: number): number {
	return Math.ceil(total / columns);
}

/** The items to render for the visible area, plus the spacers that keep the scroll height right. */
export function gridWindow(input: WindowInput): GridWindow {
	const { total, layout } = input;
	const rows = rowCount(total, layout.columns);
	if (rows === 0) return NOTHING;

	const firstVisibleRow = clamp(Math.floor(input.scrollTop / layout.rowHeight), 0, rows - 1);
	const visibleRows = Math.ceil(input.viewportHeight / layout.rowHeight) + 1;
	const maxRows = Math.max(1, Math.floor(MAX_RENDERED_TILES / layout.columns));
	const renderedRows = Math.min(visibleRows + 2 * OVERSCAN_ROWS, maxRows);

	const firstRow = clamp(firstVisibleRow - OVERSCAN_ROWS, 0, rows - 1);
	const endRow = Math.min(rows, firstRow + renderedRows);
	return {
		start: firstRow * layout.columns,
		end: Math.min(total, endRow * layout.columns),
		topSpacer: firstRow * layout.rowHeight,
		bottomSpacer: (rows - endRow) * layout.rowHeight
	};
}

/** Where each section starts, its height and its first item index. */
function sectionSpans(input: SectionWindowInput): SectionSpan[] {
	const { sizes, layout, emptyPx, gapPx } = input;
	const spans: SectionSpan[] = [];
	let top = 0;
	let start = 0;
	sizes.forEach(({ count, headerPx }, index) => {
		const body = count === 0 ? emptyPx : rowCount(count, layout.columns) * layout.rowHeight;
		const height = headerPx + body + gapPx;
		spans.push({ index, top, height, headerPx, start, count });
		top += height;
		start += count;
	});
	return spans;
}

/**
 * The sections and items to draw for the visible area. Sections are stacked, each with its header
 * on top. Only sections near the view are drawn; each one is windowed on its own.
 */
export function sectionWindow(input: SectionWindowInput): SectionWindow {
	const { layout, viewportHeight } = input;
	const spans = sectionSpans(input);
	const totalHeight = spans.reduce((sum, span) => sum + span.height, 0);
	if (totalHeight === 0) return { topSpacer: 0, bottomSpacer: 0, slices: [] };

	const scrollTop = clamp(input.scrollTop, 0, totalHeight - 1);
	const overscanPx = OVERSCAN_ROWS * layout.rowHeight;
	const from = scrollTop - overscanPx;
	const to = scrollTop + viewportHeight + overscanPx;

	const slices: SectionSlice[] = [];
	let topSpacer = 0;
	let drawnBottom = 0;
	for (const span of spans) {
		const bottom = span.top + span.height;
		if (bottom < from || span.top > to) continue;
		if (slices.length === 0) topSpacer = span.top;
		const local = gridWindow({
			total: span.count,
			layout,
			scrollTop: scrollTop - span.top - span.headerPx,
			viewportHeight
		});
		slices.push({
			section: span.index,
			start: span.start + local.start,
			end: span.start + local.end,
			topSpacer: local.topSpacer,
			bottomSpacer: local.bottomSpacer
		});
		drawnBottom = bottom;
	}
	return { topSpacer, bottomSpacer: totalHeight - drawnBottom, slices };
}

/** The item indexes inside a window, in order. */
export function indexesIn(window: Pick<GridWindow, "start" | "end">): number[] {
	return Array.from(
		{ length: Math.max(0, window.end - window.start) },
		(_, offset) => window.start + offset
	);
}

/** The items just past a drawn range that are worth loading ahead: one overscan band deep. */
export function aheadRange(
	end: number,
	total: number,
	columns: number
): { start: number; end: number } {
	return { start: end, end: Math.min(total, end + OVERSCAN_ROWS * columns) };
}
