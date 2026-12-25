<script lang="ts">
	import type { Snippet } from "svelte";
	import Badge from "@components/shared/Badge.svelte";
	import BrowseInput from "@components/shared/BrowseInput.svelte";
	import Button from "@components/shared/Button.svelte";
	import Dropdown from "@components/shared/Dropdown.svelte";
	import Icon from "@components/shared/Icon.svelte";
	import Notice from "@components/shared/Notice.svelte";
	import { OpenFileLocation } from "@lib/api";
	import { plainMessage } from "@lib/plainMessage";
	import { protonDropdownOptions } from "@lib/protonOptions";
	import { notifications } from "@stores/notificationStore";
	import { navigateTo } from "@stores/navigationStore";
	import type { ProtonTool } from "@shared";

	export let currentPrefixName: string;
	export let protonDisplayNames: string[];
	export let protonVersions: ProtonTool[] = [];
	export let chosenProtonName: string;
	export let prefixPath: string;
	export let heroSize: string = "--";
	export let heroGamesLinked: string = "0 games";
	export let heroCreated: string = "Created --";

	const RUNTIME_HELP = "Used for every tool and game in this prefix.";
	const FOLDER_HELP = "The folder that holds this prefix's files.";

	$: protonItems = protonDropdownOptions(protonDisplayNames, protonVersions);
	$: hasProton = protonDisplayNames.length > 0;
	$: hasPrefixPath = prefixPath.trim().length > 0;

	function openVersions() {
		navigateTo("versions");
	}

	async function openPrefixFolder() {
		try {
			await OpenFileLocation(prefixPath);
		} catch (err) {
			notifications.error(`Failed to open file location: ${plainMessage(err)}`);
		}
	}
</script>

<header class="header-card">
	<div class="header-top">
		<Icon name="folder" size={32} class="header-icon" />
		<h2 class="header-name">{currentPrefixName}</h2>
		<div class="runtime-control" title={RUNTIME_HELP}>
			<Dropdown
				options={protonItems}
				bind:value={chosenProtonName}
				placeholder="Choose a Proton version"
			/>
		</div>
	</div>

	<div class="location-row" title={FOLDER_HELP}>
		<BrowseInput id="prefix-path" bind:value={prefixPath} placeholder="Path to Wine prefix" type="folder">
			{#snippet actions()}
				<Button icon="folder_open" disabled={!hasPrefixPath} onclick={openPrefixFolder}>
					Open folder
				</Button>
			{/snippet}
		</BrowseInput>
	</div>

	<div class="facts">
		<Badge icon="hard_drive">{heroSize}</Badge>
		<Badge icon="sports_esports">{heroGamesLinked}</Badge>
		<Badge icon="event">{heroCreated}</Badge>
	</div>

	{#if !hasProton}
		<Notice tone="warning" icon="info">
			<div class="notice-action">
				<p>No Proton installed. Install one on the Versions page.</p>
				<Button size="sm" icon="open_in_new" onclick={openVersions}>Open Versions</Button>
			</div>
		</Notice>
	{/if}
</header>

<style lang="scss">
	.header-card {
		flex: none;
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding: 20px;
		background: var(--bg-surface);
		border: 2px solid var(--glass-border);
		border-radius: var(--radius-lg);

		:global(.header-icon) {
			color: var(--accent-primary);
			flex-shrink: 0;
		}
	}

	.header-top {
		display: flex;
		align-items: center;
		gap: 14px;
		min-width: 0;
	}

	.header-name {
		flex: 1;
		min-width: 0;
		margin: 0;
		font-size: 1.3rem;
		font-weight: 800;
		color: var(--text-main);
		line-height: 1.2;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.runtime-control {
		flex: none;
		width: min(360px, 100%);
	}

	.location-row {
		width: 100%;
	}

	.facts {
		display: flex;
		gap: 8px;
		flex-wrap: wrap;
	}

	.notice-action {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		flex-wrap: wrap;

		p {
			margin: 0;
		}
	}
</style>
