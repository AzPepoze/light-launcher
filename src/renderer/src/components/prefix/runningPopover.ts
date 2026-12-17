export const RUNNING_POPOVER_WIDTH = 240;

const GAP = 8;
const EDGE_MARGIN = 8;

export type PopoverAnchor = { top: number; left: number; right: number };
export type PopoverViewport = { width: number; height: number };
export type PopoverPlacement = { top: number; left: number };

/** Places the popover right of the row, or left of it when it would overflow the viewport. */
export function runningPopoverPlacement(
	anchor: PopoverAnchor,
	popoverHeight: number,
	viewport: PopoverViewport,
): PopoverPlacement {
	const rightSideLeft = anchor.right + GAP;
	const leftSideLeft = anchor.left - GAP - RUNNING_POPOVER_WIDTH;
	const rightSideFits = rightSideLeft + RUNNING_POPOVER_WIDTH <= viewport.width - EDGE_MARGIN;
	const unclampedLeft = rightSideFits ? rightSideLeft : leftSideLeft;
	const left = Math.max(EDGE_MARGIN, unclampedLeft);

	const lowestTop = Math.max(EDGE_MARGIN, viewport.height - EDGE_MARGIN - popoverHeight);
	const top = Math.min(Math.max(anchor.top, EDGE_MARGIN), lowestTop);

	return { top, left };
}
