// ============================
// Types
// ============================

/** The selected card keys, and the index of the last card clicked, which a shift click starts from. */
export interface GridSelection {
	keys: ReadonlySet<string>;
	anchor: number | null;
}

export interface ClickModifiers {
	shift: boolean;
	ctrl: boolean;
}

export interface Click {
	index: number;
	key: string;
}

export interface Rect {
	x: number;
	y: number;
	w: number;
	h: number;
}

// ============================
// Helpers
// ============================

export function emptySelection(): GridSelection {
	return { keys: new Set(), anchor: null };
}

function keysBetween(from: number, to: number, keyAt: (index: number) => string | null): string[] {
	const low = Math.min(from, to);
	const high = Math.max(from, to);
	const keys: string[] = [];
	for (let index = low; index <= high; index++) {
		const key = keyAt(index);
		if (key !== null) keys.push(key);
	}
	return keys;
}

// ============================
// Main logic
// ============================

/**
 * The selection after a click on one card. Ctrl only adds the card. Shift selects, or clears when
 * the anchor is not selected, every card from the anchor to this one. A plain click toggles the card.
 * The clicked card becomes the anchor.
 */
export function clickSelection(
	state: GridSelection,
	click: Click,
	modifiers: ClickModifiers,
	keyAt: (index: number) => string | null
): GridSelection {
	const keys = new Set(state.keys);
	if (modifiers.ctrl && !modifiers.shift) {
		keys.add(click.key);
		return { keys, anchor: click.index };
	}
	if (modifiers.shift && state.anchor !== null) {
		const anchorKey = keyAt(state.anchor);
		const shouldSelect = anchorKey !== null && state.keys.has(anchorKey);
		for (const key of keysBetween(state.anchor, click.index, keyAt)) {
			if (shouldSelect) keys.add(key);
			else keys.delete(key);
		}
		return { keys, anchor: click.index };
	}
	if (keys.has(click.key)) keys.delete(click.key);
	else keys.add(click.key);
	return { keys, anchor: click.index };
}

/** The selection after a marquee drag: the cards under it, added to the selection or replacing it. */
export function marqueeSelection(
	state: GridSelection,
	hits: readonly string[],
	additive: boolean
): GridSelection {
	const base = additive ? state.keys : [];
	return { keys: new Set([...base, ...hits]), anchor: state.anchor };
}

/** Every key from index 0 to total, for select all. */
export function allKeys(total: number, keyAt: (index: number) => string | null): string[] {
	const keys: string[] = [];
	for (let index = 0; index < total; index++) {
		const key = keyAt(index);
		if (key !== null) keys.push(key);
	}
	return keys;
}

/** True when two rectangles overlap. Touching edges do not count. */
export function rectsOverlap(a: Rect, b: Rect): boolean {
	return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** The box between two points, clipped to the bounds. */
export function boxBetween(
	a: { x: number; y: number },
	b: { x: number; y: number },
	bounds: Rect
): Rect {
	const x1 = Math.max(Math.min(a.x, b.x), bounds.x);
	const x2 = Math.min(Math.max(a.x, b.x), bounds.x + bounds.w);
	const y1 = Math.max(Math.min(a.y, b.y), bounds.y);
	const y2 = Math.min(Math.max(a.y, b.y), bounds.y + bounds.h);
	return { x: x1, y: y1, w: Math.max(0, x2 - x1), h: Math.max(0, y2 - y1) };
}

/**
 * How far to scroll for a pointer near the top or bottom edge of a box while dragging.
 * Zero away from the edges. Closer to the edge is faster, up to maxPx.
 */
export function edgeScrollStep(
	pointerY: number,
	box: { top: number; bottom: number },
	edgePx: number,
	maxPx: number
): number {
	if (pointerY < box.top + edgePx) {
		return -maxPx * Math.min(1, (box.top + edgePx - pointerY) / edgePx);
	}
	if (pointerY > box.bottom - edgePx) {
		return maxPx * Math.min(1, (pointerY - (box.bottom - edgePx)) / edgePx);
	}
	return 0;
}
