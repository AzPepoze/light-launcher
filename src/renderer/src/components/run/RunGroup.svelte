<script lang="ts">
	import type { Snippet } from "svelte";

	let {
		title,
		description = "",
		children
	}: {
		title: string;
		description?: string;
		children?: Snippet;
	} = $props();
</script>

<section class="run-group">
	<header>
		<h2>{title}</h2>
		{#if description}<p>{description}</p>{/if}
	</header>
	<div class="rows">
		{#if children}{@render children()}{/if}
	</div>
</section>

<style lang="scss">
	.run-group {
		display: flex;
		flex-direction: column;
		gap: 16px;
	}

	header {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	h2 {
		margin: 0;
		font-size: 1.15rem;
		font-weight: 800;
		color: var(--text-main);
		text-transform: none;
		letter-spacing: 0;
	}

	p {
		margin: 0;
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--text-muted);
	}

	.rows {
		display: flex;
		flex-direction: column;
		gap: 16px;
	}
</style>
