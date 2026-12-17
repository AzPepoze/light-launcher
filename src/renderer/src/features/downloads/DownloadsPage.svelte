<script lang="ts">
	import { onMount } from "svelte";
	import Button from "@components/shared/Button.svelte";
	import EmptyState from "@components/shared/EmptyState.svelte";
	import LoadingState from "@components/shared/LoadingState.svelte";
	import Notice from "@components/shared/Notice.svelte";
	import { OpenFileLocation, PickFolder } from "@lib/api";
	import { DOWNLOAD_COPY, DOWNLOADS_LIST_TEXT, FILTER_TEXT } from "@lib/constants";
	import { STATIC_CHOICES, patchListValue, patchListView } from "@components/shared/listview/listHelpers";
	import ListPage from "@components/shared/listview/ListPage.svelte";
	import ListToolbar from "@components/shared/listview/ListToolbar.svelte";
	import type { ListFilterValue } from "@components/shared/listview/listTypes";
	import { activeValueCount } from "@components/shared/listview/listQuery";
	import { createListView } from "@components/shared/listview/listViewState.svelte";
	import { notifications } from "@stores/notificationStore";
	import { gameActivity } from "@stores/gameActivity.svelte";
	import { downloadsApi } from "../../lib/features/downloadsApi";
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

	/** A download row waiting for the person to pick its game. onPick runs with the game they chose. */
	interface GamePick {
		item: DownloadItem;
		onPick: (gameId: number) => Promise<void>;
	}

	const downloads = gameActivity.downloads;

	let finishedOpen = $state(false);
	let controls: { focusInput: () => void } | undefined = $state();
	let games = $state<Game[]>([]);
	let gamesLoaded = $state(false);
	let gamePick = $state<GamePick | null>(null);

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

	/** Asks for a game, then runs the row action with the game the person picks. */
	function askGame(item: DownloadItem, onPick: (gameId: number) => Promise<void>) {
		gamePick = { item, onPick };
	}

	async function pickedGame(gameId: number) {
		const pick = gamePick;
		gamePick = null;
		if (pick) await runRowAction(() => pick.onPick(gameId));
	}

	/** Errors go to the notification store. The games and the rows are read again after the action. */
	async function runRowAction(action: () => Promise<void>) {
		try {
			await action();
		} catch (err) {
			notifications.error(plainMessage(err));
			return;
		}
		await Promise.all([loadGames(), downloads.load({ silent: true })]);
	}

	async function pickFolder(): Promise<string> {
		try {
			return await PickFolder();
		} catch (err) {
			notifications.error(plainMessage(err));
			return "";
		}
	}

	async function installRow(item: DownloadItem) {
		if (item.gameId === null) {
			askGame(item, (gameId) => downloadsApi.install(item.id, gameId));
			return;
		}
		await runRowAction(() => downloadsApi.install(item.id, 0));
	}

	async function linkRowFolder(item: DownloadItem) {
		const folder = await pickFolder();
		if (!folder) return;
		const gameId = item.gameId;
		if (gameId === null) {
			askGame(item, (picked) => linkInstall(item.id, folder, picked));
			return;
		}
		await runRowAction(() => linkInstall(item.id, folder, gameId));
	}

	function linkInstalledRow(item: DownloadItem) {
		const folder = item.installDir;
		if (folder === null) return;
		askGame(item, (gameId) => linkInstall(item.id, folder, gameId));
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
		<ListPage
			groups={DOWNLOADS_GROUPS}
			values={view.values}
			choices={STATIC_CHOICES}
			onValue={setValue}
			onClear={clearValues}
			panelOpen={view.panelOpen}
			onClosePanel={() => view.setPanelOpen(false)}
		>
			{#snippet toolbar()}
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
			{/snippet}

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
									onLink={() => linkInstalledRow(entry.row.item)}
									onInstall={() => installRow(entry.row.item)}
									onLinkFolder={() => linkRowFolder(entry.row.item)}
								/>
							{/if}
						{/each}
					</ul>
				{/if}
		</ListPage>
	{/if}
{/if}

{#if gamePick}
	<LinkGameDialog item={gamePick.item} {games} onPick={pickedGame} onClose={() => (gamePick = null)} />
{/if}

<style lang="scss">
	.list {
		display: flex;
		flex-direction: column;
		gap: 8px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
</style>
