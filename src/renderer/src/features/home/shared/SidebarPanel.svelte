<script lang="ts">
	import Button from "@components/shared/Button.svelte";
	import Icon from "@components/shared/Icon.svelte";
	import { tooltip } from "@components/shared/tooltip";

	export let filteredGames: any[] = [];
	export let scannedFolderGroups: any[] = [];
	export let selectedGroupKey = "no-folder";

	function current(key: string): "true" | undefined {
		return selectedGroupKey === key ? "true" : undefined;
	}
</script>

<div class="sidebar-panel">
	<!-- No Folder Navigation Item -->
	<Button
		class="sidebar-item"
		variant="secondary"
		aria-current={current("no-folder")}
		onclick={() => (selectedGroupKey = "no-folder")}
	>
		<Icon name="sports_esports" size={20} class="item-icon" />
		<div class="item-meta">
			<span class="item-name">No Folder</span>
			<span class="item-path">Manually registered profiles</span>
		</div>
		<span class="item-badge">{filteredGames.length}</span>
	</Button>

	<!-- Monitored Folder Navigation Items -->
	{#each scannedFolderGroups as group}
		<Button
			class="sidebar-item"
			variant="secondary"
			aria-current={current(group.folderPath)}
			onclick={() => (selectedGroupKey = group.folderPath)}
		>
			<Icon name="folder" size={20} class="item-icon" />
			<div class="item-meta">
				<span class="item-name">{group.folderName}</span>
				<span class="item-path" use:tooltip={group.folderPath}>{group.folderPath}</span>
			</div>
			<span class="item-badge">{group.games.length}</span>
		</Button>
	{/each}
</div>

<style lang="scss">
	.sidebar-panel {
		width: 280px;
		flex-shrink: 0;
		display: flex;
		flex-direction: column;
		gap: 8px;
		overflow-y: auto;
		overflow-x: hidden;
		padding-right: 8px;
		box-sizing: border-box;
		min-height: 0;
		height: 100%;
		max-height: 100%;
	}

	/* Beats the Button's own secondary look: this is a nav row, not a button. */
	:global(.sidebar-panel .button.sidebar-item) {
		display: flex;
		align-items: center;
		justify-content: flex-start;
		gap: 12px;
		width: 100%;
		padding: 12px 16px;
		background: rgba(255, 255, 255, 0.02);
		border: 1px solid rgba(255, 255, 255, 0.05);
		border-radius: var(--radius-md);
		color: var(--text-muted);
		font-size: inherit;
		font-weight: inherit;
		letter-spacing: normal;
		text-align: left;
		white-space: normal;
		transition: all var(--transition-fast);
	}

	:global(.sidebar-panel .button.sidebar-item .item-icon) {
		font-size: 20px;
		color: var(--text-dim);
		transition: color var(--transition-fast);
	}

	.item-meta {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.item-name {
		font-size: 0.9rem;
		font-weight: 700;
		color: var(--text-main);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.item-path {
		font-size: 0.7rem;
		color: var(--text-dim);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.item-badge {
		background: rgba(255, 255, 255, 0.05);
		border: 1px solid rgba(255, 255, 255, 0.08);
		border-radius: var(--radius-sm);
		padding: 2px 6px;
		font-size: 0.7rem;
		font-weight: 700;
		color: var(--text-muted);
	}

	:global(.sidebar-panel .button.sidebar-item:hover:not(:disabled)) {
		background: rgba(255, 255, 255, 0.05);
		border-color: rgba(255, 255, 255, 0.1);
		color: var(--text-main);
	}

	:global(.sidebar-panel .button.sidebar-item:hover:not(:disabled) .item-icon) {
		color: var(--text-muted);
	}

	:global(.sidebar-panel .button.sidebar-item[aria-current="true"]) {
		background: rgba(255, 255, 255, 0.07);
		border-color: var(--accent-primary);
		color: var(--text-main);
	}

	:global(.sidebar-panel .button.sidebar-item[aria-current="true"] .item-icon) {
		color: var(--text-main);
	}

	:global(.sidebar-panel .button.sidebar-item[aria-current="true"]) .item-badge {
		background: var(--accent-primary);
		color: var(--bg-base);
		border-color: var(--accent-primary);
	}
</style>
