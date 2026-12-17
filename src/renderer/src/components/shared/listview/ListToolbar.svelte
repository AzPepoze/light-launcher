<script lang="ts">
	import type { Snippet } from "svelte";
	import Badge from "@components/shared/Badge.svelte";
	import Button from "@components/shared/Button.svelte";
	import Dropdown, { type DropdownOption } from "@components/shared/Dropdown.svelte";
	import IconButton from "@components/shared/IconButton.svelte";
	import SearchInput from "@components/shared/SearchInput.svelte";
	import { FILTER_TEXT } from "@lib/constants";
	import type { ListOrder } from "./listTypes";

	let {
		search,
		searchPlaceholder = FILTER_TEXT.searchLabel,
		onSearch,
		sorts = [],
		sort,
		order,
		orderable = true,
		onSort,
		onOrder,
		activeCount,
		showFilters = true,
		panelOpen,
		onTogglePanel,
		actions
	}: {
		search: string;
		searchPlaceholder?: string;
		onSearch: (text: string) => void;
		sorts?: DropdownOption[];
		sort: string;
		order: ListOrder;
		/** False hides the direction button, for a sort the source cannot reverse. */
		orderable?: boolean;
		onSort: (value: string) => void;
		/** Gets the direction to switch to. */
		onOrder: (order: ListOrder) => void;
		activeCount: number;
		/** False hides the Filters button, for a page with no filter groups. */
		showFilters?: boolean;
		panelOpen: boolean;
		onTogglePanel: () => void;
		actions?: Snippet;
	} = $props();

	const isAscending = $derived(order === "asc");
	const nextOrder = $derived<ListOrder>(isAscending ? "desc" : "asc");
	const orderLabel = $derived(isAscending ? FILTER_TEXT.sortAscending : FILTER_TEXT.sortDescending);
	const orderIcon = $derived(isAscending ? "arrow_upward" : "arrow_downward");
</script>

<div class="toolbar">
	<div class="search">
		<SearchInput
			label={FILTER_TEXT.searchLabel}
			placeholder={searchPlaceholder}
			value={search}
			oninput={onSearch}
		/>
	</div>

	{#if sorts.length > 0}
		<div class="sort">
			<Dropdown aria-label={FILTER_TEXT.sort} options={sorts} value={sort} onChange={onSort} />
		</div>
		{#if orderable}
			<IconButton icon={orderIcon} label={orderLabel} onclick={() => onOrder(nextOrder)} />
		{/if}
	{/if}

	{#if showFilters}
		<Button size="sm" icon="tune" aria-pressed={panelOpen} onclick={onTogglePanel}>
			{FILTER_TEXT.filters}
			{#if activeCount > 0}
				<Badge tone="accent">{activeCount}</Badge>
			{/if}
		</Button>
	{/if}

	{#if actions}
		<div class="actions">{@render actions()}</div>
	{/if}
</div>

<style lang="scss">
	.toolbar {
		display: flex;
		align-items: center;
		gap: 8px;
		min-width: 0;
	}

	.search {
		flex: 1 1 320px;
		min-width: 200px;
		max-width: 480px;
	}

	.sort {
		flex: 0 0 200px;
	}

	.actions {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-left: auto;
	}
</style>
