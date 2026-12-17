<script lang="ts">
	import { onMount } from "svelte";
	import Button from "@components/shared/Button.svelte";
	import EmptyState from "@components/shared/EmptyState.svelte";
	import LoadingState from "@components/shared/LoadingState.svelte";
	import Notice from "@components/shared/Notice.svelte";
	import { OpenFileLocation } from "@lib/api";
	import { DOWNLOAD_COPY, DOWNLOADS_LIST_TEXT, FILTER_TEXT } from "@lib/constants";
	import { STATIC_CHOICES, patchListValue, patchListView } from "@lib/features/listPage";
	import ActiveFilterChips from "@components/shared/listview/ActiveFilterChips.svelte";
	import FilterPanel from "@components/shared/listview/FilterPanel.svelte";
	import ListToolbar from "@components/shared/listview/ListToolbar.svelte";
	import type { ListFilterValue } from "@components/shared/listview/listTypes";
	import { activeValueCount } from "@components/shared/listview/listQuery";
	import { createListView } from "@components/shared/listview/listViewState.svelte";
	import { notifications } from "@stores/notificationStore";
	import { gameActivity } from "@stores/gameActivity.svelte";
	import { libraryApi } from "../../lib/features/libraryApi";
	import { plainMessage } from "../../lib/plainMessage";
	import { startLibraryGame } from "../../lib/launchErrors";
	import type { DownloadItem, Game } from "../../lib/features/types";
	import DownloadControls from "./DownloadControls.svelte";
	import DownloadRow from "./DownloadRow.svelte";
	import GroupHeader from "./GroupHeader.svelte";
	import LinkGameDialog from "./LinkGameDialog.svelte";
	import SpeedPanel from "./SpeedPanel.svelte";
	import { buildRows, groupRows, listEntries, toastTone, totalSpeed } from "./downloadGroups";
	import { linkInstall } from "./linkGame";
	import { canPlay, isUnlinkedInstall } from "./rowView";
	import {
		DOWNLOADS_GROUPS,
		DOWNLOADS_SORTS,
		DOWNLOADS_SORT_ORDER,
		DOWNLOADS_VIEW_DEFAULTS,
		downloadRowsOf
	} from "./downloadsListSpec";

	const downloads = gameActivity.downloads;

	let finishedOpen = $state(false);
	let controls: { focusInput: () => void } | undefined = $state();
	let games = $state<Game[]>([]);
	let gamesLoaded = $state(false);
	let linkTarget = $state<DownloadItem | null>(null);

	const rows = $derived(buildRows(downloads.items, downloads.installs));
	const groups = $derived(groupRows(rows));
	const view = createListView("library-downloads", DOWNLOADS_VIEW_DEFAULTS);
	const shownRows = $derived(downloadRowsOf(rows, view));
	const entries = $derived(listEntries(groupRows(shownRows), finishedOpen));
	const activeCount = $derived(activeValueCount(view.values));
	const speedNow = $derived(totalSpeed(downloads.items));
	const gamesById = $derived(new Map(games.map((game) => [game.id, game])));

	onMount(() => {
		void loadGames();
	});

	/** The library is read once per page, so every row can show its game title and cover. */
	async function loadGames() {
		try {
			games = await libraryApi.all();
		} catch (err) {
			notifications.error(plainMessage(err));
		} finally {
			gamesLoaded = true;
		}
	}

	function setSort(value: string) {
		patchListView(view, { sort: value, order: DOWNLOADS_SORT_ORDER[value] });
	}

	function setValue(key: string, value: ListFilterValue) {
		patchListValue(view, key, value);
	}

	function clearValues() {
		patchListView(view, { values: {} });
	}

	function clearAll() {
		patchListView(view, { search: "", values: {} });
	}

	function gameOf(gameId: number | null): Game | null {
		if (gameId === null) return null;
		return gamesById.get(gameId) ?? null;
	}

	function playGame(game: Game | null) {
		if (game && canPlay(game)) void startLibraryGame(game);
	}

	async function openFolder(path: string) {
		try {
			await OpenFileLocation(path);
		} catch (err) {
			notifications.error(`${DOWNLOAD_COPY.openFolderFailed}: ${plainMessage(err)}`);
		}
	}

	async function linkToGame(gameId: number) {
		const item = linkTarget;
		linkTarget = null;
		if (!item || item.installDir === null) return;
		try {
			await linkInstall(item.id, item.installDir, gameId);
		} catch (err) {
			notifications.error(plainMessage(err));
			return;
		}
		await Promise.all([loadGames(), downloads.load({ silent: true })]);
	}
</script>

{#if downloads.toast}
	<Notice tone={toastTone(downloads.toast.level)}>{downloads.toast.message}</Notice>
{/if}

{#if downloads.error}
	<Notice tone="error">
		{downloads.error}
		<Button variant="text" size="sm" icon="refresh" onclick={() => downloads.load()}>Retry</Button>
	</Notice>
{/if}

<DownloadControls bind:this={controls} />

{#if downloads.loading}
	<LoadingState label="Loading downloads" />
{:else}
	<SpeedPanel
		speed={speedNow}
		samples={downloads.speedSamples}
		active={groups.active.length}
		queued={groups.queued.length}
		limitKBps={downloads.speedLimitKBps}
	/>

	{#if rows.length === 0}
		<EmptyState icon="download" title="Nothing downloading" hint="Paste a direct link above to start.">
			<Button variant="secondary" size="sm" icon="add_link" onclick={() => controls?.focusInput()}>
				Add a link
			</Button>
		</EmptyState>
	{:else}
		<ListToolbar
			search={view.search}
			searchPlaceholder={DOWNLOADS_LIST_TEXT.searchPlaceholder}
			onSearch={(text) => view.setSearch(text)}
			sorts={DOWNLOADS_SORTS}
			sort={view.sort}
			order={view.order}
			onSort={setSort}
			onOrder={(order) => patchListView(view, { order })}
			{activeCount}
			panelOpen={view.panelOpen}
			onTogglePanel={() => view.setPanelOpen(!view.panelOpen)}
		/>
		<ActiveFilterChips
			groups={DOWNLOADS_GROUPS}
			values={view.values}
			onValue={setValue}
			onClear={clearValues}
		/>

		<div class="layout">
			<div class="main">
				{#if shownRows.length === 0}
					<EmptyState icon="search_off" title={DOWNLOADS_LIST_TEXT.noMatches}>
						<Button variant="secondary" size="sm" onclick={clearAll}>{FILTER_TEXT.clearAll}</Button>
					</EmptyState>
				{:else}
					<ul class="list">
						{#each entries as entry (entry.key)}
							{#if entry.kind === "header"}
								<GroupHeader
									group={entry.group}
									count={entry.count}
									open={finishedOpen}
									onToggle={entry.group === "finished" ? () => (finishedOpen = !finishedOpen) : undefined}
									onClear={entry.group === "finished" ? () => downloads.clearFinished() : undefined}
								/>
							{:else}
								{@const game = gameOf(entry.row.item.gameId)}
								<DownloadRow
									row={entry.row}
									{game}
									unlinked={gamesLoaded && isUnlinkedInstall(entry.row.item, game)}
									onAct={(action) => downloads.act(action, entry.row.item.id)}
									onPlay={() => playGame(game)}
									onOpenFolder={openFolder}
									onLink={() => (linkTarget = entry.row.item)}
								/>
							{/if}
						{/each}
					</ul>
				{/if}
			</div>

			{#if view.panelOpen}
				<FilterPanel
					groups={DOWNLOADS_GROUPS}
					values={view.values}
					choices={STATIC_CHOICES}
					onValue={setValue}
					onClear={clearValues}
					onClose={() => view.setPanelOpen(false)}
				/>
			{/if}
		</div>
	{/if}
{/if}

{#if linkTarget}
	<LinkGameDialog item={linkTarget} {games} onLink={linkToGame} onClose={() => (linkTarget = null)} />
{/if}

<style lang="scss">
	@use "../../components/shared/listview/listview" as *;

	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: 16px;
		align-items: start;
	}

	.main {
		min-width: 0;
	}

	@include filter-panel-collapse {
		.layout {
			grid-template-columns: minmax(0, 1fr);
		}
	}

	.list {
		display: flex;
		flex-direction: column;
		gap: 8px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
</style>
