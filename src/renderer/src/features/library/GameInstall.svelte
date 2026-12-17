<script lang="ts">
	import Button from "@components/shared/Button.svelte";
	import ProgressBar from "@components/shared/ProgressBar.svelte";
	import { tooltip } from "@components/shared/tooltip";
	import { notifications } from "@stores/notificationStore";
	import { gameActivity } from "@stores/gameActivity.svelte";
	import { PickFile, PickFileCustom } from "@lib/api";
	import { ARCHIVE_FILE_FILTERS, INSTALL_COPY } from "@lib/constants";
	import { splitPath } from "@lib/paths";
	import { libraryApi } from "../../lib/features/libraryApi";
	import type { Game } from "../../lib/features/types";
	import { libraryErrorMessage } from "./libraryError";

	let {
		game,
		onChanged
	}: { game: Game; onChanged: (game: Game) => void } = $props();

	const PERCENT_SCALE = 100;

	let sourceUrl = $state("");
	let linking = $state(false);
	let folderPath = $state("");
	let showFolderField = $state(false);
	let linkingFolder = $state(false);
	let changingExe = $state(false);
	let startingInstall = $state(false);

	const activity = $derived(gameActivity.activityOf(game));
	const installing = $derived(activity.kind === "installing");
	const installPercent = $derived(activity.kind === "installing" ? activity.percent : null);
	const installValue = $derived(installPercent === null ? null : installPercent / PERCENT_SCALE);
	const installBusy = $derived(startingInstall || installing);

	let wasInstalling = false;

	$effect(() => {
		if (installing) wasInstalling = true;
		else if (wasInstalling) {
			wasInstalling = false;
			void reloadGame();
		}
	});

	/** An install changes the game's folder, so the page reads the game again. */
	async function reloadGame() {
		try {
			const detail = await libraryApi.get(game.id);
			onChanged(detail.game);
		} catch (err) {
			notifications.error(libraryErrorMessage(err));
		}
	}

	async function changeExecutable() {
		changingExe = true;
		try {
			const picked = await PickFile();
			if (!picked) return;
			onChanged(await libraryApi.update(game.id, { exePath: picked }));
			notifications.success("Launch executable saved.");
		} catch (err) {
			notifications.error(libraryErrorMessage(err));
		} finally {
			changingExe = false;
		}
	}

	async function linkFolder(path: string) {
		const folder = path.trim();
		if (!folder) {
			notifications.error("Enter a folder path.");
			return;
		}
		linkingFolder = true;
		try {
			onChanged(await libraryApi.linkFolder(game.id, folder));
			notifications.success("Linked folder.");
			folderPath = "";
			showFolderField = false;
		} catch (err) {
			notifications.error(libraryErrorMessage(err));
		} finally {
			linkingFolder = false;
		}
	}

	async function pickFolder() {
		const shell = window.llShell;
		if (!shell?.pickFolder) {
			showFolderField = true;
			return;
		}
		try {
			const picked = await shell.pickFolder();
			if (picked) await linkFolder(picked);
		} catch (err) {
			notifications.error(libraryErrorMessage(err));
		}
	}

	/** Picks an archive and starts its install. The progress comes from the game's activity. */
	async function installFromFile() {
		try {
			const picked = await PickFileCustom(INSTALL_COPY.pickArchiveTitle, ARCHIVE_FILE_FILTERS);
			if (!picked) return;
			startingInstall = true;
			await libraryApi.installFile(game.id, picked);
		} catch (err) {
			notifications.error(libraryErrorMessage(err));
		} finally {
			startingInstall = false;
		}
	}

	async function linkSource() {
		const url = sourceUrl.trim();
		if (!url) return;
		linking = true;
		try {
			onChanged(await libraryApi.linkSource(game.id, url));
			notifications.success("Linked to the source page.");
			sourceUrl = "";
		} catch (err) {
			notifications.error(libraryErrorMessage(err));
		} finally {
			linking = false;
		}
	}
</script>

<section>
	<h4 class="sub-title">Install</h4>

	{#if game.installDir}
		<p class="path" use:tooltip={game.installDir}>{game.installDir}</p>
	{:else}
		<p class="muted">{INSTALL_COPY.notInstalled}</p>
	{/if}

	<div class="link">
		{#if !game.installDir}
			<Button size="sm" disabled={installBusy} onclick={installFromFile}>{INSTALL_COPY.installFromFile}</Button>
		{/if}
		<Button size="sm" disabled={linkingFolder} onclick={pickFolder}>Link folder</Button>
		{#if showFolderField}
			<input
				class="input"
				bind:value={folderPath}
				placeholder="/path/to/game"
				aria-label="Game folder"
				onkeydown={(event) => event.key === "Enter" && linkFolder(folderPath)}
			/>
			<Button size="sm" disabled={linkingFolder} onclick={() => linkFolder(folderPath)}>Link</Button>
			<Button size="sm" onclick={() => (showFolderField = false)}>Cancel</Button>
		{/if}
	</div>

	{#if installing}
		<ProgressBar value={installValue} active label={INSTALL_COPY.installing} />
	{/if}

	<div class="exe-row">
		<div class="exe-text">
			<span class="label">Launch executable</span>
			{#if game.exePath}
				{@const exe = splitPath(game.exePath)}
				<span class="exe-name">{exe.name}</span>
				<span class="exe-folder" use:tooltip={exe.folder}>{exe.folder}</span>
			{:else}
				<span class="muted">Not set</span>
			{/if}
		</div>
		<Button size="sm" disabled={changingExe} onclick={changeExecutable}>Change</Button>
	</div>

	<div class="link">
		<label class="source-field">
			<span>Link a source page</span>
			<input class="input" type="url" bind:value={sourceUrl} placeholder="https://..." />
		</label>
		<Button size="sm" disabled={!sourceUrl.trim() || linking} onclick={linkSource}>Link</Button>
	</div>
</section>

<style lang="scss">
	section {
		display: flex;
		flex-direction: column;
		gap: 10px;

		p {
			margin: 0;
		}
	}

	.path {
		font-family: monospace;
		font-size: 0.875rem;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.muted {
		color: var(--text-muted);
		font-size: 0.875rem;
	}

	.exe-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		min-width: 0;
	}

	.exe-text {
		display: flex;
		flex-direction: column;
		gap: 2px;
		flex: 1 1 auto;
		min-width: 0;
	}

	.label {
		font-size: 0.8rem;
		color: var(--text-muted);
	}

	.exe-name {
		font-weight: 600;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.exe-folder {
		font-family: monospace;
		font-size: 0.8rem;
		color: var(--text-muted);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.link {
		display: flex;
		align-items: flex-end;
		gap: 8px;
		flex-wrap: wrap;
	}

	.source-field {
		display: flex;
		flex-direction: column;
		gap: 4px;
		flex: 1 1 260px;
		min-width: 0;
		font-size: 0.875rem;
		color: var(--text-muted);
	}
</style>
