<script lang="ts">
	import { onMount } from "svelte";
	import Button from "@components/shared/Button.svelte";
	import type { Game } from "@lib/features/types";
	import type { LinkSearch } from "./linkSearch.svelte";

	let {
		state,
		onAdded
	}: { state: LinkSearch; onAdded: (game: Game) => void } = $props();

	onMount(() => {
		if (state.query) void state.search();
	});
</script>

<form class="link-tab" onsubmit={(event) => { event.preventDefault(); void state.search(); }}>
	<label class="field">
		<span>Search by name or paste a link</span>
		<div class="row">
			<input class="input" type="text" bind:value={state.query} placeholder="Game name or https://..." />
			<Button variant="primary" size="sm" type="submit" disabled={state.busy || !state.query.trim()}>Search</Button>
		</div>
	</label>
</form>

{#if state.message}
	<p class="message" role="status">{state.message}</p>
{/if}

{#each state.searchErrors as error (error)}
	<p class="message" role="alert">{error}</p>
{/each}

{#if state.preview}
	<article class="preview" aria-label="Preview">
		<h3>{state.preview.title}</h3>
		<p class="muted">
			{[state.preview.source, state.preview.developer, state.preview.version].filter(Boolean).join(" · ")}
		</p>
		{#if state.preview.description}
			<p class="description">{state.preview.description}</p>
		{/if}
		{#if state.preview.existing}
			<p class="message">Already in your library.</p>
		{:else}
			<Button variant="primary" size="sm" disabled={state.busy} onclick={() => state.add(onAdded)}>Add to library</Button>
		{/if}
	</article>
{:else if state.hits.length}
	<ul class="hits" aria-label="Search results">
		{#each state.hits as hit (hit.url)}
			<li>
				<Button disabled={state.busy} onclick={() => state.choose(hit)}>{hit.title}</Button>
			</li>
		{/each}
	</ul>
{/if}

<style lang="scss">
	.link-tab {
		margin: 0;
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: 8px;
		font-size: 0.875rem;
		color: var(--text-muted);
	}

	.row {
		display: flex;
		gap: 8px;

		.input {
			flex: 1;
			min-width: 0;
		}
	}

	.message {
		margin: 12px 0 0;
		font-size: 0.875rem;
		color: var(--text-muted);
	}

	.hits {
		list-style: none;
		margin: 12px 0 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 4px;
		max-height: 340px;
		overflow-y: auto;
	}

	.hits :global(.button) {
		width: 100%;
		justify-content: flex-start;
	}

	.preview {
		margin-top: 16px;
		display: flex;
		flex-direction: column;
		gap: 8px;
		align-items: flex-start;

		h3 {
			margin: 0;
			font-size: 1.25rem;
			font-weight: 600;
		}

		p {
			margin: 0;
		}
	}

	.muted {
		color: var(--text-muted);
		font-size: 0.875rem;
	}

	.description {
		max-width: 68ch;
		font-size: 1rem;
		line-height: 1.5;
		display: -webkit-box;
		line-clamp: 4;
		-webkit-line-clamp: 4;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
</style>
