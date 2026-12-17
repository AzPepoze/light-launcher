<script lang="ts">
	import { onMount } from "svelte";
	import Button from "@components/shared/Button.svelte";
	import EmptyState from "@components/shared/EmptyState.svelte";
	import LoadingState from "@components/shared/LoadingState.svelte";
	import Notice from "@components/shared/Notice.svelte";
	import { OpenFileLocation } from "@lib/api";
	import { DOWNLOAD_COPY } from "@lib/constants";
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

	const downloads = gameActivity.downloads;

	let finishedOpen = $state(false);
	let controls: { focusInput: () => void } | undefined = $state();
	let games = $state<Game[]>([]);
	let gamesLoaded = $state(false);
	let linkTarget = $state<DownloadItem | null>(null);

	const rows = $derived(buildRows(downloads.items, downloads.installs));
	const groups = $derived(groupRows(rows));
	const entries = $derived(listEntries(groups, finishedOpen));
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
{/if}

{#if linkTarget}
	<LinkGameDialog item={linkTarget} {games} onLink={linkToGame} onClose={() => (linkTarget = null)} />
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
