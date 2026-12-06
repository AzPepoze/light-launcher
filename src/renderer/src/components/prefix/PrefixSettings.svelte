<script lang="ts">
	import Badge from "@components/shared/Badge.svelte";
	import BrowseInput from "@components/shared/BrowseInput.svelte";
	import Button from "@components/shared/Button.svelte";
	import Dropdown from "@components/shared/Dropdown.svelte";
	import Notice from "@components/shared/Notice.svelte";
	import Section from "@components/shared/Section.svelte";
	import { protonDropdownOptions } from "@lib/protonOptions";
	import { navigateTo } from "@stores/navigationStore";
	import type { ProtonTool } from "@shared";

	let {
		protonDisplayNames,
		protonVersions = [],
		chosenProtonName = $bindable(),
		prefixPath = $bindable(),
		sizeLabel = "--",
		createdLabel = "Created --"
	}: {
		protonDisplayNames: string[];
		protonVersions?: ProtonTool[];
		chosenProtonName: string;
		prefixPath: string;
		sizeLabel?: string;
		createdLabel?: string;
	} = $props();

	const protonItems = $derived(protonDropdownOptions(protonDisplayNames, protonVersions));
	const hasProton = $derived(protonDisplayNames.length > 0);

	function openVersions() {
		navigateTo("versions");
	}
</script>

<div class="prefix-settings">
	<Section title="Runtime" help="Proton runs the games and tools in this prefix.">
		{#if hasProton}
			<div class="runtime-field">
				<span class="field-title">Proton version</span>
				<span class="field-help">Used for every tool and game in this prefix.</span>
				<div class="runtime-control">
					<Dropdown
						options={protonItems}
						bind:value={chosenProtonName}
						placeholder="Choose a Proton version"
					/>
				</div>
			</div>
		{:else}
			<Notice tone="warning" icon="info">
				<div class="notice-action">
					<p>No Proton installed. Install one on the Versions page.</p>
					<Button size="sm" icon="open_in_new" onclick={openVersions}>Open Versions</Button>
				</div>
			</Notice>
		{/if}
	</Section>

	<Section title="Location" help="The folder that holds this prefix's files.">
		<div class="location-field">
			<label class="field-label" for="prefix-path">Prefix folder</label>
			<BrowseInput
				id="prefix-path"
				bind:value={prefixPath}
				placeholder="Path to Wine prefix"
				type="folder"
			/>
		</div>
		<div class="facts">
			<Badge icon="hard_drive">{sizeLabel}</Badge>
			<Badge icon="event">{createdLabel}</Badge>
		</div>
	</Section>
</div>

<style lang="scss">
	.prefix-settings {
		display: flex;
		flex-direction: column;
		gap: 20px;
		min-width: 0;
	}

	.runtime-field {
		display: flex;
		flex-direction: column;
		gap: 4px;
		align-items: flex-start;
	}

	.field-title {
		font-size: 0.95rem;
		font-weight: 600;
		color: var(--text-main);
	}

	.field-help {
		font-size: 0.85rem;
		color: var(--text-muted);
	}

	.runtime-control {
		width: min(360px, 100%);
		margin: 8px 0;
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

	.location-field {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.field-label {
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--text-main);
	}

	.facts {
		display: flex;
		gap: 8px;
		flex-wrap: wrap;
		margin-top: 8px;
	}
</style>
