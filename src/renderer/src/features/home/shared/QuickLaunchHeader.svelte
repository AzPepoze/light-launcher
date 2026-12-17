<script lang="ts">
	import ActiveFilterChips from "@components/shared/listview/ActiveFilterChips.svelte";
	import ListToolbar from "@components/shared/listview/ListToolbar.svelte";
	import { activeValueCount } from "@components/shared/listview/listQuery";
	import type { ListFilterValue } from "@components/shared/listview/listTypes";
	import IconButton from "@components/shared/IconButton.svelte";
	import PageHeader from "@components/shared/PageHeader.svelte";
	import { HOME_LIST_TEXT } from "@lib/constants";
	import type { HomePageState } from "../state/HomePageState.svelte";
	import { homeSortOptions } from "../homeListSpec";
	import SelectionActions from "./SelectionActions.svelte";

	const SORT_OPTIONS = homeSortOptions();

	let {
		isSelectionMode,
		selectedCount,
		state,
		currentView = $bindable(),
		onBulkRemove,
		onToggleSelectionMode,
		onSelectAll,
		onShowAddModal,
		onShowHelpModal
	}: {
		isSelectionMode: boolean;
		selectedCount: number;
		state: HomePageState;
		currentView: "grid" | "list-grid" | "sidebar-grid";
		onBulkRemove: () => void;
		onToggleSelectionMode: () => void;
		onSelectAll: () => void;
		onShowAddModal: () => void;
		onShowHelpModal: () => void;
	} = $props();

	function setValue(key: string, value: ListFilterValue) {
		state.setValue(key, value);
	}
</script>

<div class="quick-launch-header">
<PageHeader title="Quick Launch">
	<div class="header-controls">
	{#if isSelectionMode}
		<SelectionActions {selectedCount} {onBulkRemove} {onToggleSelectionMode} {onSelectAll} />
	{:else}
		<IconButton class="add-btn" icon="add" label="Add Game" onclick={onShowAddModal} />

		<IconButton class="select-mode-btn" icon="checklist" label="Bulk Remove" onclick={onToggleSelectionMode} />

		<IconButton class="help-btn" icon="help_outline" label="How it works" onclick={onShowHelpModal} />
	{/if}
	</div>
</PageHeader>

<div class="list-head">
	<ListToolbar
		search={state.listView.search}
		searchPlaceholder={HOME_LIST_TEXT.searchPlaceholder}
		onSearch={(text) => state.setSearch(text)}
		sorts={SORT_OPTIONS}
		sort={state.listView.sort}
		order={state.listView.order}
		onSort={(value) => state.setSort(value)}
		onOrder={(order) => state.setOrder(order)}
		activeCount={activeValueCount(state.listView.values)}
		panelOpen={state.listView.panelOpen}
		onTogglePanel={() => state.togglePanel()}
	>
		{#snippet actions()}
			<div class="view-switcher">
				<IconButton
					class="view-btn"
					icon="grid_view"
					label="Grid View"
					size={32}
					aria-pressed={currentView === "grid"}
					onclick={() => (currentView = "grid")}
				/>
				<IconButton
					class="view-btn"
					icon="view_list"
					label="List View"
					size={32}
					aria-pressed={currentView === "list-grid"}
					onclick={() => (currentView = "list-grid")}
				/>
				<IconButton
					class="view-btn"
					icon="view_sidebar"
					label="Sidebar View"
					size={32}
					aria-pressed={currentView === "sidebar-grid"}
					onclick={() => (currentView = "sidebar-grid")}
				/>
			</div>
		{/snippet}
	</ListToolbar>
	<ActiveFilterChips
		groups={state.listGroups}
		values={state.listView.values}
		onValue={setValue}
		onClear={() => state.clearFilters()}
	/>
</div>
</div>

<style lang="scss">
	/* PageHeader keeps its actions at full width; let them shrink on narrow screens. */
	.quick-launch-header :global(.header-actions) {
		flex-shrink: 1;
		min-width: 0;
		max-width: 100%;
	}

	.header-controls {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		flex-wrap: wrap;
		gap: 12px;
	}

	.list-head {
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 0 20px;
	}

	.view-switcher {
		display: flex;
		background: var(--bg-surface);
		padding: 4px;
		border-radius: var(--radius-pill);
		gap: 4px;
		border: 2px solid rgba(255, 255, 255, 0.05);

		:global(.icon-button.view-btn[aria-pressed="true"]) {
			color: var(--bg-base);
			background: var(--accent-primary);
			box-shadow: 0 4px 10px var(--accent-glow);
		}
	}

	.header-controls :global(.icon-button.help-btn),
	.header-controls :global(.icon-button.select-mode-btn) {
		background: var(--bg-surface);
		border: 2px solid rgba(255, 255, 255, 0.05);
	}

	.header-controls :global(.icon-button.add-btn) {
		background: var(--accent-primary);
		color: var(--bg-base);
		box-shadow: 0 4px 12px var(--accent-glow);
	}

	.header-controls :global(.icon-button.add-btn:hover:not(:disabled)) {
		background: var(--accent-hover);
		color: var(--bg-base);
	}
</style>
