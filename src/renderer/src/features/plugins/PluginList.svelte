<script lang="ts">
	import EmptyState from "@components/shared/EmptyState.svelte";
	import ActiveFilterChips from "@components/shared/listview/ActiveFilterChips.svelte";
	import FilterPanel from "@components/shared/listview/FilterPanel.svelte";
	import ListToolbar from "@components/shared/listview/ListToolbar.svelte";
	import { activeValueCount, applyListView } from "@components/shared/listview/listQuery";
	import type { ListFilterValue } from "@components/shared/listview/listTypes";
	import { createListView } from "@components/shared/listview/listViewState.svelte";
	import { PLUGINS_LIST_TEXT } from "@lib/constants";
	import { STATIC_CHOICES, withOrder, withSort, withValue, withoutValues } from "@lib/listViewHelpers";
	import type { PluginInfo, PluginUpdateStatus } from "@lib/features/types";
	import PluginRow from "./PluginRow.svelte";
	import {
		PLUGINS_LIST_DEFAULTS,
		PLUGINS_PAGE_ID,
		PLUGINS_SORTS,
		pluginGroups,
		pluginsListSpec,
		type PluginListItem
	} from "./pluginsListSpec";

	let {
		plugins,
		updateFor,
		onOpen
	}: {
		plugins: PluginInfo[];
		updateFor: (id: string) => PluginUpdateStatus | null;
		onOpen: (id: string) => void;
	} = $props();

	const view = createListView(PLUGINS_PAGE_ID, PLUGINS_LIST_DEFAULTS);
	const groups = pluginGroups();

	const items = $derived<PluginListItem[]>(
		plugins.map((plugin) => ({ plugin, update: updateFor(plugin.id) }))
	);
	const shown = $derived(applyListView(items, pluginsListSpec, view));
	const activeCount = $derived(activeValueCount(view.values));

	function setValue(key: string, value: ListFilterValue) {
		view.update(withValue(view, key, value));
	}

	function clearValues() {
		view.update(withoutValues(view));
	}
</script>

<ListToolbar
	search={view.search}
	searchPlaceholder={PLUGINS_LIST_TEXT.searchPlaceholder}
	onSearch={(text) => view.setSearch(text)}
	sorts={PLUGINS_SORTS}
	sort={view.sort}
	order={view.order}
	onSort={(sort) => view.update(withSort(view, sort))}
	onOrder={(order) => view.update(withOrder(view, order))}
	{activeCount}
	panelOpen={view.panelOpen}
	onTogglePanel={() => view.setPanelOpen(!view.panelOpen)}
/>

<ActiveFilterChips groups={groups} values={view.values} onValue={setValue} onClear={clearValues} />

<div class="layout">
	<div class="main">
		{#if shown.length === 0}
			<EmptyState
				icon="search_off"
				title={PLUGINS_LIST_TEXT.noMatchTitle}
				hint={PLUGINS_LIST_TEXT.noMatchHint}
			/>
		{:else}
			<ul class="list" aria-label="Installed plugins">
				{#each shown as item (item.plugin.id)}
					<li>
						<PluginRow
							plugin={item.plugin}
							update={item.update}
							onOpen={() => onOpen(item.plugin.id)}
						/>
					</li>
				{/each}
			</ul>
		{/if}
	</div>

	{#if view.panelOpen}
		<FilterPanel
			{groups}
			values={view.values}
			choices={STATIC_CHOICES}
			onValue={setValue}
			onClear={clearValues}
			onClose={() => view.setPanelOpen(false)}
		/>
	{/if}
</div>

<style lang="scss">
	.layout {
		display: flex;
		align-items: flex-start;
		gap: 24px;
	}

	.main {
		flex: 1;
		min-width: 0;
	}

	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
</style>
