<script lang="ts">
	import { onMount } from "svelte";
	import Button from "@components/shared/Button.svelte";
	import EmptyState from "@components/shared/EmptyState.svelte";
	import Section from "@components/shared/Section.svelte";
	import SettingRow from "@components/shared/SettingRow.svelte";
	import SettingsTextField from "@components/settings/SettingsTextField.svelte";
	import SettingsNote from "@components/settings/SettingsNote.svelte";
	import ScanFolderRow from "@components/settings/ScanFolderRow.svelte";
	import { gamesInFolder } from "@lib/features/scanFolders";
	import { pluginFolderMatches, pluginFolderWarning } from "./pluginFolders";
	import type { SettingsState } from "./settingsState.svelte";

	let { settings } = $props<{ settings: SettingsState }>();

	onMount(() => {
		// The rows warn when a folder is one a plugin uses. UpdatesSettings usually loads the same
		// overview first; this covers a page that renders this section on its own.
		if (settings.sources.length === 0) void settings.loadSources();
	});
</script>

<Section
	title="Game folders"
	icon="folder_shared"
	help="The launcher looks for game programs (.exe files) in these folders. Each folder shows how many games it found."
>
	<SettingsNote>
		Games installed by plugins (F95, itch.io) are already in your Library. You do not need to add
		their download folder here.
	</SettingsNote>

	{#if settings.watched.length > 0}
		<ul class="folder-list">
			{#each settings.watched as folder (folder)}
				{@const config = settings.configFor(folder)}
				{@const pluginWarnings = [
					...new Set(pluginFolderMatches(folder, settings.sources).map(pluginFolderWarning))
				]}
				<ScanFolderRow
					{folder}
					depth={config.Depth}
					excludeNames={config.ExcludeNames ?? []}
					gamesFound={gamesInFolder(settings.groups, folder)}
					{pluginWarnings}
					rescanNote={settings.rescanNotes[folder] ?? ""}
					rescanning={settings.rescanningFolder === folder}
					onRescan={() => settings.rescanFolder(folder)}
					onRemove={() => settings.removeFolder(folder)}
					onSaved={() => settings.folderSaved()}
				/>
			{/each}
		</ul>
	{:else}
		<EmptyState framed icon="folder_off" title="No game folders yet" hint="Add a folder to find your games." />
	{/if}

	<SettingRow
		title="Add a folder"
		help={settings.canPickFolder ? "Choose a folder on this computer." : "Type the full path to the folder."}
	>
		{#if settings.canPickFolder}
			<Button variant="primary" icon="add" loading={settings.adding} onclick={() => settings.pickAndAddFolder()}>
				{settings.adding ? "Adding..." : "Choose folder"}
			</Button>
		{:else}
			<div class="add-row">
				<SettingsTextField
					id="new-folder-path"
					value={settings.pathInput}
					oninput={(text) => (settings.pathInput = text)}
					placeholder="Full path to the folder"
					aria-label="Folder path"
					invalid={settings.addError !== ""}
					aria-describedby={settings.addError ? "add-folder-error" : undefined}
					onkeydown={(event) => {
						if (event.key === "Enter") settings.addFolder(settings.pathInput);
					}}
				/>
				<Button variant="primary" icon="add" loading={settings.adding} onclick={() => settings.addFolder(settings.pathInput)}>
					{settings.adding ? "Adding..." : "Add folder"}
				</Button>
			</div>
		{/if}
	</SettingRow>
	{#if settings.addError}
		<p class="error" id="add-folder-error" role="alert">{settings.addError}</p>
	{/if}
</Section>

<style lang="scss">
	.folder-list {
		display: flex;
		flex-direction: column;
		gap: 12px;
		margin: 0;
		padding: 0;
	}

	.add-row {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		justify-content: flex-end;
		width: min(560px, 100%);
	}

	.error {
		margin: 0;
		font-size: 0.875rem;
		color: var(--danger);
	}
</style>
