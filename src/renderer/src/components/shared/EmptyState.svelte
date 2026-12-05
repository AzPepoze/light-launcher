<script lang="ts">
	import type { Snippet } from "svelte";
	import Icon from "./Icon.svelte";

	let {
		icon,
		title,
		hint,
		framed = false,
		children
	}: {
		icon: string;
		title: string;
		hint?: string;
		/** Draws a dashed box around the state, for an empty part of a page rather than a whole page. */
		framed?: boolean;
		/** Optional action, such as a button. */
		children?: Snippet;
	} = $props();
</script>

<div class="empty-state" class:framed>
	<Icon name={icon} size={40} class="empty-icon" />
	<p class="title">{title}</p>
	{#if hint}<p class="hint">{hint}</p>{/if}
	{#if children}<div class="action">{@render children()}</div>{/if}
</div>

<style lang="scss">
	.empty-state {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 8px;
		padding: 48px 24px;
		text-align: center;
	}

	.empty-state.framed {
		margin: 8px 12px 24px;
		background: rgb(255 255 255 / 0.015);
		border: 1px dashed rgb(255 255 255 / 0.08);
		border-radius: var(--radius-lg);
	}

	.empty-state :global(.empty-icon) {
		color: var(--text-dim);
		margin-bottom: 8px;
	}

	.title {
		margin: 0;
		color: var(--text-main);
		font-size: 1.05rem;
		font-weight: 700;
	}

	.hint {
		margin: 0;
		color: var(--text-muted);
		font-size: 0.9rem;
	}

	.action {
		margin-top: 12px;
	}
</style>
