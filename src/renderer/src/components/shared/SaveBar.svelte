<script lang="ts">
	import { fly } from "svelte/transition";
	import Button from "./Button.svelte";
	import { slideUp } from "./motion";
	import { isSaveShortcut } from "./saveShortcut";

	let {
		dirty,
		saving = false,
		label = "Unsaved changes",
		onSave,
		onDiscard
	}: {
		/** Shows the bar only while the page has unsaved edits. */
		dirty: boolean;
		saving?: boolean;
		label?: string;
		onSave: () => void;
		onDiscard: () => void;
	} = $props();

	function handleKeydown(event: KeyboardEvent) {
		if (!dirty || saving || !isSaveShortcut(event)) return;
		event.preventDefault();
		onSave();
	}
</script>

<svelte:window onkeydown={handleKeydown} />

{#if dirty}
	<div class="save-bar" role="region" aria-label={label} in:fly={slideUp("enter")} out:fly={slideUp("exit")}>
		<span class="save-label">{label}</span>
		<div class="save-actions">
			<Button variant="text" disabled={saving} onclick={onDiscard}>Discard</Button>
			<Button variant="primary" loading={saving} onclick={onSave}>Save</Button>
		</div>
	</div>
{/if}

<style lang="scss">
	.save-bar {
		position: sticky;
		bottom: 0;
		z-index: 4;
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 12px;
		margin-top: 20px;
		padding: 12px 16px 12px 20px;
		background: var(--bg-elevated);
		border: 2px solid var(--glass-border);
		border-radius: var(--radius-md);
		box-shadow: var(--glass-shadow);
	}

	.save-label {
		color: var(--text-main);
		font-size: 0.9rem;
		font-weight: 700;
	}

	.save-actions {
		display: flex;
		align-items: center;
		gap: 10px;
	}
</style>
