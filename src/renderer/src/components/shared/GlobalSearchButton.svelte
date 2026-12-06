<script lang="ts">
	import Icon from "./Icon.svelte";
	import { requestCommandPalette } from "./commandPaletteRequest";
	import { tooltip } from "./tooltip";

	const SHORTCUT = "Ctrl K";
</script>

<!-- The class is read by CommandPalette, so a click here does not close the palette it opens. -->
<button
	class="global-search-trigger"
	type="button"
	onclick={requestCommandPalette}
	aria-label="Search games and actions ({SHORTCUT})"
	use:tooltip={"Search games and actions"}
>
	<Icon name="search" size={18} />
	<span class="search-label">Search games, pages, and actions…</span>
	<kbd class="shortcut">{SHORTCUT}</kbd>
</button>

<style lang="scss">
	.global-search-trigger {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		width: 100%;
		height: 36px;
		flex-shrink: 0;
		padding: 0 8px 0 12px;
		border: 1px solid var(--glass-border);
		border-radius: var(--radius-md);
		background: var(--bg-surface);
		color: var(--text-muted);
		font: inherit;
		font-size: 0.85rem;
		font-weight: 650;
		cursor: pointer;
		transition:
			border-color var(--transition-fast),
			color var(--transition-fast),
			background var(--transition-fast);

		&:hover,
		&:focus-visible {
			color: var(--text-main);
			border-color: var(--glass-border-bright);
			background: var(--bg-elevated);
			outline: none;
		}

		.search-label {
			flex: 1;
			min-width: 0;
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;
			text-align: left;
		}

		.shortcut {
			font-family: monospace;
			font-size: 0.7rem;
			padding: 3px 6px;
			border: 1px solid var(--glass-border);
			border-radius: var(--radius-sm);
			color: var(--text-dim);
		}
	}

	/* Below the page breakpoint the search is an icon, so the header keeps room for the page. */
	@media (max-width: 1000px) {
		.search-label,
		.shortcut {
			display: none;
		}

		.global-search-trigger {
			padding: 0;
			width: 36px;
			justify-content: center;
		}
	}
</style>
