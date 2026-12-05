<script lang="ts">
	import { onMount, onDestroy } from "svelte";
	import { fade } from "svelte/transition";
	import { cubicOut } from "svelte/easing";
	import { navigateToSettingsSection } from "@stores/navigationStore";
	import { GAME_FOLDERS_SECTION } from "@lib/features/settingsSection";
	import { HomePageState } from "./state/HomePageState.svelte";

	import HomeGames from "./HomeGames.svelte";
	import AddGameDialog from "../addgame/AddGameDialog.svelte";
	import HomeHeader from "./shared/HomeHeader.svelte";
	import { homeSubtitle } from "./state/homeSubtitle";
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

	const subtitle = $derived(
		homeSubtitle({
			count: state.games.length,
			isLoading: state.isLoading,
			folderScan: state.folderScan,
			status: state.status
		})
	);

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

	<div class="home-section">
		<HomeHeader
			{subtitle}
			isSelectionMode={state.selection.isSelectionMode}
			selectedCount={state.selection.selectedPaths.size}
			prefixes={state.prefixes}
			bind:selectedPrefixFilter={state.selectedPrefixFilter}
			bind:searchQuery={state.searchQuery}
			bind:currentView={state.currentView}
			onBulkRemove={() => state.selection.handleBulkRemove()}
			onToggleSelectionMode={() => state.selection.toggleSelectionMode()}
			onSelectAll={() => state.selection.selectAll(state.visiblePaths())}
			onShowAddModal={() => (state.showAddModal = true)}
			onShowHelpModal={() => (state.showHelpModal = true)}
		/>

		{#if state.status}
			<div class="status-line" out:fade={{ duration: prefersReducedMotion ? 0 : 240, easing: cubicOut }}>
				<ProgressBar value={state.status.percent} label={state.status.text} active height={3} />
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
			<HomeGames
				view={state.currentView}
				loading={state.isLoading}
				games={state.games}
				filteredGames={state.filteredGames}
				scannedFolderGroups={state.filteredScannedFolderGroups}
				folderScan={state.folderScan}
				searchQuery={state.searchQuery}
				selectedPrefixFilter={state.selectedPrefixFilter}
				bind:selection={state.selection.selection}
				sessions={state.sessions}
				isGameRunning={state.isGameRunning}
				onLaunch={(game, showLogs) => state.handleQuickLaunch(game, showLogs)}
				onConfigure={(game) => state.handleConfigure(game)}
				onChooseLauncher={(game, launcherPath) => state.chooseLauncher(game, launcherPath)}
				onRefresh={() => state.refreshData(true)}
				onRescan={() => state.rescan()}
				onCancelSelection={() => state.selection.toggleSelectionMode()}
				modalOpen={state.showAddModal || state.showHelpModal || state.selection.showBulkRemoveModal}
			/>
		{/if}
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

{#if state.showAddModal}
	<AddGameDialog
		initialTab="file"
		onClose={() => (state.showAddModal = false)}
		onRefresh={() => state.refreshData()}
	/>
{/if}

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

	.home-section {
		position: relative;
		display: flex;
		flex-direction: column;
		flex: 1;
		min-height: 0;
		height: 100%;
		max-height: 100%;
		overflow: hidden;
	}

	.status-line {
		flex-shrink: 0;
		margin-bottom: 12px;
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
