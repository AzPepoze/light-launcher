<script lang="ts">
	import PageHeader from "@components/shared/PageHeader.svelte";
	import Button from "@components/shared/Button.svelte";
	import Badge from "@components/shared/Badge.svelte";
	import EmptyState from "@components/shared/EmptyState.svelte";
	import { tooltip } from "@components/shared/tooltip";
	import ActiveFilterChips from "@components/shared/listview/ActiveFilterChips.svelte";
	import FilterPanel from "@components/shared/listview/FilterPanel.svelte";
	import ListToolbar from "@components/shared/listview/ListToolbar.svelte";
	import { activeValueCount, applyListView } from "@components/shared/listview/listQuery";
	import type { GroupChoices, ListFilterValue } from "@components/shared/listview/listTypes";
	import { createListView, type ListViewFilters } from "@components/shared/listview/listViewState.svelte";
	import { ScanProtonVersions, OpenURL } from "@lib/api";
	import { VERSIONS_LIST_TEXT } from "@lib/constants";
	import * as core from "@shared";
	import { notifications } from "@stores/notificationStore";
	import { onMount } from "svelte";
	import { createLogger } from "@lib/logger";
	import { VERSIONS_LIST_DEFAULTS, VERSION_SORT_OPTIONS, versionGroups, versionListSpec } from "./versionsListSpec";

	import externalIcon from "@icons/protron_forked.png";
	import steamIcon from "@icons/steam.png";

	const log = createLogger("Versions");

	const listView = createListView("versions", VERSIONS_LIST_DEFAULTS);
	const noChoices: GroupChoices = {
		choicesLoaded: () => true,
		choicesLoading: () => false,
		choicesFailed: () => false,
		refreshChoices: () => {},
		searchChoices: () => {},
		choiceQuery: () => ""
	};

	let protonVersions = $state<core.ProtonTool[]>([]);
	let isLoading = $state(true);

	const groups = $derived(versionGroups(protonVersions));
	const visibleVersions = $derived(applyListView(protonVersions, versionListSpec, listView));
	const activeCount = $derived(activeValueCount(listView.values));

	onMount(async () => {
		loadInstalledVersions();
	});

	async function loadInstalledVersions() {
		isLoading = true;
		try {
			protonVersions = await ScanProtonVersions();
		} catch (err) {
			log.error("Failed to scan versions", err);
			notifications.error("Failed to scan versions");
		} finally {
			isLoading = false;
		}
	}

	function openExternal(url: string) {
		OpenURL(url);
	}

	/** Writes the given parts of the list view and keeps the rest. */
	function patchView(next: Partial<ListViewFilters>) {
		listView.update({
			search: listView.search,
			sort: listView.sort,
			order: listView.order,
			values: listView.values,
			...next
		});
	}

	function setValue(key: string, value: ListFilterValue) {
		patchView({ values: { ...listView.values, [key]: value } });
	}

	function clearValues() {
		patchView({ values: {} });
	}

	function togglePanel() {
		listView.setPanelOpen(!listView.panelOpen);
	}
</script>

<div class="versions-container">
	<PageHeader title="Proton Versions" icon={externalIcon} isCustomIcon={true} subtitle="{protonVersions.length} installed">
		<Button
			variant="secondary"
			icon="travel_explore"
			tooltip="ProtonDB: check game compatibility reports (opens in browser)"
			onclick={() => openExternal("https://protondb.com")}
		>
			ProtonDB
		</Button>
		<Button
			variant="secondary"
			icon="extension"
			tooltip="ProtonPlus: manage Proton versions (opens GitHub)"
			onclick={() =>
				openExternal("https://github.com/Vysp3r/ProtonPlus")}
		>
			ProtonPlus
		</Button>
		<Button
			variant="secondary"
			icon="download"
			tooltip="ProtonUp-Qt: install Proton versions (opens GitHub)"
			onclick={() =>
				openExternal(
					"https://github.com/DavidoTek/ProtonUp-Qt",
				)}
		>
			ProtonUp
		</Button>
	</PageHeader>

	<ListToolbar
		search={listView.search}
		searchPlaceholder={VERSIONS_LIST_TEXT.searchPlaceholder}
		onSearch={(text) => listView.setSearch(text)}
		sorts={VERSION_SORT_OPTIONS}
		sort={listView.sort}
		order={listView.order}
		onSort={(value) => patchView({ sort: value })}
		onOrder={(order) => patchView({ order })}
		{activeCount}
		panelOpen={listView.panelOpen}
		onTogglePanel={togglePanel}
	/>
	<ActiveFilterChips
		{groups}
		values={listView.values}
		onValue={setValue}
		onClear={clearValues}
	/>

	<div class="list-layout">
		<div class="list-main">
			<p class="legend">
				<Badge tone="accent">Steam</Badge> found in Steam's compatibility folders
				<Badge>External</Badge> found in other tool folders
			</p>
			<p class="legend">
				<Badge tone="success">Wayland</Badge> has Wine's Wayland driver
				<Badge>X11 only</Badge> no Wayland driver
			</p>

			<div class="versions-list">
				{#if isLoading}
					<div class="loading">Scanning...</div>
				{:else if visibleVersions.length === 0}
					<EmptyState icon="search_off" title={VERSIONS_LIST_TEXT.noMatches} />
				{:else}
					{#each visibleVersions as tool}
						<div class="version-card">
							<div class="icon">
								<img
									src={tool.IsSteam ? steamIcon : externalIcon}
									alt="tool"
									class="tool-icon"
								/>
							</div>
							<div class="info">
								<div class="name">{tool.Name}</div>
								<div class="path" use:tooltip={tool.Path}>
									{tool.Path}
								</div>
							</div>
							<div class="tags">
								<Badge tone={tool.IsSteam ? "accent" : "neutral"}>
									{tool.IsSteam ? "Steam" : "External"}
								</Badge>
								<Badge tone={tool.HasWayland ? "success" : "neutral"}>
									{tool.HasWayland ? "Wayland" : "X11 only"}
								</Badge>
							</div>
						</div>
					{/each}
				{/if}
			</div>
		</div>

		{#if listView.panelOpen}
			<FilterPanel
				{groups}
				values={listView.values}
				choices={noChoices}
				onValue={setValue}
				onClear={clearValues}
				onClose={togglePanel}
			/>
		{/if}
	</div>
</div>

<style lang="scss">
	.versions-container {
		padding: 40px 48px;
		height: 100%;
		display: flex;
		flex-direction: column;
	}

	@media (max-width: 600px) {
		.versions-container {
			padding: 24px 0;
		}

		.versions-container :global(.header-actions) {
			flex-wrap: wrap;
			flex-shrink: 1;
			min-width: 0;
			max-width: 100%;
		}
	}

	.list-layout {
		display: flex;
		gap: 24px;
		flex: 1;
		min-height: 0;
		margin-top: 18px;
	}

	.list-main {
		display: flex;
		flex-direction: column;
		flex: 1;
		min-width: 0;
		min-height: 0;
	}

	.legend {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		margin: 0 0 18px;
		font-size: 0.8rem;
		color: var(--text-muted);
	}

	.versions-list {
		display: flex;
		flex-direction: column;
		gap: 18px;
		overflow-y: auto;
		padding-right: 8px;
		flex: 1;

		&::-webkit-scrollbar {
			width: 8px;
		}
		&::-webkit-scrollbar-track {
			background: transparent;
		}
		&::-webkit-scrollbar-thumb {
			background: var(--glass-border-bright);
			border-radius: 10px;
		}
	}

	.version-card {
		display: flex;
		align-items: center;
		gap: 20px;
		padding: 20px;
		background: var(--bg-surface);
		border: 2px solid var(--glass-border);
		border-radius: var(--radius-lg);
		transition: transform var(--transition-spring), border-color var(--transition-fast), box-shadow var(--transition-fast);

		&:hover {
			background: var(--bg-surface);
			border-color: var(--accent-primary);
			transform: translateX(8px);
			box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
		}

		.icon {
			font-size: 1.5rem;
			background: var(--bg-base);
			border: 2px solid var(--glass-border);
			width: 52px;
			height: 52px;
			display: flex;
			align-items: center;
			justify-content: center;
			border-radius: var(--radius-md);

			.tool-icon {
				width: 32px;
				height: 32px;
				opacity: 0.9;
				object-fit: contain;
				filter: brightness(0) invert(1);

				:global([data-theme="light"]) & {
					filter: brightness(0);
				}
			}
		}

		.info {
			flex: 1;
			min-width: 0;
			overflow: hidden;
		}

		.tags {
			display: flex;
			flex-wrap: wrap;
			justify-content: flex-end;
			gap: 8px;
			flex-shrink: 0;
		}

		.name {
			font-size: 1.15rem;
			font-weight: 800;
			color: var(--text-main);
			margin-bottom: 4px;
			letter-spacing: -0.3px;
		}

		.path {
			font-size: 0.8rem;
			color: var(--text-muted);
			white-space: nowrap;
			overflow: hidden;
			text-overflow: ellipsis;
		}

	}

	@media (max-width: 600px) {
		.version-card {
			gap: 12px;
			padding: 14px;
		}

		.version-card .path {
			white-space: normal;
			overflow-wrap: anywhere;
		}
	}

	.loading {
		text-align: center;
		color: var(--text-muted);
		margin-top: 48px;
		font-weight: 700;
	}
</style>
