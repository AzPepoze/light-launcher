<script lang="ts">
	import FilterPanel from "@components/shared/listview/FilterPanel.svelte";
	import type { ListFilterValue } from "@components/shared/listview/listTypes";
	import { LIBRARY_TEXT } from "@lib/constants";
	import { ENGINE_GROUP, TAG_GROUP } from "./libraryFilters";
	import type { LibraryState } from "./libraryState.svelte";
	import SavedFilters from "./SavedFilters.svelte";

	let { library, onClose }: { library: LibraryState; onClose: () => void } = $props();

	const EMPTY_TEXTS: Record<string, string> = {
		[ENGINE_GROUP]: LIBRARY_TEXT.noEngines,
		[TAG_GROUP]: LIBRARY_TEXT.noTags
	};

	function setValue(key: string, value: ListFilterValue) {
		library.setValue(key, value);
	}
</script>

<FilterPanel
	groups={library.sidebarGroups}
	values={library.filters.values}
	choices={library}
	emptyTexts={EMPTY_TEXTS}
	onValue={setValue}
	onClear={() => library.clearFilters()}
	{onClose}
>
	{#snippet footer()}
		<SavedFilters {library} />
	{/snippet}
</FilterPanel>
