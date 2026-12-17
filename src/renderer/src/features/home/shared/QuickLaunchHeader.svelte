<script lang="ts">
	import IconButton from "@components/shared/IconButton.svelte";
	import PageHeader from "@components/shared/PageHeader.svelte";
	import SelectionActions from "./SelectionActions.svelte";

	let {
		isSelectionMode,
		selectedCount,
		onBulkRemove,
		onToggleSelectionMode,
		onSelectAll,
		onShowAddModal,
		onShowHelpModal
	}: {
		isSelectionMode: boolean;
		selectedCount: number;
		onBulkRemove: () => void;
		onToggleSelectionMode: () => void;
		onSelectAll: () => void;
		onShowAddModal: () => void;
		onShowHelpModal: () => void;
	} = $props();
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
