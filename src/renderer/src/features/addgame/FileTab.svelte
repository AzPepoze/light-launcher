<script lang="ts">
	import Button from "@components/shared/Button.svelte";
	import Dropdown, { asOptions } from "@components/shared/Dropdown.svelte";
	import type { AddGameState } from "./addGameState.svelte";

	let { state, onAdded }: { state: AddGameState; onAdded: () => void } = $props();

	const prefixItems = $derived(asOptions(state.prefixes));

	async function pick() {
		if (await state.addFile()) onAdded();
	}
</script>

<div class="file-tab">
	<div class="field">
		<span class="label">Target prefix</span>
		<Dropdown options={prefixItems} bind:value={state.selectedPrefix} placeholder="Select WINE Prefix" />
	</div>
	<p class="hint">Pick one .exe file. It is added to the library under the prefix above.</p>
	<div class="actions">
		<Button variant="primary" icon="add_box" onclick={pick}>Choose .exe file</Button>
	</div>
</div>

<style lang="scss">
	.file-tab {
		display: flex;
		flex-direction: column;
		gap: 16px;
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.label {
		font-size: 0.75rem;
		font-weight: 800;
		color: var(--text-dim);
		text-transform: uppercase;
		letter-spacing: 1px;
	}

	.hint {
		margin: 0;
		font-size: 0.875rem;
		color: var(--text-muted);
	}

	.actions {
		display: flex;
		justify-content: flex-end;
	}
</style>
