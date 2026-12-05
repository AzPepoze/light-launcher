<script lang="ts">
	import { onMount } from "svelte";
	import type { Game, SourceCard } from "../../lib/features/types";
	import GameTile from "./GameTile.svelte";
	import { preloadCover } from "../../lib/features/useMedia.svelte";
	import type { LibraryState } from "./libraryState.svelte";
	import type { TransferKind } from "./transferState";
	import { PAGE_SIZE } from "./libraryPager";
	import {
		COLUMN_GAP_PX,
		ROW_GAP_PX,
		aheadRange,
		gridLayout,
		gridWindow,
		indexesIn
	} from "../../components/games/gridWindow";

	let {
		library,
		source,
		ratio,
		minColumnPx,
		card,
		variant,
		transfers,
		blurUntilHover,
		onOpen,
		onContext
	}: {
		library: LibraryState;
		/** The source whose games this grid shows. */
		source: string;
		/** Width divided by height of each cover. */
		ratio: number;
		/** Smallest width of one column, from the card size setting. */
		minColumnPx: number;
		card: SourceCard | null;
		/** The card look: media covers, or the square Home-style frame for local games. */
		variant: "cover" | "home";
		/** The download or install running for each game id. */
		transfers: Map<number, TransferKind>;
		blurUntilHover: boolean;
		onOpen: (game: Game) => void;
		/** Opens a tile's context menu at the pointer. */
		onContext?: (event: MouseEvent, game: Game) => void;
	} = $props();

	let gridEl = $state<HTMLElement>();
	let width = $state(0);
	let viewportHeight = $state(0);
	/** How far the visible area has moved past the top of the grid. */
	let scrolledPast = $state(0);
	let frame = 0;

	const layout = $derived(gridLayout(width, ratio, minColumnPx));
	const total = $derived(library.listOf(source).total ?? PAGE_SIZE);
	const range = $derived(
		gridWindow({ total, layout, scrollTop: scrolledPast, viewportHeight })
	);
	const indexes = $derived(indexesIn(range));
	const ahead = $derived(indexesIn(aheadRange(range.end, total, layout.columns)));

	// Keeps the pages behind the visible rows loaded. Runs again when the query resets the pages.
	$effect(() => {
		library.requestRange(source, range.start, range.end);
	});

	// Downloads the covers of the next rows into the cache, so scrolling down shows them at once.
	$effect(() => {
		for (const index of ahead) {
			const game = library.gameAt(source, index);
			if (game) preloadCover(game);
		}
	});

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

	onMount(() => {
		if (!gridEl) return;
		const scroller = findScrollParent(gridEl);
		const target: EventTarget = scroller ?? window;
		const onScroll = () => scheduleMeasure(scroller);
		const resizeObserver = new ResizeObserver(onScroll);

		resizeObserver.observe(gridEl);
		if (scroller) resizeObserver.observe(scroller);
		target.addEventListener("scroll", onScroll, { passive: true });
		measure(scroller);

		return () => {
			resizeObserver.disconnect();
			target.removeEventListener("scroll", onScroll);
			cancelAnimationFrame(frame);
			frame = 0;
		};
	});
</script>

<div class="virtual" bind:this={gridEl}>
	<div style:height="{range.topSpacer}px" aria-hidden="true"></div>
	<ul
		class="grid"
		style:grid-template-columns="repeat({layout.columns}, minmax(0, 1fr))"
		style:grid-auto-rows="{layout.rowHeight}px"
		style:column-gap="{COLUMN_GAP_PX}px"
		style:--row-gap="{ROW_GAP_PX}px"
	>
		{#each indexes as index (index)}
			{@const game = library.gameAt(source, index)}
			<li>
				{#if game}
					<GameTile
						{game}
						{ratio}
						{card}
						{variant}
						transfer={transfers.get(game.id) ?? null}
						{blurUntilHover}
						{onOpen}
						{onContext}
					/>
				{:else}
					<span
						class="skeleton cover"
						class:home={variant === "home"}
						style:aspect-ratio={ratio}
						aria-hidden="true"
					></span>
				{/if}
			</li>
		{/each}
	</ul>
	<div style:height="{range.bottomSpacer}px" aria-hidden="true"></div>
</div>

<style lang="scss">
	.grid {
		display: grid;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	/* Each row is exactly rowHeight tall: the cover, then the row gap as padding. */
	li {
		min-width: 0;
		padding-bottom: var(--row-gap);
	}

	.cover {
		display: block;
		width: 100%;
		border-radius: var(--radius-md);
	}

	/* Matches the padded Home-style frame used for local games. */
	.cover.home {
		width: calc(100% - 16px);
		margin: 8px;
		border-radius: var(--radius-lg);
	}

</style>
