<script lang="ts">
	import Button from "@components/shared/Button.svelte";
	import EmptyState from "@components/shared/EmptyState.svelte";
	import Section from "@components/shared/Section.svelte";
	import SettingRow from "@components/shared/SettingRow.svelte";
	import type { SettingsState } from "./settingsState.svelte";

	let { settings } = $props<{ settings: SettingsState }>();
	const appSettings = $derived(settings.appSettings);

	function getBaseName(path: string): string {
		return path.split("/").pop()?.replace(".exe", "") || path;
	}
</script>

<Section
	title="Hidden games"
	icon="block"
	help="Games you hid from dynamic scans. Restore one to show it in your Library again."
>
	{#if appSettings.Blacklist && appSettings.Blacklist.length > 0}
		<div class="hidden-list">
			{#each appSettings.Blacklist as path (path)}
				<SettingRow title={getBaseName(path)} help={path}>
					<Button
						variant="secondary"
						size="sm"
						icon="settings_backup_restore"
						tooltip="Restore game"
						onclick={() => settings.restoreGame(path)}
					>
						Restore
					</Button>
				</SettingRow>
			{/each}
		</div>
	{:else}
		<EmptyState framed icon="done_all" title="No games are hidden" hint="Games you hide from a scan show up here." />
	{/if}
</Section>

<style lang="scss">
	.hidden-list {
		max-height: 320px;
		overflow-y: auto;
		padding-right: 4px;

		&::-webkit-scrollbar {
			width: 6px;
		}
		&::-webkit-scrollbar-track {
			background: transparent;
		}
		&::-webkit-scrollbar-thumb {
			background: rgba(255, 102, 171, 0.2);
			border-radius: 4px;
		}
	}
</style>
