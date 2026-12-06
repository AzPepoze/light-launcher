<script lang="ts">
	import Dropdown, { asOptions } from "@components/shared/Dropdown.svelte";
	import IconButton from "@components/shared/IconButton.svelte";
	import PageHeader from "@components/shared/PageHeader.svelte";
	import SearchInput from "@components/shared/SearchInput.svelte";

	$: prefixItems = asOptions(prefixes);
	import SelectionActions from "./SelectionActions.svelte";

	export let isSelectionMode: boolean;
	export let selectedCount: number;
	export let prefixes: string[];
	export let selectedPrefixFilter: string;
	export let searchQuery: string;
	export let currentView: "grid" | "list-grid" | "sidebar-grid";

	export let onBulkRemove: () => void;
	export let onToggleSelectionMode: () => void;
	export let onSelectAll: () => void;
	export let onShowAddModal: () => void;
	export let onShowHelpModal: () => void;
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

	<div class="prefix-filter-container">
		<Dropdown
			options={prefixItems}
			bind:value={selectedPrefixFilter}
			placeholder="All Prefixes"
		/>
	</div>

	<div class="search-container">
		<SearchInput
			label="Search games"
			placeholder="Search games..."
			value={searchQuery}
			oninput={(text) => (searchQuery = text)}
		/>
	</div>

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
	</div>
</PageHeader>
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

	@media (max-width: 600px) {
		.prefix-filter-container,
		.search-container {
			flex: 1 1 100%;
			max-width: none;
		}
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

	.prefix-filter-container {
		min-width: 180px;
		max-width: 220px;
	}

	.search-container {
		flex: 0 1 280px;
		min-width: 200px;
	}
</style>
