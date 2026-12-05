<script lang="ts">
	import Button from "@components/shared/Button.svelte";
	import { fade } from "svelte/transition";

	export let selectedCount: number;
	export let onBulkRemove: () => void;
	export let onToggleSelectionMode: () => void;
	export let onSelectAll: () => void;
</script>

<div class="selection-actions" in:fade>
	<span class="selection-count">{selectedCount} selected</span>
	<Button class="select-all-btn" variant="text" size="sm" onclick={onSelectAll}>Select All</Button>
	<Button
		class="bulk-remove-btn"
		variant="danger"
		size="sm"
		icon="delete"
		disabled={selectedCount === 0}
		onclick={onBulkRemove}
	>
		Remove Selected
	</Button>
	<Button class="cancel-selection-btn" variant="text" size="sm" onclick={onToggleSelectionMode}>
		Cancel
	</Button>
</div>

<style lang="scss">
	.selection-actions {
		display: flex;
		align-items: center;
		gap: 14px;
		background: var(--bg-surface);
		padding: 6px 18px;
		border-radius: var(--radius-pill);
		border: 2px solid var(--accent-primary);

		.selection-count {
			font-size: 0.9rem;
			font-weight: 800;
			color: var(--accent-primary);
			text-transform: uppercase;
			letter-spacing: 0.5px;
		}

		:global(.select-all-btn) {
			color: var(--accent-primary);
		}

		:global(.select-all-btn),
		:global(.cancel-selection-btn) {
			text-transform: uppercase;
			letter-spacing: 0.5px;
		}
	}
</style>
