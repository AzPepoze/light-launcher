<script lang="ts">
	import Button from "@components/shared/Button.svelte";
	import FolderConfiguration from "@components/shared/FolderConfiguration.svelte";
	import { depthError } from "@lib/features/scanFolders";
	import type { AddGameState } from "./addGameState.svelte";
	import ReviewView from "./ReviewView.svelte";

	let { state, onAdded }: { state: AddGameState; onAdded: () => void } = $props();

	const depthBlocked = $derived(depthError(state.searchDepth) !== "");

	async function confirm() {
		if (await state.confirmAddFolder()) onAdded();
	}
</script>

{#if state.folderStep === "choose"}
	<div class="folder-tab">
		<p class="hint">Pick a folder. Its games are found and listed for review before anything is added.</p>
		<div class="actions">
			<Button variant="primary" icon="create_new_folder" onclick={() => state.pickFolder()}>Choose folder</Button>
		</div>
	</div>
{:else if state.folderStep === "config"}
	<div class="folder-tab">
		<FolderConfiguration
			selectedFolder={state.selectedFolder}
			bind:searchDepth={state.searchDepth}
			bind:excludeNames={state.excludeNames}
			prefixes={state.prefixes}
			bind:selectedPrefix={state.selectedPrefix}
		/>
		<div class="actions">
			<Button variant="secondary" onclick={() => (state.folderStep = "choose")}>Back</Button>
			<Button
				variant="primary"
				loading={state.isSearching}
				disabled={depthBlocked}
				onclick={() => state.startFolderScan()}
			>
				{state.isSearching ? "Scanning..." : "Start search"}
			</Button>
		</div>
	</div>
{:else}
	<div class="folder-tab">
		<ReviewView
			foundExecutables={state.foundExecutables}
			discardedExecutables={state.discardedExecutables}
			onToggleDiscard={(path) => state.toggleDiscard(path)}
		/>
		<div class="actions">
			<Button variant="secondary" onclick={() => (state.folderStep = "config")}>Back</Button>
			<Button variant="primary" onclick={confirm}>
				Add {state.foundExecutables.length - state.discardedExecutables.size} games
			</Button>
		</div>
	</div>
{/if}

<style lang="scss">
	.folder-tab {
		display: flex;
		flex-direction: column;
		gap: 16px;
	}

	.hint {
		margin: 0;
		font-size: 0.875rem;
		color: var(--text-muted);
	}

	.actions {
		display: flex;
		justify-content: flex-end;
		gap: 12px;
	}
</style>
