<script lang="ts">
	import Button from "@components/shared/Button.svelte";
	import Icon from "@components/shared/Icon.svelte";
	import type { SidebarGroup } from "@lib/features/types";
	import { FILTER_TEXT } from "@lib/constants";
	import { clearedChipValue, filterChipsOf } from "./filterChips";
	import type { ListFilterValue, ListValues } from "./listTypes";

	let {
		groups,
		values,
		onValue,
		onClear
	}: {
		groups: SidebarGroup[];
		values: ListValues;
		onValue: (key: string, value: ListFilterValue) => void;
		onClear: () => void;
	} = $props();

	const chips = $derived(filterChipsOf(groups, values));
</script>

{#if chips.length > 0}
	<div class="chips" role="list" aria-label={FILTER_TEXT.filters}>
		{#each chips as chip (`${chip.key}:${chip.value}`)}
			<span class="chip" role="listitem">
				<span class="text"><span class="group">{chip.groupLabel}:</span> {chip.label}</span>
				<button
					type="button"
					class="remove"
					aria-label="{FILTER_TEXT.removeChip} {chip.groupLabel} {chip.label}"
					onclick={() => onValue(chip.key, clearedChipValue(values, chip))}
				>
					<Icon name="close" size={14} />
				</button>
			</span>
		{/each}
		<Button size="sm" variant="text" onclick={onClear}>{FILTER_TEXT.clearAll}</Button>
	</div>
{/if}

<style lang="scss">
	.chips {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
	}

	.chip {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		max-width: 100%;
		padding: 2px 4px 2px 10px;
		border-radius: var(--radius-pill);
		background: var(--glass-bg, rgb(127 127 127 / 0.15));
		font-size: 0.8125rem;
	}

	.text {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.group {
		color: var(--text-muted);
	}

	.remove {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 22px;
		height: 22px;
		padding: 0;
		border: none;
		border-radius: var(--radius-pill);
		background: transparent;
		color: inherit;
		cursor: pointer;
	}

	.remove:hover {
		background: rgb(127 127 127 / 0.25);
	}
</style>
