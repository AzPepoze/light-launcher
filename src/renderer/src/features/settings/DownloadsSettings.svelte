<script lang="ts">
	import { onDestroy, onMount } from "svelte";
	import Button from "@components/shared/Button.svelte";
	import Notice from "@components/shared/Notice.svelte";
	import NumberStepper from "@components/shared/NumberStepper.svelte";
	import Section from "@components/shared/Section.svelte";
	import SettingRow from "@components/shared/SettingRow.svelte";
	import ToggleRow from "@components/settings/ToggleRow.svelte";
	import { DOWNLOAD_NUMBER_RANGES, type DownloadNumberKey } from "./downloadsSettings";
	import { DownloadSettingsState } from "./downloadsSettingsState.svelte";

	const downloads = new DownloadSettingsState();

	onMount(() => {
		void downloads.load();
	});

	onDestroy(() => {
		downloads.flush();
	});
</script>

{#snippet numberRow(key: DownloadNumberKey, title: string, help: string)}
	<SettingRow {title} {help}>
		<NumberStepper
			id="download-{key}"
			label={title}
			value={downloads.settings[key]}
			min={DOWNLOAD_NUMBER_RANGES[key].min}
			max={DOWNLOAD_NUMBER_RANGES[key].max}
			onChange={(next) => downloads.setNumber(key, String(next))}
		/>
	</SettingRow>
{/snippet}

<Section
	title="Downloads"
	icon="download"
	help="How game files are fetched. Changes save a moment after you stop editing."
>
	{#if downloads.loadFailed}
		<Notice tone="error" icon="error">
			<p>Could not load the download settings.</p>
		</Notice>
		<div class="retry">
			<Button variant="secondary" icon="refresh" onclick={() => downloads.load()}>Try again</Button>
		</div>
	{/if}

	<fieldset class="fields" disabled={!downloads.loaded}>
		{@render numberRow("connections", "Connections per file", "Parts downloaded at once for each file.")}
		{@render numberRow("maxActive", "Simultaneous downloads", "Files that download at the same time.")}
		{@render numberRow("hostConnections", "Connections per host", "Connections to one site across all downloads.")}
		{@render numberRow("retries", "Retries", "Times a failed request is tried again.")}
		{@render numberRow("speedLimitKBps", "Speed limit (KB/s)", "Total speed for all downloads. 0 means unlimited.")}

		<ToggleRow
			title="Keep archives"
			help="Keep the archive file after it is installed."
			checked={downloads.settings.keepArchives}
			onChange={(enabled) => downloads.setKeepArchives(enabled)}
		/>
	</fieldset>
</Section>

<style lang="scss">
	.fields {
		min-width: 0;
		margin: 0;
		padding: 0;
		border: 0;
	}

	.retry {
		margin-bottom: 12px;
	}
</style>
