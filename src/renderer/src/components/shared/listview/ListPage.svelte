<script lang="ts">
	import type { Snippet } from "svelte";
	import type { SidebarGroup } from "@lib/features/types";
	import ActiveFilterChips from "./ActiveFilterChips.svelte";
	import FilterPanel from "./FilterPanel.svelte";
	import type { GroupChoices, ListFilterValue, ListValues } from "./listTypes";

	let {
		toolbar,
		children,
		groups,
		values,
		choices,
		emptyTexts = {},
		showFilters = true,
		panelOpen,
		onValue,
		onClear,
		onClosePanel,
		panelFooter
	}: {
		toolbar: Snippet;
		children: Snippet;
		groups: SidebarGroup[];
		values: ListValues;
		choices: GroupChoices;
		emptyTexts?: Record<string, string>;
		/** False drops the chips row and the filter panel, for a page with no filter groups. */
		showFilters?: boolean;
		panelOpen: boolean;
		onValue: (key: string, value: ListFilterValue) => void;
		onClear: () => void;
		onClosePanel: () => void;
		panelFooter?: Snippet;
	} = $props();

	const panelVisible = $derived(showFilters && panelOpen);
</script>

<div class="list-page">
	<div class="head">
		{@render toolbar()}

		{#if showFilters}
			<ActiveFilterChips {groups} {values} {onValue} {onClear} />
		{/if}
	</div>

	<div class="body" class:with-panel={panelVisible}>
		<div class="content">
			{@render children()}
		</div>

		{#if panelVisible}
			<FilterPanel
				{groups}
				{values}
				{choices}
				{emptyTexts}
				{onValue}
				{onClear}
				onClose={onClosePanel}
				footer={panelFooter}
			/>
		{/if}
	</div>
</div>

<style lang="scss">
	@use "./listview" as *;

	.list-page {
		--list-page-gap: 16px;
		display: flex;
		flex-direction: column;
		flex: 1;
		min-width: 0;
		min-height: 0;
	}

	/* The toolbar and chips take the page's head gutter, set by the page as --list-head-gutter. */
	.head {
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 0 var(--list-head-gutter, 0);
		margin-bottom: var(--list-page-gap);
		/* Sticks below the page's own sticky head, whose height the page sets as --list-head-height. */
		position: sticky;
		top: var(--list-head-height, 0px);
		z-index: 19;
		padding-block: 8px;
		background: var(--bg-base);
	}

	.body {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--list-page-gap);
		flex: 1;
		min-height: 0;
	}

	.body.with-panel {
		grid-template-columns: minmax(0, 1fr) auto;
	}

	.content {
		display: flex;
		flex-direction: column;
		min-width: 0;
		min-height: 0;
	}

	@include filter-panel-collapse {
		.body.with-panel {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
