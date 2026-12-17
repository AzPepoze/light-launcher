<script lang="ts">
	import type { Snippet } from "svelte";
	import Button from "@components/shared/Button.svelte";
	import IconButton from "@components/shared/IconButton.svelte";
	import type { SidebarGroup } from "@lib/features/types";
	import { FILTER_PANEL_NARROW_QUERY, FILTER_TEXT } from "@lib/constants";
	import { activeValueCount } from "./listQuery";
	import type { GroupChoices, ListFilterValue, ListValues } from "./listTypes";
	import SidebarGroupField from "./SidebarGroupField.svelte";

	let {
		groups,
		values,
		choices,
		emptyTexts = {},
		onValue,
		onClear,
		onClose,
		footer
	}: {
		/** Every group of the source. Sort and search groups are skipped: the toolbar owns them. */
		groups: SidebarGroup[];
		values: ListValues;
		choices: GroupChoices;
		emptyTexts?: Record<string, string>;
		onValue: (key: string, value: ListFilterValue) => void;
		onClear: () => void;
		onClose: () => void;
		footer?: Snippet;
	} = $props();

	const filterGroups = $derived(groups.filter((group) => group.type !== "sort" && group.type !== "search"));
	const activeCount = $derived(activeValueCount(values));

	let narrow = $state(false);

	$effect(() => {
		const query = window.matchMedia(FILTER_PANEL_NARROW_QUERY);
		const update = () => (narrow = query.matches);
		update();
		query.addEventListener("change", update);
		return () => query.removeEventListener("change", update);
	});

	function handleKeydown(event: KeyboardEvent) {
		if (narrow && event.key === "Escape") onClose();
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="filter-column">
	{#if narrow}
		<div class="backdrop" role="presentation" onclick={onClose}></div>
	{/if}
	<aside class="filter-panel" aria-label={FILTER_TEXT.filters}>
		<header class="head">
			<span class="title">{FILTER_TEXT.filters}</span>
			<Button size="sm" disabled={activeCount === 0} onclick={onClear}>{FILTER_TEXT.clear}</Button>
			{#if narrow}
				<IconButton icon="close" label={FILTER_TEXT.closeFilters} onclick={onClose} />
			{/if}
		</header>

		{#each filterGroups as group (group.id)}
			<SidebarGroupField {group} {values} {choices} {emptyTexts} {onValue} />
		{/each}

		{@render footer?.()}
	</aside>
</div>

<style lang="scss">
	@use "./listview" as *;

	/* The panel is one grid column: 260px, with a divider on its left edge. */
	.filter-column {
		display: flex;
		width: 260px;
		box-sizing: border-box;
		min-width: 0;
		border-left: 1px solid var(--glass-border);

		@include filter-panel-collapse {
			position: fixed;
			top: 0;
			right: 0;
			bottom: 0;
			z-index: 200;
			width: min(320px, 88vw);
			border-left: none;
			background: var(--bg-surface);
			box-shadow: -4px 0 24px rgb(0 0 0 / 0.35);
			animation: filter-slide-in 180ms var(--ease-out);
		}
	}

	.backdrop {
		display: none;

		@include filter-panel-collapse {
			display: block;
			position: fixed;
			inset: 0;
			z-index: 199;
			background: rgb(0 0 0 / 0.35);
		}
	}

	/* From 900px the panel sticks below the list header and scrolls on its own. */
	.filter-panel {
		display: flex;
		flex-direction: column;
		gap: 18px;
		box-sizing: border-box;
		width: 100%;
		min-width: 0;
		padding: 16px 14px 16px 16px;
		position: sticky;
		top: calc(var(--list-head-height, 0px) + 8px);
		max-height: calc(100vh - var(--topbar-height) - var(--list-head-height, 0px) - 48px);
		overflow-y: auto;
		/* Keeps the scrollbar from shifting the content when the list grows. */
		scrollbar-gutter: stable;

		@include filter-panel-collapse {
			position: static;
			max-height: none;
			height: 100%;
			padding-top: 24px;
		}
	}

	.head {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.title {
		flex: 1;
		font-size: 1rem;
		font-weight: 600;
	}

	@keyframes filter-slide-in {
		from {
			transform: translateX(100%);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.filter-column {
			animation: none;
		}
	}
</style>
