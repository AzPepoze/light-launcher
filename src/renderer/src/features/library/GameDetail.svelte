<script lang="ts">
	import { onMount } from "svelte";
	import Button from "@components/shared/Button.svelte";
	import CoverImage from "@components/shared/CoverImage.svelte";
	import ExpandableText from "@components/shared/ExpandableText.svelte";
	import Icon from "@components/shared/Icon.svelte";
	import IconButton from "@components/shared/IconButton.svelte";
	import AppMenu from "@components/shared/AppMenu.svelte";
	import ProgressBar from "@components/shared/ProgressBar.svelte";
	import TransferMeta from "@components/shared/TransferMeta.svelte";
	import Section from "@components/shared/Section.svelte";
	import ImageViewer from "@components/shared/ImageViewer.svelte";
	import ScreenshotImage from "@components/shared/ScreenshotImage.svelte";
	import { tooltip } from "@components/shared/tooltip";
	import { notifications } from "@stores/notificationStore";
	import { gameActivity } from "@stores/gameActivity.svelte";
	import { PLAYING_TEXT, STOP_GAME_TEXT } from "@shared/constants";
	import { openRunPage } from "@stores/navigationStore";
	import { openLibraryTab } from "@stores/libraryTabStore";
	import { OpenFileLocation } from "@lib/api";
	import { plainMessage } from "@lib/plainMessage";
	import { libraryApi } from "../../lib/features/libraryApi";
	import { downloadsApi } from "../../lib/features/downloadsApi";
	import { startLibraryGame } from "../../lib/launchErrors";
	import { useScreenshotUrls } from "../../lib/features/useMedia.svelte";
	import type {
		Game,
		GameChange,
		GameFile,
		DownloadAction,
		LibraryGetResponse,
		SourceAction,
	} from "../../lib/features/types";
	import { ago, playtime } from "../../lib/features/format";
	import { getGamePath } from "../../lib/gameUtils";
	import { loadGameIcon } from "../../lib/iconService";
	import { libraryErrorMessage } from "./libraryError";
	import GameFiles from "./GameFiles.svelte";
	import GameInstall from "./GameInstall.svelte";
	import { launchOptionsForGame } from "./launchSettings";
	import { activeDownloadOf, gameDownloadActions, mainButtonLabel, transferWord } from "./gameDownload";
	import { buildRows } from "../downloads/downloadGroups";
	import { progressTone, progressValue, rowMeta } from "../downloads/rowView";

	let {
		game,
		sourceName,
		actions,
		onRemoveRequest,
		onChanged,
	}: {
		game: Game;
		sourceName: string;
		/** The source's game-scope actions. */
		actions: SourceAction[];
		/** Asks the page to open the remove dialog. Omit where the page cannot remove games. */
		onRemoveRequest?: (game: Game) => void;
		onChanged: (game: Game) => void;
	} = $props();

	let files = $state<GameFile[]>([]);
	let changes = $state<GameChange[]>([]);
	let notes = $state("");
	let runningAction = $state("");
	let refreshingFiles = $state(false);
	let busy = $state(false);
	let titleEl = $state<HTMLElement>();
	/** The real game icon, shown for local games that have no cover art. */
	let gameIcon = $state("");
	/** The screenshot the image viewer shows, or null when it is closed. */
	let viewerIndex = $state<number | null>(null);
	const screenshotUrls = useScreenshotUrls(() =>
		game.screenshots.map((remote, index) => ({
			gameId: game.id,
			index,
			local: game.screenshotLocals[index] ?? null,
			remote
		}))
	);
	const viewerImages = $derived(
		game.screenshots.map((_, index) => ({
			url: screenshotUrls.urls[index] ?? "",
			alt: `Screenshot ${index + 1}`
		}))
	);

	const downloads = gameActivity.downloads;
	/** What the game is doing now: playing, downloading, installing or idle. */
	const activity = $derived(gameActivity.activityOf(game));
	const transferRows = $derived(buildRows(downloads.items, downloads.installs));
	/** The game's newest queued, downloading, paused or installing transfer, or null. */
	const activeRow = $derived(activeDownloadOf(transferRows, game.id));

	/** The install folder, else the exe's path or the saved launch path. Empty when the game has none. */
	const folderPath = $derived(getGamePath(game));

	const metaLine = $derived(
		[game.developer, game.engine, sourceName, game.version ? `v${game.version}` : ""]
			.filter(Boolean)
			.join(" · ")
	);
	const hasAbout = $derived(
		Boolean(game.description || game.tags.length || game.screenshots.length)
	);
	/** The More menu is open. */
	let moreOpen = $state(false);
	/** The "Get the game" card, scrolled to by the Download button. */
	let getGameEl = $state<HTMLElement>();
	const hasArt = $derived(Boolean(game.cover || game.coverLocal));
	/** Tags show a short row until the person asks for the rest. */
	const TAG_PREVIEW_COUNT = 8;
	let showAllTags = $state(false);
	const hiddenTagCount = $derived(Math.max(0, game.tags.length - TAG_PREVIEW_COUNT));
	const visibleTags = $derived(showAllTags ? game.tags : game.tags.slice(0, TAG_PREVIEW_COUNT));

	// A local game with no cover shows its custom or executable icon instead of a generic glyph.
	$effect(() => {
		gameIcon = "";
		if (game.cover || game.coverLocal) return;
		const path = game.exePath || game.localConfig?.GamePath || game.localConfig?.LauncherPath || "";
		if (!path) return;
		let current = true;
		void loadGameIcon(
			path,
			game.localConfig?.CustomIconPath ?? null,
			"low",
			false
		).then((result) => {
			if (current) gameIcon = result.icon;
		});
		return () => {
			current = false;
		};
	});

	onMount(() => {
		titleEl?.focus();
	});

	onMount(async () => {
		notes = game.notes ?? "";
		try {
			const detail = await libraryApi.get(game.id);
			files = detail.files;
			changes = detail.changes;
		} catch (err) {
			notifications.error(libraryErrorMessage(err));
		}
	});

	function openDownloads() {
		openLibraryTab("downloads");
	}

	async function actOnDownload(action: DownloadAction, id: number) {
		try {
			await downloadsApi.act(action, id);
		} catch (err) {
			notifications.error(plainMessage(err));
		}
	}

	function openLaunchSettings() {
		openRunPage(launchOptionsForGame(game));
	}

	async function run(action: () => Promise<unknown>) {
		busy = true;
		try {
			await action();
		} catch (err) {
			notifications.error(libraryErrorMessage(err));
		} finally {
			busy = false;
		}
	}

	/** Shows the page a detail call returned, and keeps the list row in step with it. */
	function applyDetail(detail: LibraryGetResponse) {
		files = detail.files;
		changes = detail.changes;
		onChanged(detail.game);
	}

	/** Runs one game-scope action. A refresh reloads the game and its files. */
	async function runGameAction(action: SourceAction) {
		runningAction = action.id;
		try {
			const result = await libraryApi.runAction(game.source, action.id, game.id);
			if (result.message) notifications.success(result.message);
			if (result.refresh) applyDetail(await libraryApi.get(game.id));
		} catch (err) {
			notifications.error(libraryErrorMessage(err));
		} finally {
			runningAction = "";
		}
	}

	/** Re-reads the source metadata and plugin file ids, then shows the returned page. */
	async function refreshFiles() {
		if (refreshingFiles) return;
		refreshingFiles = true;
		try {
			const detail = await libraryApi.refreshFiles(game.id);
			applyDetail(detail);
			if (!detail.game.filesProblem) notifications.success("Files refreshed.");
		} catch (err) {
			notifications.error(libraryErrorMessage(err));
		} finally {
			refreshingFiles = false;
		}
	}

	function toggleFavorite() {
		run(async () => {
			onChanged(await libraryApi.setFavorite(game.id, !game.favorite));
		});
	}

	function launch() {
		run(() => startLibraryGame(game));
	}

	function stopGame() {
		run(() => gameActivity.stop(game));
	}

	async function openFolder() {
		try {
			await OpenFileLocation(folderPath);
		} catch (err) {
			notifications.error(`Failed to open file location: ${plainMessage(err)}`);
		}
	}

	function toggleMore(event: MouseEvent) {
		event.stopPropagation();
		moreOpen = !moreOpen;
	}

	/** Closes the More menu, then runs the picked item. */
	function chooseMore(action: () => void) {
		moreOpen = false;
		action();
	}

	function scrollToGetGame() {
		getGameEl?.scrollIntoView({ behavior: "smooth", block: "start" });
	}

	function saveNotes() {
		if (notes === (game.notes ?? "")) return;
		run(async () => {
			onChanged(await libraryApi.update(game.id, { notes }));
		});
	}

</script>

<div class="detail">
	<header class="hero">
		<div class="art" class:bare={!hasArt}>
			{#if hasArt}
				<CoverImage {game} />
			{:else if gameIcon}
				<img class="art-icon" src={gameIcon} alt="" />
			{:else}
				<Icon name="videogame_asset" size={48} />
			{/if}
		</div>
		<div class="title-block">
			<h2 bind:this={titleEl} tabindex="-1" use:tooltip={game.title}>{game.title}</h2>
			{#if metaLine}<p class="meta">{metaLine}</p>{/if}
		</div>
	</header>

	<div class="actions">
		{#if activity.kind === "playing"}
			<Button variant="secondary" icon="sports_esports">{PLAYING_TEXT}</Button>
		{:else if activeRow}
			<Button variant="primary" icon="downloading" onclick={openDownloads}>
				{mainButtonLabel(activeRow.transfer)}
			</Button>
		{:else if game.installed && game.exePath}
			<Button variant="primary" icon="play_arrow" disabled={busy} onclick={launch}>Play</Button>
		{:else}
			<Button variant="primary" icon="download" onclick={scrollToGetGame}>Download</Button>
		{/if}
		<Button aria-pressed={game.favorite} disabled={busy} onclick={toggleFavorite}>
			<Icon name={game.favorite ? "star" : "star_border"} size={18} />
			{game.favorite ? "Favorited" : "Favorite"}
		</Button>
		<div class="more">
			<Button
				icon="more_horiz"
				aria-haspopup="menu"
				aria-expanded={moreOpen}
				onclick={toggleMore}
			>
				More
			</Button>
			<AppMenu visible={moreOpen} mode="anchor" onClose={() => (moreOpen = false)}>
				{#if activity.kind === "playing"}
					<button class="menu-item" type="button" onclick={() => chooseMore(stopGame)}>
						<Icon name="stop_circle" size={18} />
						<span>{STOP_GAME_TEXT}</span>
					</button>
				{/if}
				<a class="menu-item menu-link" href={game.url} target="_blank" rel="noreferrer">
					<Icon name="open_in_new" size={18} />
					<span>Open source page</span>
				</a>
				{#if game.installDir}
					<button class="menu-item" type="button" onclick={() => chooseMore(openFolder)}>
						<Icon name="folder_open" size={18} />
						<span>Open folder</span>
					</button>
				{/if}
				{#if game.localConfig || game.exePath}
					<button class="menu-item" type="button" disabled={busy} onclick={() => chooseMore(openLaunchSettings)}>
						<Icon name="tune" size={18} />
						<span>Launch settings</span>
					</button>
				{/if}
				{#if game.sourceKind === "plugin"}
					<button
						class="menu-item"
						type="button"
						disabled={runningAction !== "" || busy || refreshingFiles}
						onclick={() => chooseMore(refreshFiles)}
					>
						<Icon name={refreshingFiles ? "hourglass_top" : "refresh"} size={18} />
						<span>Refresh files</span>
					</button>
				{/if}
				{#each actions as action (action.id)}
					<button
						class="menu-item"
						type="button"
						disabled={runningAction !== "" || busy}
						onclick={() => chooseMore(() => runGameAction(action))}
					>
						{#if action.icon}<Icon name={action.icon} size={18} />{/if}
						<span>{action.label}</span>
					</button>
				{/each}
				{#if onRemoveRequest}
					<div class="menu-divider" role="separator"></div>
					<button class="menu-item danger" type="button" disabled={busy} onclick={() => chooseMore(() => onRemoveRequest(game))}>
						<Icon name="delete" size={18} />
						<span>Remove from library</span>
					</button>
				{/if}
			</AppMenu>
		</div>
	</div>

	<div class="card-wrap" bind:this={getGameEl}>
		<Section title="Get the game">
			<div class="stack">
				{#if activeRow}
					{@const transfer = activeRow.transfer}
					{@const meta = rowMeta(transfer)}
					{@const name = activeRow.item.filename}
					{@const id = activeRow.item.id}
					<div class="active-download">
						<div class="active-head">
							<p class="active-line">
								<span class="active-word">{transferWord(transfer)}</span>
								<span class="active-name" use:tooltip={name}>{name}</span>
							</p>
							<div class="active-actions">
								{#each gameDownloadActions(activeRow) as item (item.action)}
									<IconButton
										icon={item.icon}
										label={item.label}
										tone={item.action === "cancel" ? "danger" : "default"}
										onclick={() => actOnDownload(item.action, id)}
									/>
								{/each}
							</div>
						</div>
						<ProgressBar
							value={progressValue(transfer)}
							tone={progressTone(transfer.state)}
							active={transfer.state === "active"}
							label="Progress for {name}"
						/>
						<TransferMeta
							speed={meta.speed}
							eta={meta.eta}
							done={meta.done}
							total={meta.total}
							percent={transfer.percent}
						/>
					</div>
				{/if}
				<GameFiles
					gameId={game.id}
					{files}
					problem={game.filesProblem}
					source={game.source}
					sourceLabel={sourceName}
					onretry={refreshFiles}
					{activeRow}
				/>
				<GameInstall {game} hasFiles={files.length > 0} {onChanged} />
			</div>
		</Section>
	</div>

	{#if hasAbout}
		<Section title="About">
			<div class="stack">
				{#if game.tags.length}
					<div class="tags-block">
						<ul class="tags" aria-label="Tags">
							{#each visibleTags as tag (tag)}
								<li>{tag}</li>
							{/each}
						</ul>
						{#if hiddenTagCount > 0 || showAllTags}
							<Button
								variant="text"
								size="sm"
								icon={showAllTags ? "expand_less" : "expand_more"}
								aria-expanded={showAllTags}
								onclick={() => (showAllTags = !showAllTags)}
							>
								{showAllTags ? "Show fewer tags" : `Show all ${game.tags.length} tags`}
							</Button>
						{/if}
					</div>
				{/if}

				{#if game.description}
					<ExpandableText text={game.description} />
				{/if}

				{#if game.screenshots.length}
					<ul class="shots" aria-label="Screenshots">
						{#each game.screenshots as shot, index (shot)}
							<li>
								<button
									class="shot"
									type="button"
									aria-label="Open screenshot {index + 1}"
									onclick={() => (viewerIndex = index)}
								>
									<ScreenshotImage
										gameId={game.id}
										{index}
										local={game.screenshotLocals[index] ?? null}
										remote={shot}
									/>
								</button>
							</li>
						{/each}
					</ul>
				{/if}
			</div>
		</Section>
	{/if}

	{#if viewerIndex !== null}
		<ImageViewer
			images={viewerImages}
			index={viewerIndex}
			onIndexChange={(next) => (viewerIndex = next)}
			onClose={() => (viewerIndex = null)}
		/>
	{/if}

	<Section title="Your stats">
		<div class="stack">
			<dl class="stats">
				<div>
					<dt>Played</dt>
					<dd>{playtime(game.playtimeS)}</dd>
				</div>
				<div>
					<dt>Last played</dt>
					<dd>{ago(game.lastPlayedAt)}</dd>
				</div>
			</dl>
			<h4 class="sub-title" id="notes-title">Notes</h4>
			<textarea
				aria-labelledby="notes-title"
				class="input"
				rows="4"
				bind:value={notes}
				onblur={saveNotes}
				placeholder="Write a note about this game"
			></textarea>
		</div>
	</Section>

	{#if changes.length}
		<Section title="Changes">
			<ul class="changes">
				{#each changes as change (change.id)}
					<li>
						<span>{change.from ?? "?"} → {change.to ?? "?"}</span>
						<span class="muted">{ago(change.checkedAt)}</span>
					</li>
				{/each}
			</ul>
		</Section>
	{/if}
</div>

<style lang="scss">
	/* The hero bleeds to the drawer edges; everything below it keeps the drawer's side padding. */
	.detail {
		display: flex;
		flex-direction: column;
		gap: 16px;
		min-width: 0;
		padding: 0 20px;
	}

	.hero {
		position: relative;
		margin: 0 -20px;
		min-width: 0;
	}

	/* The art runs to the top edge and fades into the drawer surface below. */
	.art {
		position: relative;
		height: 240px;
		overflow: hidden;
		display: flex;
		align-items: center;
		justify-content: center;
		background: var(--bg-elevated);
		color: var(--text-muted);

		&::after {
			content: "";
			position: absolute;
			inset: 0;
			background: linear-gradient(to bottom, transparent 40%, var(--bg-surface) 100%);
			pointer-events: none;
		}

		&.bare {
			height: 160px;
		}
	}

	.art-icon {
		width: 40%;
		height: 40%;
		object-fit: contain;
	}

	.title-block {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 1;
		display: flex;
		flex-direction: column;
		gap: 4px;
		min-width: 0;
		padding: 0 20px;
	}

	.hero:has(.art.bare) .title-block {
		position: static;
		padding-top: 12px;
	}

	/* Two lines at most; the full title shows in the tooltip. */
	h2 {
		margin: 0;
		font-size: 22px;
		font-weight: 700;
		line-height: 1.25;
		overflow-wrap: anywhere;
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		overflow: hidden;
		text-shadow: 0 2px 12px rgb(0 0 0 / 0.5);

		&:focus {
			outline: none;
		}
	}

	.meta {
		margin: 0;
		font-size: 0.95rem;
		color: var(--text-muted);
	}

	.muted {
		margin: 0;
		color: var(--text-muted);
		font-size: 0.875rem;
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
	}

	.more {
		position: relative;
	}

	.menu-link {
		text-decoration: none;
	}

	.active-download {
		display: flex;
		flex-direction: column;
		gap: 10px;
		min-width: 0;
		padding: 10px;
		border-radius: var(--radius-md);
		background: var(--bg-surface);
	}

	.active-head {
		display: flex;
		align-items: center;
		gap: 8px;
		min-width: 0;
	}

	.active-line {
		display: flex;
		align-items: baseline;
		flex: 1;
		gap: 6px;
		min-width: 0;
		margin: 0;
		font-size: 0.95rem;
		font-weight: 600;
	}

	.active-word {
		flex-shrink: 0;
	}

	.active-name {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.active-actions {
		display: flex;
		flex-shrink: 0;
		gap: 4px;
	}

	.card-wrap {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}

	.stack {
		display: flex;
		flex-direction: column;
		gap: 20px;
		min-width: 0;
	}

	.stats {
		display: flex;
		flex-wrap: wrap;
		gap: 14px 32px;
		margin: 0;

		div {
			min-width: 0;
		}

		dt {
			font-size: 0.8rem;
			color: var(--text-muted);
		}

		dd {
			margin: 2px 0 0;
			font-size: 0.95rem;
			font-weight: 600;
			overflow-wrap: anywhere;
		}
	}

	.tags-block {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 6px;
	}

	.tags {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		list-style: none;
		margin: 0;
		padding: 0;

		li {
			font-size: 0.875rem;
			padding: 3px 10px;
			border-radius: var(--radius-pill);
			background: var(--bg-elevated);
			color: var(--text-muted);
		}
	}

	.shots {
		display: flex;
		gap: 10px;
		overflow-x: auto;
		scroll-snap-type: x proximity;
		list-style: none;
		margin: 0;
		padding: 0 0 4px;

		li {
			flex: 0 0 240px;
			scroll-snap-align: start;
		}
	}

	/* The screenshot is a button; it keeps the image's size and radius. */
	.shot {
		display: block;
		width: 100%;
		padding: 0;
		border: none;
		border-radius: var(--radius-sm);
		background: none;
		cursor: zoom-in;

		&:focus-visible {
			outline: 2px solid var(--accent-primary);
			outline-offset: 2px;
		}
	}

	/* Notes keep a fixed box: long text scrolls inside it instead of growing the panel. */
	textarea {
		resize: vertical;
		max-height: 240px;
		font-size: 1rem;
	}

	.changes {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 6px;
		font-size: 0.875rem;

		li {
			display: flex;
			justify-content: space-between;
			gap: 12px;
		}
	}
</style>
