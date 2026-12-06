<script lang="ts">
	import type { Snippet } from "svelte";
	import Icon from "./Icon.svelte";
	import GlobalSearchButton from "./GlobalSearchButton.svelte";
	import StatusChip from "@components/status/StatusChip.svelte";

	let {
		title,
		subtitle = "",
		icon = "",
		isCustomIcon = false,
		globalTools = true,
		toolbar,
		actions,
		children
	}: {
		title: string;
		subtitle?: string;
		icon?: string;
		isCustomIcon?: boolean;
		/** Search and status on the right. Off for a page that runs in its own window, such as a modal. */
		globalTools?: boolean;
		/** Second row under the title, left-aligned, such as tabs or filters. Only rendered when given. */
		toolbar?: Snippet;
		/** Page buttons, shown before the search and status on the right. */
		actions?: Snippet;
		/** Same as `actions`; kept for pages written before the prop existed. */
		children?: Snippet;
	} = $props();
</script>

<header class="page-header">
	<div class="header-title">
		{#if icon && isCustomIcon}
			<img src={icon} class="header-custom-icon" alt="" />
		{:else if icon}
			<span class="header-icon"><Icon name={icon} size={24} /></span>
		{/if}
		<div class="header-text">
			<h1>{title}</h1>
			{#if subtitle}
				<p class="subtitle">{subtitle}</p>
			{/if}
		</div>
	</div>
	{#if globalTools}
		<div class="header-search">
			<GlobalSearchButton />
		</div>
	{/if}
	<div class="header-tools">
		{@render (actions ?? children)?.()}
		{#if globalTools}
			<StatusChip />
		{/if}
	</div>
	{#if toolbar}
		<div class="header-toolbar">
			{@render toolbar()}
		</div>
	{/if}
</header>

<style lang="scss">
	/* Row 1: title | search centred | page actions and status. Row 2: the toolbar. */
	.page-header {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 480px) minmax(0, 1fr);
		align-items: center;
		gap: 12px 20px;
		min-height: 40px;
		margin-bottom: 24px;
		flex-shrink: 0;
	}

	.header-title {
		grid-column: 1;
		grid-row: 1;
		display: flex;
		align-items: center;
		gap: 12px;
		min-width: 0;
	}

	.header-search {
		grid-column: 2;
		grid-row: 1;
		width: 100%;
		min-width: 0;
	}

	.header-icon {
		display: inline-flex;
		flex-shrink: 0;
		color: var(--accent-primary);
		opacity: 0.8;
	}

	.header-custom-icon {
		width: 24px;
		height: 24px;
		flex-shrink: 0;
		object-fit: contain;
		filter: drop-shadow(0 0 4px var(--accent-glow));
	}

	.header-text {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-width: 0;

		h1 {
			font-size: 1.25rem;
			font-weight: 800;
			line-height: 1.2;
			color: var(--text-main);
			margin: 0;
			white-space: nowrap;
			overflow: hidden;
			text-overflow: ellipsis;
		}
	}

	.subtitle {
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--text-muted);
		margin: 0;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.header-toolbar {
		grid-column: 1 / -1;
		grid-row: 2;
		display: flex;
		align-items: center;
		justify-content: flex-start;
		min-width: 0;
	}

	.header-tools {
		grid-column: 3;
		grid-row: 1;
		display: flex;
		align-items: center;
		justify-content: flex-end;
		flex-wrap: wrap;
		gap: 8px;
		min-width: 0;
	}

	/* Below the page breakpoint the search becomes an icon beside the title, and the tools take a row under them. */
	@media (max-width: 1000px) {
		.page-header {
			grid-template-columns: minmax(0, 1fr) auto;
		}

		.header-search {
			grid-column: 2;
			width: auto;
		}

		.header-tools {
			grid-column: 1 / -1;
			grid-row: 2;
			justify-content: flex-start;
		}

		.header-toolbar {
			grid-row: 3;
		}
	}
</style>
