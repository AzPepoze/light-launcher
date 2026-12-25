export interface TabItem {
	id: string;
	label: string;
	icon?: string;
	/** Shown beside the label when above zero. */
	badge?: number;
	/** A small status dot after the label. */
	dot?: TabDotTone;
	/** Tooltip text on hover or focus. */
	hint?: string;
	/** Icon only: the label becomes the tooltip and the accessible name. */
	iconOnly?: boolean;
}

export type TabDotTone = "success" | "warning" | "muted";

export type TabOrientation = "horizontal" | "vertical";

export type TabVariant = "pill" | "underline" | "rail";

export type TabStep = "next" | "previous" | "first" | "last";

const KEY_STEPS: Record<TabOrientation, Map<string, TabStep>> = {
	horizontal: new Map([
		["ArrowRight", "next"],
		["ArrowLeft", "previous"],
		["Home", "first"],
		["End", "last"]
	]),
	vertical: new Map([
		["ArrowDown", "next"],
		["ArrowUp", "previous"],
		["Home", "first"],
		["End", "last"]
	])
};

/** The step a key takes through a tab strip, or null when the key does nothing for that orientation. */
export function stepForKey(key: string, orientation: TabOrientation): TabStep | null {
	return KEY_STEPS[orientation].get(key) ?? null;
}

const LAST = (ids: string[]) => ids.length - 1;

/** The tab id that a key moves to, or null when the key does nothing for tabs. */
export function nextTabId(
	ids: string[],
	current: string,
	key: string,
	orientation: TabOrientation = "horizontal"
): string | null {
	const step = stepForKey(key, orientation);
	if (step === null || ids.length === 0) return null;
	const index = Math.max(0, ids.indexOf(current));
	switch (step) {
		case "next":
			return ids[index === LAST(ids) ? 0 : index + 1];
		case "previous":
			return ids[index === 0 ? LAST(ids) : index - 1];
		case "first":
			return ids[0];
		case "last":
			return ids[LAST(ids)];
	}
}

/** Which way tab content slides: -1 from the left, 1 from the right, 0 no slide. */
export type SlideDirection = -1 | 0 | 1;

/** Slide direction from one tab to another, by their order in the strip. */
export function slideDirection(tabIds: string[], from: string, to: string): SlideDirection {
	const fromIndex = tabIds.indexOf(from);
	const toIndex = tabIds.indexOf(to);
	if (fromIndex === -1 || toIndex === -1 || fromIndex === toIndex) return 0;
	return toIndex > fromIndex ? 1 : -1;
}

/** Thickness of the underline variant's bar. */
const UNDERLINE_PX = 2;

export interface TabBox {
	left: number;
	top: number;
	width: number;
	height: number;
}

/**
 * Where the sliding indicator sits over a tab. Pill and rail cover the whole tab box.
 * Underline keeps only a bar on the bottom edge (horizontal) or the left edge (vertical).
 */
export function indicatorBox(
	box: TabBox,
	variant: TabVariant,
	orientation: TabOrientation = "horizontal"
): TabBox {
	if (variant !== "underline") return box;
	if (orientation === "vertical") {
		return { left: box.left, top: box.top, width: UNDERLINE_PX, height: box.height };
	}
	return {
		left: box.left,
		top: box.top + box.height - UNDERLINE_PX,
		width: box.width,
		height: UNDERLINE_PX
	};
}

/**
 * Inline style that moves and sizes the indicator.
 * Vertical moves on Y only: the strip is a column, so the tabs share one left edge.
 */
export function indicatorStyle(box: TabBox, orientation: TabOrientation = "horizontal"): string {
	if (orientation === "vertical") {
		return `transform: translateY(${box.top}px); left: ${box.left}px; width: ${box.width}px; height: ${box.height}px;`;
	}
	return `transform: translate(${box.left}px, ${box.top}px); width: ${box.width}px; height: ${box.height}px;`;
}

/** Motion of tab content: how far it travels, how long it takes, and its curve. */
export const TAB_MOTION = {
	/** Distance the entering content starts from, in px, on the side it slides from. */
	offsetPx: 24,
	/** Time the entering content takes to settle. */
	inMs: 220,
	/** Time the leaving content takes to fade out. */
	outMs: 120,
	/** Same curve as Svelte's cubicOut, for the Web Animations API. */
	easing: "cubic-bezier(0.33, 1, 0.68, 1)"
} as const;

/** A kept-mounted tab panel plays its entrance only when it becomes active. */
export function shouldPlayEnter(wasActive: boolean, active: boolean, reduced: boolean): boolean {
	return !reduced && !wasActive && active;
}
