<script lang="ts">
	import { onMount, untrack } from "svelte";
	import type { Game } from "@lib/features/types";
	import Modal from "@components/shared/Modal.svelte";
	import Tabs from "@components/shared/Tabs.svelte";
	import { ADD_TABS, DEFAULT_ADD_TAB, isAddTab, type AddTab } from "./addGameTabs";
	import { AddGameState } from "./addGameState.svelte";
	import { LinkSearch } from "./linkSearch.svelte";
	import FileTab from "./FileTab.svelte";
	import FolderTab from "./FolderTab.svelte";
	import LinkTab from "./LinkTab.svelte";

	let {
		initialTab = DEFAULT_ADD_TAB,
		initialUrl = "",
		onAdded,
		onRefresh,
		onClose
	}: {
		/** The tab that opens first. */
		initialTab?: AddTab;
		/** A link to preview at once, such as from a browse tile. */
		initialUrl?: string;
		/** Runs with the game when a link was added. */
		onAdded?: (game: Game) => void;
		/** Runs after any game is added, so the page can reload its list. */
		onRefresh?: () => void;
		onClose: () => void;
	} = $props();

	const fileState = new AddGameState();
	const linkState = new LinkSearch(untrack(() => initialUrl));
	let tab = $state<AddTab>(untrack(() => (isAddTab(initialTab) ? initialTab : DEFAULT_ADD_TAB)));

	onMount(() => {
		void fileState.initialize();
	});

	function finishLink(game: Game) {
		onAdded?.(game);
		finish();
	}

	function finish() {
		onRefresh?.();
		onClose();
	}
</script>

<Modal show={true} title="Add game" showDone={false} {onClose}>
	<div class="add-game">
		<Tabs
			tabs={ADD_TABS}
			value={tab}
			onChange={(id) => (tab = isAddTab(id) ? id : tab)}
			aria-label="How to add a game"
		/>

		<div class="panel" role="tabpanel">
			{#if tab === "file"}
				<FileTab state={fileState} onAdded={finish} />
			{:else if tab === "folder"}
				<FolderTab state={fileState} onAdded={finish} />
			{:else}
				<LinkTab state={linkState} onAdded={finishLink} />
			{/if}
		</div>
	</div>
</Modal>

<style lang="scss">
	.add-game {
		display: flex;
		flex-direction: column;
		gap: 20px;
	}

	.panel {
		min-height: 180px;
	}
</style>
