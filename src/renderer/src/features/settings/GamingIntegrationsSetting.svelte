<script lang="ts">
	import Button from "@components/shared/Button.svelte";
	import Section from "@components/shared/Section.svelte";
	import SettingRow from "@components/shared/SettingRow.svelte";
	import ToggleRow from "@components/settings/ToggleRow.svelte";
	import SettingsTextField from "@components/settings/SettingsTextField.svelte";
	import type { SettingsState } from "./settingsState.svelte";

	let { settings } = $props<{ settings: SettingsState }>();
	const appSettings = $derived(settings.appSettings);
	const savingDiscordId = $derived(settings.savingDiscordId);
</script>

<Section
	title="Game activity & integrations"
	icon="sports_esports"
	help="Playtime history and Discord Rich Presence for your games."
>
	<ToggleRow
		title="Playtime & recent games"
		help="Track recent launches and playtime for the Game Manager. Running-session controls still work when this is disabled."
		checked={appSettings.TrackPlaytime !== false}
		onChange={() => settings.togglePlaytimeTracking()}
	/>

	<ToggleRow
		title="Discord Rich Presence"
		help="Show the running game and session time in Discord. Presence can stay on after the launcher window closes."
		checked={appSettings.DiscordRichPresence !== false}
		onChange={() => settings.toggleDiscordPresence()}
	/>

	<SettingRow
		title="Discord application ID"
		help="Used for Rich Presence. You can also set LIGHT_LAUNCHER_DISCORD_CLIENT_ID. If Discord is closed, launch continues normally."
	>
		<div class="client-id">
			<SettingsTextField
				value={settings.discordClientId}
				oninput={(text) => settings.setDiscordClientId(text)}
				placeholder="Discord application client ID"
				aria-label="Discord application client ID"
				monospace
			/>
			<Button variant="secondary" icon="save" loading={savingDiscordId} onclick={() => settings.saveDiscordClientId()}>
				{savingDiscordId ? "Saving..." : "Save"}
			</Button>
		</div>
	</SettingRow>
</Section>

<style lang="scss">
	.client-id {
		display: flex;
		gap: 10px;
		width: min(420px, 100%);
	}
</style>
