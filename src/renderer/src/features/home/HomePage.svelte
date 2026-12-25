<script lang="ts">
	import { onMount, onDestroy } from "svelte";
	import { fade } from "svelte/transition";
	import { cubicOut } from "svelte/easing";
	import { navigateToSettingsSection } from "@stores/navigationStore";
	import { gameActivity } from "@stores/gameActivity.svelte";
	import { GAME_FOLDERS_SECTION } from "@lib/features/settingsSection";
	import { HomePageState } from "./state/HomePageState.svelte";

	import HomeGames from "./HomeGames.svelte";
	import AddGameModal from "./addgame/AddGameModal.svelte";
	import QuickLaunchHeader from "./shared/QuickLaunchHeader.svelte";
	import HomeToolbar from "./shared/HomeToolbar.svelte";
	import ListPage from "@components/shared/listview/ListPage.svelte";
	import { STATIC_CHOICES } from "@components/shared/listview/listHelpers";
	import HowItWorksModal from "./shared/HowItWorksModal.svelte";
	import BulkRemoveModal from "./shared/BulkRemoveModal.svelte";
	import ProgressBar from "@components/shared/ProgressBar.svelte";
	import EmptyState from "@components/shared/EmptyState.svelte";
	import Button from "@components/shared/Button.svelte";
	import StatusDrawer from "@components/status/StatusDrawer.svelte";
	import DropOverlay from "@components/shared/DropOverlay.svelte";
	import { carriesFiles, DragDepth } from "@lib/fileDrag";
	import { carriesUriList } from "@lib/features/droppedPaths";

	const state = new HomePageState();
	const dragDepth = new DragDepth();

	const modalOpen = $derived(
		state.showAddModal || state.showHelpModal || state.selection.showBulkRemoveModal
	);

	function acceptsDrag(event: DragEvent): boolean {
		return !modalOpen && (carriesFiles(event) || carriesUriList(event));
	}

	function onDragEnter(event: DragEvent) {
		if (!acceptsDrag(event)) return;
		event.preventDefault();
		dragDepth.enter();
		state.dragging = true;
	}

	function onDragOver(event: DragEvent) {
		if (!acceptsDrag(event)) return;
		event.preventDefault();
	}

	function onDragLeave(event: DragEvent) {
		if (!acceptsDrag(event)) return;
		if (dragDepth.leave()) state.dragging = false;
	}

	function onDrop(event: DragEvent) {
		if (!acceptsDrag(event) || !event.dataTransfer) return;
		event.preventDefault();
		dragDepth.reset();
		state.dragging = false;
		state.handleDrop(event.dataTransfer);
	}

	const prefersReducedMotion =
		typeof window !== "undefined" &&
		window.matchMedia("(prefers-reduced-motion: reduce)").matches;

	onMount(() => {
		state.initialize();
		return gameActivity.acquire();
	});

	onDestroy(() => {
		state.destroy();
	});
</script>

<div
	class="home-container"
	data-file-drop-target
	ondragenter={onDragEnter}
	ondragover={onDragOver}
	ondragleave={onDragLeave}
	ondrop={onDrop}
	role="region"
	aria-label="Game library"
>
	{#if state.dragging}
		<DropOverlay title="Add to library" hint="Drop an .exe file or a folder" icon="sports_esports" />
	{/if}

	<div class="quick-launch-section">
		<QuickLaunchHeader
			isSelectionMode={state.selection.isSelectionMode}
			selectedCount={state.selection.selectedPaths.size}
			onBulkRemove={() => state.selection.handleBulkRemove()}
			onToggleSelectionMode={() => state.selection.toggleSelectionMode()}
			onSelectAll={() => state.selection.selectAll(state.visiblePaths())}
			onShowAddModal={() => (state.showAddModal = true)}
			onShowHelpModal={() => (state.showHelpModal = true)}
		/>

		<div class="home-list">
			<ListPage
				groups={state.listGroups}
				values={state.listView.values}
				choices={STATIC_CHOICES}
				onValue={(key, value) => state.setValue(key, value)}
				onClear={() => state.clearFilters()}
				panelOpen={state.listView.panelOpen}
				onClosePanel={() => state.togglePanel()}
			>
				{#snippet toolbar()}
					<HomeToolbar {state} bind:currentView={state.currentView} />
				{/snippet}

			{#if state.status}
				<div class="status-line" out:fade={{ duration: prefersReducedMotion ? 0 : 240, easing: cubicOut }}>
					<span class="status-text">{state.status.text}</span>
					<div class="status-bar">
						<ProgressBar value={state.status.percent} label={state.status.text} active height={4} />
					</div>
				</div>
			{/if}

			{#if state.showEmptyState}
				<div class="empty-area">
					<EmptyState icon="sports_esports" title="No games yet" hint="Add a game or scan a folder to see it here.">
						<div class="empty-actions">
							<Button variant="primary" onclick={() => (state.showAddModal = true)}>Add game</Button>
							<Button onclick={() => navigateToSettingsSection(GAME_FOLDERS_SECTION)}>Scan folders</Button>
						</div>
					</EmptyState>
				</div>
			{:else}
				<div class="home-games">
					<HomeGames
						view={state.currentView}
						loading={state.isLoading}
						games={state.games}
						filteredGames={state.filteredGames}
						scannedFolderGroups={state.filteredScannedFolderGroups}
						folderScan={state.folderScan}
						searchQuery={state.listView.search}
						bind:selection={state.selection.selection}
						onLaunch={(game, showLogs) => state.handleQuickLaunch(game, showLogs)}
						onConfigure={(game) => state.handleConfigure(game)}
						onChooseLauncher={(game, launcherPath) => state.chooseLauncher(game, launcherPath)}
						onRefresh={() => state.refreshData(true)}
						onRescan={() => state.rescan()}
						onCancelSelection={() => state.selection.toggleSelectionMode()}
						onClearFilters={() => state.clearFilters()}
						modalOpen={state.showAddModal || state.showHelpModal || state.selection.showBulkRemoveModal}
					/>
				</div>
			{/if}
			</ListPage>
		</div>
	</div>

	<StatusDrawer />
</div>

<HowItWorksModal show={state.showHelpModal} onClose={() => (state.showHelpModal = false)} />

<BulkRemoveModal
	show={state.selection.showBulkRemoveModal}
	selectedCount={state.selection.selectedPaths.size}
	onClose={() => (state.selection.showBulkRemoveModal = false)}
	onConfirm={() => state.selection.confirmBulkRemove(() => state.refreshData())}
/>

<AddGameModal
	show={state.showAddModal}
	onClose={() => (state.showAddModal = false)}
	onRefresh={() => state.refreshData()}
/>

<style lang="scss">
	.home-container {
		display: flex;
		flex-direction: column;
		flex: 1;
		min-height: 0;
		height: 100%;
		max-height: 100%;
		width: 100%;
		padding: 10px 0 0 0;
		background-color: transparent;
		gap: 24px;
		box-sizing: border-box;
		overflow: hidden;
	}

	.quick-launch-section {
		position: relative;
		display: flex;
		flex-direction: column;
		flex: 1;
		min-height: 0;
		height: 100%;
		max-height: 100%;
		overflow: hidden;

		/* Scroll space so the last row clears the open status drawer (about 380px tall at 900px high). */
		:global(.games-container) {
			padding-bottom: 420px;
		}
	}

	.home-list {
		--list-head-gutter: 20px;
		display: flex;
		flex-direction: column;
		flex: 1;
		min-height: 0;
	}

	.home-games {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		min-height: 0;
	}

	.status-line {
		display: flex;
		align-items: center;
		gap: 12px;
		flex-shrink: 0;
		padding: 0 20px;
	}

	.status-text {
		flex: 0 1 auto;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		font-size: 0.85rem;
		color: var(--text-muted);
		white-space: nowrap;
	}

	.status-bar {
		flex: 1;
		max-width: 320px;
	}

	/* "safe" keeps the content reachable by scrolling when the window is too short to centre it. */
	.empty-area {
		display: flex;
		flex-direction: column;
		justify-content: safe center;
		flex: 1;
		min-height: 0;
		overflow-y: auto;
	}

	.empty-actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 12px;
	}
</style>
