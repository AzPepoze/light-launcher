<script lang="ts">
	import { onDestroy, onMount, tick } from "svelte";
	import ContextMenu from "@components/shared/ContextMenu.svelte";
	import ConfirmDialog from "@components/shared/ConfirmDialog.svelte";
	import EmptyState from "@components/shared/EmptyState.svelte";
	import FolderHeader from "@components/shared/FolderHeader.svelte";
	import Icon from "@components/shared/Icon.svelte";
	import IconButton from "@components/shared/IconButton.svelte";
	import GameGrid from "../../components/games/GameGrid.svelte";
	import GameCard from "../../components/games/GameCard.svelte";
	import { cardFromGameInfo } from "../../components/games/gameCard";
	import { arraySource } from "../../components/games/gridSource";
	import type { GameInfo, RunningSession } from "@shared";
	import {
		BlacklistGame,
		KillSession,
		OpenFileLocation,
		PickFileCustom,
		RemoveGame,
		RemoveScanFolder,
		SaveGameConfig
	} from "@lib/api";
	import { notifications } from "@stores/notificationStore";
	import { plainMessage } from "@lib/plainMessage";
	import { saveHomeScroll, getHomeView } from "@stores/homeViewStore";
	import { getGamePath } from "@lib/gameUtils";
	import { libraryApi } from "@lib/features/libraryApi";
	import SplitLayout from "@components/shared/SplitLayout.svelte";
	import SidebarPanel from "./shared/SidebarPanel.svelte";
	import LauncherMenu from "./shared/LauncherMenu.svelte";
	import { scanStatusForFolder, type FolderScanStatus } from "./state/homeLoadingStatus";
	import type { HomeFolderGroup } from "./state/scanGroups";
	import {
		EMPTY_SECTION_PX,
		NO_FOLDER_KEY,
		SECTION_GAP_PX,
		homeSections,
		loadingSections,
		type HomeSection,
		type HomeView
	} from "./state/homeSections";
	import {
		gameFolderOf,
		gamePathOf,
		libraryIdOf,
		menuEntriesFor,
		removeActionList,
		removeMessage
	} from "./state/homeMenu";
	import type { GridSelection } from "../../components/games/gridSelection";
	import type { ContextMenuEntry } from "@components/shared/contextMenu";

	// ============================
	// Config
	// ============================

	/** Narrowest grid column, the same as the Home grid before the shared grid. */
	const MIN_COLUMN_PX = 180;
	/** Pixels a folder header bleeds into the margin when it sticks to the top. */
	const STUCK_BLEED_PX = 17;
	/** Headers that say whether they are stuck to the top of the scroller. */
	const STICKY_HEADER_SELECTOR = "[data-sticky-header][data-stuck-key]";
	const SIDEBAR_VIEW: HomeView = "sidebar-grid";

	// ============================
	// Types
	// ============================

	let {
		view,
		loading = false,
		games,
		filteredGames,
		scannedFolderGroups,
		folderScan = null,
		searchQuery = "",
		selectedPrefixFilter = "All Prefixes",
		selection = $bindable(null),
		sessions = [],
		isGameRunning,
		onLaunch,
		onConfigure,
		onChooseLauncher,
		onRefresh,
		onRescan,
		onCancelSelection,
		modalOpen = false
	}: {
		view: HomeView;
		/** True while the library loads for the first time: the grid shows placeholder cards. */
		loading?: boolean;
		games: GameInfo[];
		filteredGames: GameInfo[];
		scannedFolderGroups: HomeFolderGroup[];
		folderScan?: FolderScanStatus | null;
		searchQuery?: string;
		selectedPrefixFilter?: string;
		selection?: GridSelection | null;
		sessions?: RunningSession[];
		isGameRunning: (game: GameInfo, sessionsList: RunningSession[]) => boolean;
		onLaunch: (game: GameInfo, showLogs?: boolean) => void;
		onConfigure: (game: GameInfo) => void;
		onChooseLauncher: (game: GameInfo, launcherPath: string | null) => void;
		onRefresh: () => void;
		onRescan: () => void;
		onCancelSelection: () => void;
		modalOpen?: boolean;
	} = $props();

	// ============================
	// State
	// ============================

	let selectedGroupKey = $state(NO_FOLDER_KEY);
	let sidebarCollapsed = $state(true);
	let gamesScrollerEl = $state<HTMLElement | null>(null);
	let sidebarScrollerEl = $state<HTMLElement | null>(null);
	let scanHeaderEl = $state<HTMLElement | null>(null);
	let isScanStuck = $state(false);
	let stuckByFolder = $state<Record<string, boolean>>({});
	let activeFolderMenu = $state<string | null>(null);
	let restoredForView: string | null = null;
	let scrollSaveRaf: number | null = null;
	let pendingScrollTop = 0;
	let stuckRaf: number | null = null;

	let menuX = $state(0);
	let menuY = $state(0);
	let menuVisible = $state(false);
	let activeMenuGame = $state<GameInfo | null>(null);
	let removeTarget = $state<GameInfo | null>(null);
	let removing = $state(false);

	// ============================
	// Derived
	// ============================

	const sections = $derived<HomeSection[]>(
		loading
			? loadingSections()
			: homeSections({ view, filteredGames, scannedFolderGroups, selectedGroupKey, folderScan })
	);
	const items = $derived(sections.flatMap((section) => section.items));
	const source = $derived(arraySource(items));
	const showNoResults = $derived(
		!loading &&
			!scannedFolderGroups.some((group) => group.loading) &&
			filteredGames.length === 0 &&
			scannedFolderGroups.every((group) => group.games.length === 0) &&
			(games.length > 0 || scannedFolderGroups.length > 0)
	);
	const menuEntries = $derived<ContextMenuEntry[]>(
		activeMenuGame ? menuEntriesFor(activeMenuGame, isGameRunning(activeMenuGame, sessions)) : []
	);
	const removeActions = $derived(removeActionList(removeTarget));

	$effect(() => {
		if (selectedGroupKey !== NO_FOLDER_KEY && !scannedFolderGroups.some((group) => group.folderPath === selectedGroupKey)) {
			selectedGroupKey = NO_FOLDER_KEY;
		}
	});

	// ============================
	// Helpers
	// ============================

	function getScroller(): HTMLElement | null {
		return view === SIDEBAR_VIEW ? sidebarScrollerEl : gamesScrollerEl;
	}

	function toggleFolderMenu(folderPath: string) {
		activeFolderMenu = activeFolderMenu === folderPath ? null : folderPath;
	}

	function handleRescan() {
		activeFolderMenu = null;
		onRescan();
	}

	async function handleRemoveFolder(folderPath: string) {
		try {
			await RemoveScanFolder(folderPath);
			notifications.add("Removed watched folder", "success");
			activeFolderMenu = null;
			onRefresh();
		} catch (err) {
			notifications.add(`Failed to remove watched folder: ${plainMessage(err)}`, "error");
		}
	}

	function handleRightClick(event: MouseEvent, game: GameInfo) {
		if (selection !== null) return;
		menuX = event.clientX;
		menuY = event.clientY;
		activeMenuGame = game;
		menuVisible = true;
	}

	async function handleOpenFileLocation(game: GameInfo) {
		const targetPath = getGamePath(game);
		if (!targetPath) {
			notifications.add("No file location found for this game.", "error");
			return;
		}
		try {
			await OpenFileLocation(targetPath);
		} catch (err) {
			notifications.add(`Failed to open file location: ${plainMessage(err)}`, "error");
		}
	}

	async function handleKillActiveGame(game: GameInfo) {
		const activePath = getGamePath(game);
		const session = sessions.find((item) => item.gamePath === activePath);
		if (!session) {
			notifications.add("The running game session was not found.", "error");
			return;
		}
		try {
			await KillSession(session.pid);
			notifications.add(`Stopping ${game.name}...`, "info");
			onRefresh();
		} catch (err) {
			notifications.add(`Failed to stop game: ${plainMessage(err)}`, "error");
		}
	}

	async function saveCustomIcon(game: GameInfo, iconPath: string | null, doneMessage: string, failMessage: string) {
		try {
			const config = structuredClone(game.config);
			config.CustomIconPath = iconPath ?? "";
			await SaveGameConfig(config);
			notifications.add(doneMessage, "success");
			onRefresh();
		} catch (err) {
			notifications.add(`${failMessage}: ${plainMessage(err)}`, "error");
		}
	}

	async function handleSetCustomIcon(game: GameInfo) {
		if (!game || game.isAutoScanned) return;
		try {
			const iconPath = await PickFileCustom("Select Game Icon", [
				{ displayName: "Images", pattern: "*.png;*.jpg;*.jpeg;*.webp;*.svg;*.ico" }
			]);
			if (!iconPath) return;
			await saveCustomIcon(game, iconPath, "Custom game icon saved", "Failed to set custom icon");
		} catch (err) {
			notifications.add(`Failed to set custom icon: ${plainMessage(err)}`, "error");
		}
	}

	function handleClearCustomIcon(game: GameInfo) {
		if (!game || game.isAutoScanned) return;
		void saveCustomIcon(game, null, "Using executable icon again", "Failed to clear custom icon");
	}

	function handleMenuSelect(id: string) {
		const game = activeMenuGame;
		if (!game) return;
		switch (id) {
			case "launch":
				onLaunch(game, false);
				break;
			case "launch-logs":
				onLaunch(game, true);
				break;
			case "stop":
				void handleKillActiveGame(game);
				break;
			case "configure":
				onConfigure(game);
				break;
			case "location":
				void handleOpenFileLocation(game);
				break;
			case "set-icon":
				void handleSetCustomIcon(game);
				break;
			case "clear-icon":
				handleClearCustomIcon(game);
				break;
			case "remove":
				removeTarget = game;
				break;
		}
	}

	async function handleRemoveAction(id: string) {
		const game = removeTarget;
		if (!game || removing) return;
		const path = gamePathOf(game);
		removing = true;
		try {
			if (id === "delete" && libraryIdOf(game) > 0) {
				const result = await libraryApi.remove(libraryIdOf(game), true);
				try {
					await RemoveGame(path);
				} catch {
					// The library row is gone; the old profile is only cleanup here.
				}
				notifications.add(
					result.deletedFiles
						? "Game and its folder were deleted."
						: "Game removed. Its folder was kept because it is protected.",
					result.deletedFiles ? "success" : "info"
				);
				onRefresh();
			} else if (game.isAutoScanned) {
				await BlacklistGame(path);
				if (libraryIdOf(game) > 0) await libraryApi.remove(libraryIdOf(game), false);
				notifications.add("Game hidden from library", "success");
				onRefresh();
			} else {
				await RemoveGame(path);
				notifications.add("Game profile removed", "success");
				onRefresh();
			}
			removeTarget = null;
		} catch (err) {
			notifications.add(`Failed to remove game: ${plainMessage(err)}`, "error");
		} finally {
			removing = false;
		}
	}

	// ============================
	// Scroll and sticky headers
	// ============================

	/** Reads which headers are stuck to the top of the scroller. */
	function updateStuck() {
		const scroller = getScroller();
		if (!scroller) return;
		const scrollerTop = scroller.getBoundingClientRect().top;
		if (scanHeaderEl) {
			const stuck = scanHeaderEl.getBoundingClientRect().top <= scrollerTop + 1;
			if (stuck !== isScanStuck) isScanStuck = stuck;
		}
		const next: Record<string, boolean> = {};
		for (const header of scroller.querySelectorAll<HTMLElement>(STICKY_HEADER_SELECTOR)) {
			const key = header.dataset.stuckKey;
			if (!key) continue;
			next[key] = header.getBoundingClientRect().top <= scrollerTop + 1;
		}
		if (JSON.stringify(next) !== JSON.stringify(stuckByFolder)) stuckByFolder = next;
	}

	function scheduleStuckCheck() {
		if (stuckRaf !== null) return;
		stuckRaf = requestAnimationFrame(() => {
			stuckRaf = null;
			updateStuck();
		});
	}

	function handleScrollerScroll(event: Event) {
		const scroller = event.currentTarget as HTMLElement;
		if (scroller !== getScroller()) return;
		pendingScrollTop = scroller.scrollTop;
		if (scrollSaveRaf === null) {
			scrollSaveRaf = requestAnimationFrame(() => {
				scrollSaveRaf = null;
				saveHomeScroll(pendingScrollTop);
			});
		}
		scheduleStuckCheck();
	}

	function clampScrollTop(el: HTMLElement, scrollTop: number): number {
		return Math.min(scrollTop, Math.max(0, el.scrollHeight - el.clientHeight));
	}

	function restoreHomeScroll(current: HomeView) {
		void tick().then(() => {
			if (restoredForView === current) return;
			const el = getScroller();
			if (!el) return;
			restoredForView = current;
			const target = clampScrollTop(el, getHomeView().scrollTop);
			if (target > 0 && el.scrollTop !== target) el.scrollTop = target;
		});
	}

	function handleResize() {
		scheduleStuckCheck();
	}

	onMount(() => {
		window.addEventListener("resize", handleResize);
	});

	onDestroy(() => {
		window.removeEventListener("resize", handleResize);
		if (scrollSaveRaf !== null) cancelAnimationFrame(scrollSaveRaf);
		saveHomeScroll(getScroller()?.scrollTop ?? pendingScrollTop);
		if (stuckRaf !== null) cancelAnimationFrame(stuckRaf);
	});

	$effect(() => {
		restoreHomeScroll(view);
	});

	$effect(() => {
		void sections;
		void view;
		scheduleStuckCheck();
	});
</script>

{#snippet sectionHeaderOf(section: HomeSection)}
	{#if section.kind === "profiles" && view !== SIDEBAR_VIEW}
		<h2 bind:this={scanHeaderEl} class="scan-section-title" class:is-stuck={isScanStuck}>
			<Icon name="library_books" size={20} class="section-icon" />
			Custom Profiles <span class="badge">{section.count}</span>
		</h2>
	{:else if section.kind === "profiles"}
		<FolderHeader
			icon="sports_esports"
			name="No Folder"
			subtitle="Manually registered custom profiles"
			count={section.count}
		/>
	{:else if section.group}
		{@const scanStatus = scanStatusForFolder(folderScan, section.group.folderName)}
		<FolderHeader
			icon="folder"
			name={section.group.folderName}
			subtitle={section.group.folderPath}
			count={section.loading ? "..." : section.count}
			scanText={scanStatus?.text ?? null}
			scanValue={scanStatus?.percent ?? null}
			hasMenu={true}
			stuckBleed={STUCK_BLEED_PX}
			stuckKey={section.group.folderPath}
			isStuck={!!stuckByFolder[section.group.folderPath]}
			isMenuOpen={activeFolderMenu === section.group.folderPath}
			onToggleMenu={() => toggleFolderMenu(section.group!.folderPath)}
			onCloseMenu={() => (activeFolderMenu = null)}
			onRescan={handleRescan}
			onRemoveFolder={() => handleRemoveFolder(section.group!.folderPath)}
		/>
	{/if}
{/snippet}

{#snippet gridBody()}
	<div class="grid-frame">
		<GameGrid
			{source}
			keyOf={(game: GameInfo) => getGamePath(game)}
			layout={view === "list-grid" ? "list" : "grid"}
			minColumnPx={MIN_COLUMN_PX}
			{sections}
			gapPx={SECTION_GAP_PX}
			emptyPx={EMPTY_SECTION_PX}
			bind:selection
			disabled={modalOpen}
			onEscape={onCancelSelection}
		>
			{#snippet card(game, _index, cardState)}
				{#if game}
					<GameCard
						model={cardFromGameInfo(game, isGameRunning(game, sessions))}
						layout={view === "list-grid" ? "list" : "grid"}
						variant="icon"
						fallbackIcon="rocket_launch"
						tint
						playOverlay={view !== "list-grid"}
						selectable={cardState.selectable}
						selected={cardState.selected}
						onOpen={(event) => (cardState.selectable ? cardState.select(event) : onLaunch(game))}
						onContext={(event) => handleRightClick(event, game)}
						onConfigure={() => onConfigure(game)}
					>
						{#snippet actions()}
							{#if view === "list-grid"}
								<IconButton icon="play_arrow" label="Play {game.name}" size={32} onclick={() => onLaunch(game)} />
							{/if}
							<LauncherMenu {game} onChoose={(launcherPath) => onChooseLauncher(game, launcherPath)} />
						{/snippet}
					</GameCard>
				{:else}
					<GameCard model={null} layout={view === "list-grid" ? "list" : "grid"} variant="icon" />
				{/if}
			{/snippet}
			{#snippet sectionHeader(section)}
				{@render sectionHeaderOf(section)}
			{/snippet}
			{#snippet empty(section)}
				{#if section.kind === "profiles"}
					<EmptyState
						framed
						icon="sports_esports"
						title="No custom profiles in this section."
						hint="Add specific games or configure monitored watched directories to list games."
					/>
				{:else}
					<EmptyState
						framed
						icon="folder_open"
						title="No game executables found inside this folder."
						hint="Add Windows game .exe files to this folder, or remove it from watched scan folders. (Scan depth: 2)"
					/>
				{/if}
			{/snippet}
		</GameGrid>
	</div>

	{#if showNoResults}
		<div class="no-results">
			<p>
				No games matching
				{#if searchQuery}"{searchQuery}"{/if}
				{#if selectedPrefixFilter !== "All Prefixes"}
					in prefix <b>{selectedPrefixFilter}</b>
				{/if}
			</p>
			<button class="link-btn" onclick={() => { searchQuery = ""; selectedPrefixFilter = "All Prefixes"; }}>
				Clear all filters
			</button>
		</div>
	{/if}
{/snippet}

{#if view === SIDEBAR_VIEW}
	<div class="games-container sidebar-layout-view" class:selecting={selection !== null}>
		<SplitLayout sideLabel="folders" bind:collapsed={sidebarCollapsed}>
			{#snippet side()}
				<SidebarPanel {filteredGames} {scannedFolderGroups} bind:selectedGroupKey />
			{/snippet}
			{#snippet main()}
				<div class="main-content-panel" bind:this={sidebarScrollerEl} onscroll={handleScrollerScroll}>
					{@render gridBody()}
				</div>
			{/snippet}
		</SplitLayout>
	</div>
{:else}
	<div
		class="games-container"
		class:grid-view={view === "grid"}
		class:list-view={view === "list-grid"}
		class:selecting={selection !== null}
		bind:this={gamesScrollerEl}
		onscroll={handleScrollerScroll}
	>
		{@render gridBody()}
	</div>
{/if}

{#if activeMenuGame}
	<ContextMenu
		bind:x={menuX}
		bind:y={menuY}
		bind:visible={menuVisible}
		entries={menuEntries}
		onSelect={handleMenuSelect}
		onClose={() => {
			menuVisible = false;
			activeMenuGame = null;
		}}
	/>
{/if}

<ConfirmDialog
	show={removeTarget !== null}
	title={removeTarget ? `Remove ${removeTarget.name}?` : "Remove game?"}
	message={removeMessage(removeTarget)}
	detail={removeTarget ? `Folder: ${gameFolderOf(removeTarget)}` : ""}
	actions={removeActions}
	busy={removing}
	onAction={handleRemoveAction}
	onCancel={() => {
		if (!removing) removeTarget = null;
	}}
/>

<style lang="scss">
	@keyframes games-mount {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}

	.games-container {
		flex: 1;
		min-height: 0;
		min-width: 0;
		overflow-y: auto;
		overflow-x: hidden;
		padding-right: 8px;
		box-sizing: border-box;
		max-width: 100%;
		animation: games-mount 260ms cubic-bezier(0.215, 0.61, 0.355, 1);

		.main-content-panel {
			min-width: 0;
			max-width: 100%;
			overflow: visible;
		}

		&.selecting {
			cursor: crosshair;
		}
	}

	/* The bottom keeps clear of the closed status drawer, so no card hides under its tab. */
	.grid-frame {
		padding: 0 18px calc(var(--status-drawer-peek) + 16px);
		box-sizing: border-box;
		min-width: 0;
	}

	.scan-section-title {
		position: sticky;
		top: 0;
		z-index: 5;
		display: flex;
		align-items: center;
		gap: 10px;
		box-sizing: border-box;
		height: 64px;
		margin: 12px;
		padding: 12px 16px;
		font-size: 1.1rem;
		font-weight: 800;
		color: var(--text-muted);
		text-transform: uppercase;
		letter-spacing: 0.5px;
		border: 1px solid transparent;
		border-bottom: 1px solid rgba(255, 255, 255, 0.06);
		background: transparent;
		border-radius: 0;
		transition: background var(--transition-fast), border-color var(--transition-fast), border-radius var(--transition-fast);

		&.is-stuck {
			background: var(--bg-base);
			border: 1px solid rgba(255, 255, 255, 0.06);
			border-radius: var(--radius-md);
		}

		:global(.section-icon) {
			font-size: 20px;
			color: var(--accent-secondary);
		}

		.badge {
			background: rgba(255, 255, 255, 0.05);
			border: 1px solid rgba(255, 255, 255, 0.08);
			border-radius: var(--radius-sm);
			padding: 2px 8px;
			font-size: 0.75rem;
			font-weight: 700;
			color: var(--text-muted);
		}
	}

	.no-results {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		padding: 80px 20px;
		color: var(--text-muted);
		text-align: center;
		background: var(--bg-surface);
		border-radius: var(--radius-xl);
		border: 2px dashed rgba(255, 255, 255, 0.08);
		margin-top: 20px;

		p {
			font-size: 1.15rem;
			font-weight: 700;
			margin-bottom: 20px;
		}
	}

	.link-btn {
		background: none;
		border: none;
		color: var(--accent-primary);
		font-weight: 800;
		text-decoration: underline;
		cursor: pointer;
		padding: 0;
		font-size: inherit;

		&:hover {
			filter: brightness(1.2);
		}
	}

	.games-container.sidebar-layout-view {
		flex: 1;
		min-height: 0;
		height: 100%;
		max-height: 100%;
		overflow: hidden;
		padding-right: 0;

		:global(.split-layout) {
			height: 100%;
			grid-template-rows: minmax(0, 1fr);
		}

		:global(.split-side) {
			height: 100%;
			min-height: 0;
			overflow-y: auto;
		}

		:global(.split-main) {
			display: flex;
			flex-direction: column;
			height: 100%;
			min-height: 0;
		}

		.main-content-panel {
			flex: 1;
			min-height: 0;
			overflow-y: auto;
			overflow-x: hidden;
			padding-right: 8px;
			box-sizing: border-box;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.games-container {
			animation: none;
		}
	}
</style>
