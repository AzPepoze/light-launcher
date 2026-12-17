<script lang="ts">
	import Tabs from "@components/shared/Tabs.svelte";
	import type { TabItem } from "@components/shared/tabs";
	import type { LibrarySource } from "../../lib/features/types";
	import { sourceIcon } from "./sourceIcon";

	let {
		sections,
		selected,
		onSelect
	}: {
		sections: LibrarySource[];
		selected: string;
		onSelect: (source: string) => void;
	} = $props();

	/** The tooltip and accessible name of a rail icon: the source and its game count. */
	function railLabel(section: LibrarySource): string {
		return `${section.label} (${section.count ?? 0})`;
	}

	function railTab(section: LibrarySource): TabItem {
		return {
			id: section.source,
			label: railLabel(section),
			icon: sourceIcon(section.source),
			badge: section.count ?? 0,
			iconOnly: true
		};
	}

	const railTabs = $derived(sections.map(railTab));
</script>

<div class="rail">
	<Tabs
		tabs={railTabs}
		value={selected}
		onChange={onSelect}
		aria-label="Library sources"
		orientation="vertical"
		variant="rail"
		showZeroBadges
	/>
</div>

<style lang="scss">
	/* Sticks just below the Library's sticky header. */
	.rail {
		position: sticky;
		top: calc(var(--library-head-height, 0px) + 8px);
		z-index: 10;
		box-sizing: border-box;
		width: 100%;
		padding: 12px 4px;
	}

	/* Tiles sit centred in the rail column. */
	.rail :global(.tabs.vertical) {
		align-items: center;
	}
</style>
