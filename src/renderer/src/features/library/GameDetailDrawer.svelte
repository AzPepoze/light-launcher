<script lang="ts">
	import { fade, fly } from "svelte/transition";
	import IconButton from "@components/shared/IconButton.svelte";
	import { tooltip } from "@components/shared/tooltip";
	import { closeGameDetail, gameDetail, replaceSelectedGame } from "@stores/gameDetail.svelte";
	import type { Game, LibrarySource } from "../../lib/features/types";
	import GameDetail from "./GameDetail.svelte";
	import { closesDetailOn, gameActionsOf } from "./detailPanel";
	import { sourceLabel } from "./librarySections";

	const DRAWER_MS = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 240;

	let {
		sources,
		closeBlocked = false,
		onRemoveRequest,
		onChanged = replaceSelectedGame,
		onClose
	}: {
		sources: LibrarySource[];
		/** True while a dialog sits on top, so Escape closes that dialog and not the drawer. */
		closeBlocked?: boolean;
		onRemoveRequest?: (game: Game) => void;
		onChanged?: (game: Game) => void;
		/** Runs after the drawer closes, with the game it showed. */
		onClose?: (game: Game) => void;
	} = $props();

	const selected = $derived(gameDetail.selectedGame);
	const actions = $derived(gameActionsOf(sources, selected));

	$effect(() => {
		if (!selected) return;
		const scroller = document.querySelector<HTMLElement>(".page-wrapper");
		if (!scroller) return;
		const previous = scroller.style.overflowY;
		scroller.style.overflowY = "hidden";
		return () => {
			scroller.style.overflowY = previous;
		};
	});

	function close() {
		const closed = gameDetail.selectedGame;
		closeGameDetail();
		if (closed) onClose?.(closed);
	}

	function handleKeydown(event: KeyboardEvent) {
		if (!closesDetailOn(event.key, selected !== null, closeBlocked)) return;
		close();
	}
</script>

<svelte:window onkeydown={handleKeydown} />

{#if selected}
	<div
		class="detail-backdrop"
		transition:fade={{ duration: DRAWER_MS }}
		role="presentation"
		use:tooltip={"Click outside to close"}
		onclick={close}
	></div>
	<aside
		class="detail-col"
		transition:fly={{ x: 28, duration: DRAWER_MS }}
		role="dialog"
		aria-modal="true"
		aria-label="Game details"
	>
		<div class="detail-close">
			<IconButton icon="close" label="Close" onclick={close} />
		</div>
		<!-- Keyed by id and reload count so switching tiles resets the scroll, and a menu refresh reloads the files. -->
		{#key `${selected.id}:${gameDetail.version}`}
			<div class="detail-scroll">
				<GameDetail
					game={selected}
					sourceName={sourceLabel(sources, selected.source)}
					{actions}
					{onRemoveRequest}
					{onChanged}
				/>
			</div>
		{/key}
	</aside>
{/if}

<style lang="scss">
	/* The backdrop blurs and dims the page, and a click anywhere on it closes the drawer. */
	.detail-backdrop {
		position: fixed;
		inset: 0;
		z-index: 205;
		background: rgb(0 0 0 / 0.45);
		-webkit-backdrop-filter: blur(10px);
		backdrop-filter: blur(10px);
		cursor: pointer;
	}

	/* The drawer itself is sharp and opaque: the blur belongs to the excluded backdrop only. */
	.detail-col {
		position: fixed;
		top: 0;
		right: 0;
		bottom: 0;
		z-index: 210;
		display: flex;
		flex-direction: column;
		width: min(640px, 100vw);
		background: var(--bg-surface);
		border-left: 1px solid var(--glass-border);
		box-shadow: -18px 0 60px rgb(0 0 0 / 0.4);
		overflow: hidden;
	}

	/* Floats over the cover at the top right; the drawer has no header bar. */
	.detail-close {
		position: absolute;
		top: 12px;
		right: 12px;
		z-index: 2;
		border-radius: var(--radius-pill);
		background: rgb(0 0 0 / 0.5);
		-webkit-backdrop-filter: blur(6px);
		backdrop-filter: blur(6px);
	}

	.detail-scroll {
		flex: 1;
		min-height: 0;
		position: relative;
		overflow-y: auto;
		overscroll-behavior: contain;
		scrollbar-gutter: stable;
		padding: 0 0 28px;
	}

	@media (max-width: 899px) {
		.detail-col {
			left: 0;
			width: auto;
			border-left: none;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.detail-col,
		.detail-backdrop {
			animation: none;
		}
	}
</style>
