<script lang="ts">
	import AppMenu from "@components/shared/AppMenu.svelte";
	import Icon from "./Icon.svelte";
	import type { ContextMenuEntry } from "./contextMenu";

	export let x: number;
	export let y: number;
	export let visible: boolean;
	export let entries: ContextMenuEntry[] = [];
	export let onSelect: (id: string) => void = () => {};
	export let onClose: () => void = () => {};
</script>

<AppMenu bind:x bind:y bind:visible mode="cursor" {onClose}>
	{#each entries as entry, index (index)}
		{#if entry === "divider"}
			<div class="menu-divider"></div>
		{:else}
			<button
				class="menu-item"
				class:danger={entry.tone === "danger"}
				class:danger-soft={entry.tone === "danger-soft"}
				on:click={() => {
					onSelect(entry.id);
					onClose();
				}}
			>
				<Icon name={entry.icon} size={18} />
				<span>{entry.label}</span>
			</button>
		{/if}
	{/each}
</AppMenu>
