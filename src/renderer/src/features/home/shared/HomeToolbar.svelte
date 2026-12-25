<script lang="ts">
	import IconButton from "@components/shared/IconButton.svelte";
	import ListToolbar from "@components/shared/listview/ListToolbar.svelte";
	import { activeValueCount } from "@components/shared/listview/listQuery";
	import { HOME_LIST_TEXT } from "@lib/constants";
	import type { HomePageState } from "../state/HomePageState.svelte";
	import { homeSortOptions } from "../homeListSpec";
	import type { HomeViewMode } from "../state/homeViewMemory";

	const SORT_OPTIONS = homeSortOptions();

	let {
		state,
		currentView = $bindable()
	}: {
		state: HomePageState;
		currentView: HomeViewMode;
	} = $props();
</script>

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
		</div>
	{/snippet}
</ListToolbar>

<style lang="scss">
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
</style>
