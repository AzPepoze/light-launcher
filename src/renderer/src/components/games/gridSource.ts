// ============================
// Types
// ============================

/** Where a grid gets its items. Items load on demand, so the grid asks for a range before it draws it. */
export interface GridSource<T> {
	total: number;
	/** The item at an index, or null while it is still loading. */
	itemAt(index: number): T | null;
	/** Called with the range about to be drawn, so the owner can load it. */
	requestRange?(start: number, end: number): void;
	/** Called with the range just past the drawn rows, so covers can load before the user scrolls there. */
	prefetch?(start: number, end: number): void;
}

/** A group of items drawn under one header. Items run on across sections in order. */
export interface GridSection {
	key: string;
	count: number;
	/** Height of this section's header. Defaults to the grid's header height. */
	headerPx?: number;
}

/** What a card snippet gets about its selection. */
export interface GridCardState {
	selected: boolean;
	/** True when the grid is in selection mode, so a click selects instead of opening. */
	selectable: boolean;
	/** Applies a click or key press to the selection, with the modifiers it carries. */
	select: (event: MouseEvent | KeyboardEvent) => void;
}

// ============================
// Helpers
// ============================

/** A source for items already in memory. */
export function arraySource<T>(items: readonly T[]): GridSource<T> {
	return {
		total: items.length,
		itemAt: (index) => items[index] ?? null
	};
}
