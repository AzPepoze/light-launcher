<script lang="ts">
	import type { CoverSource } from "../../lib/features/mediaCache";
	import { useCover } from "../../lib/features/useMedia.svelte";
	import Icon from "./Icon.svelte";

	/**
	 * Fills the box with the cover. With framed, the whole image sits over a blurred copy. A skeleton holds the space
	 * until it loads. A game with no cover, or one that fails to load, shows the fallback icon instead.
	 */
	let {
		game,
		framed = false,
		fallbackIcon = "videogame_asset"
	}: { game: CoverSource; framed?: boolean; fallbackIcon?: string } = $props();
	const cover = useCover(() => game);
	let shown = $state(cover.cached);
	/** The URL that failed to load. A new URL gets a new try. */
	let failedUrl = $state<string | null>(null);
	const failed = $derived(cover.url !== null && cover.url === failedUrl);
	const showFallback = $derived(failed || (cover.url === null && !cover.pending));
	const loading = $derived(cover.pending || (cover.url !== null && !shown && !failed));

	function markShown() {
		shown = true;
	}

	function markFailed() {
		failedUrl = cover.url;
	}
</script>

<span class="frame">
	{#if showFallback}
		<span class="fallback">
			<Icon name={fallbackIcon} size={24} />
		</span>
	{:else if cover.url}
		{#if framed}
			<img class="backdrop" class:shown src={cover.url} alt="" aria-hidden="true" loading="lazy" />
		{/if}
		<img
			class:framed
			class:shown
			src={cover.url}
			alt=""
			loading="lazy"
			onload={markShown}
			onerror={markFailed}
		/>
	{/if}
	{#if loading}
		<span class="skeleton"></span>
	{/if}
</span>

<style lang="scss">
	.frame {
		display: block;
		position: relative;
		width: 100%;
		height: 100%;
	}

	.skeleton {
		position: absolute;
		inset: 0;
		display: block;
	}

	.fallback {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		color: var(--text-muted);
	}

	img {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
		opacity: 0;
		transition: opacity var(--motion-image-fade) var(--ease-out);

		&.shown {
			opacity: 1;
		}
	}

	.framed {
		position: relative;
		object-fit: contain;
	}

	.backdrop {
		position: absolute;
		inset: 0;
		object-fit: cover;
		filter: blur(18px) brightness(0.45);
		transform: scale(1.15);
	}
</style>
