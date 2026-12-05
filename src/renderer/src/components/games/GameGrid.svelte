<script lang="ts" generics="T, S extends GridSection = GridSection">
	import { onMount, type Snippet } from "svelte";
	import { aheadRange, COLUMN_GAP_PX, gridLayout, indexesIn, listLayout, ROW_GAP_PX, sectionWindow } from "./gridWindow";
	import type { GridCardState, GridSection, GridSource } from "./gridSource";
	import {
		allKeys,
		boxBetween,
		clickSelection,
		edgeScrollStep,
		emptySelection,
		marqueeSelection,
		rectsOverlap,
		type GridSelection,
		type Rect
	} from "./gridSelection";
	import SelectionRect from "./SelectionRect.svelte";

	// ============================
	// Config
	// ============================

	/** Default height of a section's header row. Keep it in step with the .section-header height in the styles. */
	const SECTION_HEADER_PX = 40;
	/** Pointer movement before a press becomes a marquee drag. */
	const DRAG_THRESHOLD_PX = 5;
	/** Distance from the scroller's top or bottom edge where a drag scrolls. */
	const EDGE_SCROLL_PX = 70;
	const EDGE_SCROLL_MAX_PX = 18;
	/** A click right after a marquee drag is swallowed, so it does not toggle a card. */
	const SWALLOW_CLICK_MS = 500;

	let {
		source,
		keyOf,
		layout: layoutKind = "grid",
		ratio = 1,
		minColumnPx = 140,
		sections,
		headerPx = SECTION_HEADER_PX,
		emptyPx = 0,
		gapPx = 0,
		selection = $bindable(null),
		disabled = false,
		onEscape,
		card,
		sectionHeader,
		empty
	}: {
		source: GridSource<T>;
		/** The selection key of an item. Used by selection and by the marquee. */
		keyOf: (item: T) => string;
		layout?: "grid" | "list";
		/** Width divided by height of a grid cover. */
		ratio?: number;
		/** Smallest width of one grid column, from the card size setting. */
		minColumnPx?: number;
		/** Groups of items, each under a header. Without it the items form one group. */
		sections?: S[];
		/** Header height of a section that does not set its own. Used only with sectionHeader. */
		headerPx?: number;
		/** Height of a section with no items, when it has an empty state. */
		emptyPx?: number;
		/** Space after each section. */
		gapPx?: number;
		/** The selection, or null when the grid is not in selection mode. Click, Ctrl+A, marquee and Esc update it. */
		selection?: GridSelection | null;
		/** Turns off the keyboard shortcuts and the marquee, such as while a dialog is open. */
		disabled?: boolean;
		/** Runs on Esc instead of clearing the selection. */
		onEscape?: () => void;
		/** Draws one card. Item is null while it loads. */
		card: Snippet<[T | null, number, GridCardState]>;
		/** Draws a section's header. */
		sectionHeader?: Snippet<[S, number]>;
		/** Draws a section that has no items. */
		empty?: Snippet<[S, number]>;
	} = $props();

	// ============================
	// State
	// ============================

	let gridEl = $state<HTMLElement>();
	let width = $state(0);
	let viewportHeight = $state(0);
	/** How far the visible area has moved past the top of the grid. */
	let scrolledPast = $state(0);
	let frame = 0;
	let marquee = $state<Rect | null>(null);
	let suppressClicksUntil = 0;

	// ============================
	// Derived layout
	// ============================

	const total = $derived(source.total);
	const layout = $derived(layoutKind === "list" ? listLayout(width) : gridLayout(width, ratio, minColumnPx));
	const groups = $derived((sections ?? [{ key: "", count: total }]) as S[]);
	const sizes = $derived(
		groups.map((group) => ({
			count: group.count,
			headerPx: sectionHeader ? (group.headerPx ?? headerPx) : 0
		}))
	);
	const windowed = $derived(
		sectionWindow({ sizes, layout, emptyPx, gapPx, scrollTop: scrolledPast, viewportHeight })
	);
	const drawnStart = $derived(windowed.slices[0]?.start ?? 0);
	const drawnEnd = $derived(windowed.slices[windowed.slices.length - 1]?.end ?? 0);

	// Keeps the items about to be drawn loaded. Runs again when the query resets the pages.
	$effect(() => {
		source.requestRange?.(drawnStart, drawnEnd);
	});

	// Lets the owner load the rows just past the drawn ones, such as their covers.
	$effect(() => {
		const ahead = aheadRange(drawnEnd, total, layout.columns);
		source.prefetch?.(ahead.start, ahead.end);
	});

	// ============================
	// Helpers
	// ============================

	function keyAt(index: number): string | null {
		const item = source.itemAt(index);
		return item === null ? null : keyOf(item);
	}

	function cardState(item: T | null, index: number): GridCardState {
		const key = item === null ? null : keyOf(item);
		return {
			selected: key !== null && selection !== null && selection.keys.has(key),
			selectable: selection !== null,
			select: (event) => {
				if (selection === null || key === null) return;
				selection = clickSelection(
					selection,
					{ index, key },
					{ shift: event.shiftKey, ctrl: event.ctrlKey || event.metaKey },
					keyAt
				);
			}
		};
	}

	/** The nearest ancestor that scrolls. Null when the page itself scrolls. */
	function findScrollParent(element: HTMLElement): HTMLElement | null {
		for (let node = element.parentElement; node; node = node.parentElement) {
			const overflow = getComputedStyle(node).overflowY;
			if (overflow === "auto" || overflow === "scroll") return node;
		}
		return null;
	}

	function visibleTop(scroller: HTMLElement | null): number {
		return scroller ? scroller.getBoundingClientRect().top : 0;
	}

	function visibleHeight(scroller: HTMLElement | null): number {
		return scroller ? scroller.clientHeight : window.innerHeight;
	}

	/** Reads the position once per frame. Scroll events only ask for a frame. */
	function measure(scroller: HTMLElement | null) {
		frame = 0;
		if (!gridEl) return;
		scrolledPast = visibleTop(scroller) - gridEl.getBoundingClientRect().top;
		viewportHeight = visibleHeight(scroller);
		width = gridEl.clientWidth;
	}

	function scheduleMeasure(scroller: HTMLElement | null) {
		if (frame === 0) frame = requestAnimationFrame(() => measure(scroller));
	}

	// ============================
	// Marquee selection
	// ============================

	let pressStart: { x: number; y: number; scrollTop: number } | null = null;
	let dragging = false;
	let pointer = { x: 0, y: 0 };
	let dragScroller: HTMLElement | null = null;
	let dragFrame = 0;

	function handlePointerDown(event: PointerEvent) {
		if (selection === null || disabled || event.button !== 0 || !gridEl) return;
		const scroller = findScrollParent(gridEl) ?? document.scrollingElement;
		if (!(scroller instanceof HTMLElement)) return;
		pressStart = { x: event.clientX, y: event.clientY, scrollTop: scroller.scrollTop };
		dragScroller = scroller;
		pointer = { x: event.clientX, y: event.clientY };
		window.addEventListener("pointermove", handlePointerMove);
		window.addEventListener("pointerup", handlePointerUp);
		window.addEventListener("pointercancel", cancelDrag);
	}

	function handlePointerMove(event: PointerEvent) {
		if (!pressStart) return;
		pointer = { x: event.clientX, y: event.clientY };
		if (!dragging) {
			const moved = Math.hypot(pointer.x - pressStart.x, pointer.y - pressStart.y);
			if (moved < DRAG_THRESHOLD_PX) return;
			dragging = true;
			runDragFrame();
		}
	}

	/** Each frame: the marquee follows the pointer and the drag scrolls near the edges. */
	function runDragFrame() {
		if (!dragging || !dragScroller || !pressStart) return;
		const box = dragScroller.getBoundingClientRect();
		const bounds = { x: box.left, y: box.top, w: box.width, h: box.height };
		const scrolled = dragScroller.scrollTop - pressStart.scrollTop;
		const origin = { x: pressStart.x, y: pressStart.y - scrolled };
		marquee = boxBetween(origin, pointer, bounds);
		const step = edgeScrollStep(pointer.y, { top: box.top, bottom: box.bottom }, EDGE_SCROLL_PX, EDGE_SCROLL_MAX_PX);
		if (step !== 0) dragScroller.scrollTop += step;
		dragFrame = requestAnimationFrame(runDragFrame);
	}

	function hitKeys(box: Rect): string[] {
		if (!gridEl) return [];
		const keys: string[] = [];
		for (const element of gridEl.querySelectorAll<HTMLElement>("[data-grid-key]")) {
			const rect = element.getBoundingClientRect();
			if (rect.width === 0 || rect.height === 0) continue;
			const bounds = { x: rect.left, y: rect.top, w: rect.width, h: rect.height };
			if (rectsOverlap(bounds, box) && element.dataset.gridKey) keys.push(element.dataset.gridKey);
		}
		return keys;
	}

	function endDrag() {
		window.removeEventListener("pointermove", handlePointerMove);
		window.removeEventListener("pointerup", handlePointerUp);
		window.removeEventListener("pointercancel", cancelDrag);
		cancelAnimationFrame(dragFrame);
		dragFrame = 0;
		pressStart = null;
		dragScroller = null;
		dragging = false;
		marquee = null;
	}

	function cancelDrag() {
		endDrag();
	}

	function handlePointerUp(event: PointerEvent) {
		const wasDragging = dragging;
		const box = marquee;
		endDrag();
		if (!wasDragging || !box || selection === null) return;
		selection = marqueeSelection(selection, hitKeys(box), event.ctrlKey || event.metaKey);
		suppressClicksUntil = Date.now() + SWALLOW_CLICK_MS;
	}

	function swallowClickAfterDrag(event: MouseEvent) {
		if (Date.now() > suppressClicksUntil) return;
		suppressClicksUntil = 0;
		event.preventDefault();
		event.stopImmediatePropagation();
	}

	// ============================
	// Keyboard
	// ============================

	function handleKeydown(event: KeyboardEvent) {
		if (selection === null || disabled) return;
		const target = event.target as HTMLElement | null;
		if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
		if (event.key === "Escape") {
			if (dragging) cancelDrag();
			else if (onEscape) onEscape();
			else selection = emptySelection();
			event.preventDefault();
			return;
		}
		if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "a") {
			event.preventDefault();
			selection = { keys: new Set(allKeys(total, keyAt)), anchor: null };
		}
	}

	// ============================
	// Lifecycle
	// ============================

	onMount(() => {
		if (!gridEl) return;
		const scroller = findScrollParent(gridEl);
		const target: EventTarget = scroller ?? window;
		const onScroll = () => scheduleMeasure(scroller);
		const resizeObserver = new ResizeObserver(onScroll);

		resizeObserver.observe(gridEl);
		if (scroller) resizeObserver.observe(scroller);
		target.addEventListener("scroll", onScroll, { passive: true });
		window.addEventListener("click", swallowClickAfterDrag, true);
		measure(scroller);

		return () => {
			resizeObserver.disconnect();
			target.removeEventListener("scroll", onScroll);
			window.removeEventListener("click", swallowClickAfterDrag, true);
			endDrag();
			cancelAnimationFrame(frame);
			frame = 0;
		};
	});
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="virtual" bind:this={gridEl} onpointerdown={handlePointerDown} role="presentation">
	<div style:height="{windowed.topSpacer}px" aria-hidden="true"></div>
	{#each windowed.slices as slice (slice.section)}
		{@const group = groups[slice.section]}
		{@const header = sizes[slice.section].headerPx}
		<div class="section" style:padding-bottom="{gapPx}px">
			{#if header > 0 && sectionHeader}
				<div class="section-header" style:height="{header}px">
					{@render sectionHeader(group, slice.section)}
				</div>
			{/if}
			<div style:height="{slice.topSpacer}px" aria-hidden="true"></div>
			{#if group.count === 0 && empty}
				<div class="section-empty" style:height="{emptyPx}px">
					{@render empty(group, slice.section)}
				</div>
			{:else}
			<ul
				class="grid"
				style:grid-template-columns="repeat({layout.columns}, minmax(0, 1fr))"
				style:grid-auto-rows="{layout.rowHeight}px"
				style:column-gap="{COLUMN_GAP_PX}px"
				style:--row-gap="{ROW_GAP_PX}px"
			>
				{#each indexesIn(slice) as index (index)}
					{@const item = source.itemAt(index)}
					<li>{@render card(item, index, cardState(item, index))}</li>
				{/each}
			</ul>
			{/if}
			<div style:height="{slice.bottomSpacer}px" aria-hidden="true"></div>
		</div>
	{/each}
	<div style:height="{windowed.bottomSpacer}px" aria-hidden="true"></div>
</div>

<SelectionRect rect={marquee} />

<style lang="scss">
	.virtual {
		position: relative;
	}

	.section-header {
		position: sticky;
		top: 0;
		z-index: 2;
		display: flex;
		align-items: center;
		box-sizing: border-box;
		background: var(--bg-base);
	}

	.grid {
		display: grid;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	/* Each row is exactly rowHeight tall: the card, then the row gap as padding. */
	li {
		min-width: 0;
		padding-bottom: var(--row-gap);
	}
</style>
