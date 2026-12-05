<script lang="ts">
	import Button from "@components/shared/Button.svelte";
	import IconButton from "@components/shared/IconButton.svelte";
	import Section from "@components/shared/Section.svelte";
	import SettingRow from "@components/shared/SettingRow.svelte";
	import SettingsTextField from "@components/settings/SettingsTextField.svelte";
	import type { SettingsState } from "./settingsState.svelte";

	const DEFAULT_PREFIX_DIR = "~/.config/light-launcher/prefixes";

	let { settings }: { settings: SettingsState } = $props();

	const savedDir = $derived(settings.appSettings.CustomPrefixDir ?? "");
	let draft = $state("");
	const dirty = $derived(draft.trim() !== savedDir);

	// Keeps the draft in step when the saved folder changes, for example after Browse.
	$effect(() => {
		draft = savedDir;
	});
</script>

<Section
	title="Wine prefix storage"
	icon="folder_special"
	help="Wine prefixes can take dozens of gigabytes. Use a folder on another drive or partition for more space."
>
	<SettingRow title="Wine prefix location" help="Leave empty to use the default folder.">
		<div class="prefix-field">
			<SettingsTextField
				value={draft}
				oninput={(text) => (draft = text)}
				placeholder={DEFAULT_PREFIX_DIR}
				aria-label="Wine prefix folder"
				monospace
				disabled={settings.loading}
			/>
			<Button
				size="sm"
				icon="save"
				loading={settings.savingPrefixDir}
				disabled={settings.loading || !dirty}
				onclick={() => void settings.savePrefixDirectory(draft)}
			>
				Save
			</Button>
			<IconButton
				icon="folder_open"
				label="Browse folder"
				disabled={settings.loading || settings.savingPrefixDir}
				onclick={() => settings.browsePrefixDirectory()}
			/>
			{#if savedDir}
				<Button
					size="sm"
					icon="restore"
					disabled={settings.loading || settings.savingPrefixDir}
					onclick={() => settings.resetPrefixDirectory()}
				>
					Reset to default
				</Button>
			{/if}
		</div>
	</SettingRow>
</Section>

<style lang="scss">
	.prefix-field {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		flex-wrap: wrap;
		gap: 8px;
		min-width: 0;
		width: min(560px, 100%);
	}
</style>
