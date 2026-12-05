<script lang="ts">
	import Button from "@components/shared/Button.svelte";
	import Dropdown, { asOptions } from "@components/shared/Dropdown.svelte";
	import IconButton from "@components/shared/IconButton.svelte";
	import PageHeader from "@components/shared/PageHeader.svelte";
	import PageToolbar from "@components/shared/PageToolbar.svelte";
	import SearchInput from "@components/shared/SearchInput.svelte";
	import { getRoute, routeTitle } from "../../../app/routes";
	import type { HomeView } from "../state/homeSections";
	import SelectionActions from "./SelectionActions.svelte";

	const HOME_ROUTE = "home";

	let {
		subtitle,
		isSelectionMode,
		selectedCount,
		prefixes,
		selectedPrefixFilter = $bindable(),
		searchQuery = $bindable(),
		currentView = $bindable(),
		onBulkRemove,
		onToggleSelectionMode,
		onSelectAll,
		onShowAddModal,
		onShowHelpModal
	}: {
		subtitle: string;
		isSelectionMode: boolean;
		selectedCount: number;
		prefixes: string[];
		selectedPrefixFilter: string;
		searchQuery: string;
		currentView: HomeView;
		onBulkRemove: () => void;
		onToggleSelectionMode: () => void;
		onSelectAll: () => void;
		onShowAddModal: () => void;
		onShowHelpModal: () => void;
	} = $props();

	const prefixItems = $derived(asOptions(prefixes));
	const homeIcon = getRoute(HOME_ROUTE)?.icon ?? "";

	const VIEWS: { view: HomeView; icon: string; label: string }[] = [
		{ view: "grid", icon: "grid_view", label: "Grid View" },
		{ view: "list-grid", icon: "view_list", label: "List View" },
		{ view: "sidebar-grid", icon: "view_sidebar", label: "Sidebar View" }
	];
</script>

{#snippet viewToggle()}
	<div class="view-switcher" role="group" aria-label="Layout">
		{#each VIEWS as option (option.view)}
			<IconButton
				class="view-btn"
				icon={option.icon}
				label={option.label}
				size={32}
				aria-pressed={currentView === option.view}
				onclick={() => (currentView = option.view)}
			/>
		{/each}
	</div>
{/snippet}

<div class="home-header">
	<PageHeader title={routeTitle(HOME_ROUTE)} subtitle={subtitle} icon={homeIcon}>
		{#snippet actions()}
			<Button class="add-game-btn" variant="primary" icon="add" onclick={onShowAddModal}>Add game</Button>
		{/snippet}
	</PageHeader>

	<PageToolbar>
		{#snippet start()}
			<div class="search-container">
				<SearchInput label="Search games" placeholder="Search games..." value={searchQuery} oninput={(text) => (searchQuery = text)} />
			</div>
			<div class="prefix-filter-container">
				<Dropdown options={prefixItems} bind:value={selectedPrefixFilter} placeholder="All Prefixes" />
			</div>
			{@render viewToggle()}
		{/snippet}
		{#snippet end()}
			{#if isSelectionMode}
				<SelectionActions {selectedCount} {onBulkRemove} {onToggleSelectionMode} {onSelectAll} />
			{:else}
				<IconButton class="select-mode-btn" icon="checklist" label="Select games" onclick={onToggleSelectionMode} />
				<IconButton class="help-btn" icon="help_outline" label="How it works" onclick={onShowHelpModal} />
			{/if}
		{/snippet}
	</PageToolbar>
</div>

<style lang="scss">
	.home-header {
		display: flex;
		flex-direction: column;
		gap: 16px;
		min-width: 0;
	}

	.home-header :global(.toolbar-start) {
		flex: 1 1 auto;
	}

	.home-header :global(.header-actions) {
		flex-shrink: 1;
		min-width: 0;
		max-width: 100%;
	}

	.search-container {
		flex: 0 1 280px;
		min-width: 200px;
	}

	.prefix-filter-container {
		min-width: 180px;
		max-width: 220px;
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

	:global(.icon-button.select-mode-btn),
	:global(.icon-button.help-btn) {
		background: var(--bg-surface);
		border: 2px solid rgba(255, 255, 255, 0.05);
	}
</style>
