<script lang="ts">
	import { onMount } from "svelte";
	import PageHeader from "@components/shared/PageHeader.svelte";
	import PageToolbar from "@components/shared/PageToolbar.svelte";
	import Button from "@components/shared/Button.svelte";
	import Badge from "@components/shared/Badge.svelte";
	import EmptyState from "@components/shared/EmptyState.svelte";
	import LoadingState from "@components/shared/LoadingState.svelte";
	import Notice from "@components/shared/Notice.svelte";
	import { tooltip } from "@components/shared/tooltip";
	import { ScanProtonVersions, OpenURL } from "@lib/api";
	import * as core from "@shared";
	import { createLogger } from "@lib/logger";
	import { routeTitle } from "../app/routes";

	import externalIcon from "@icons/protron_forked.png";
	import steamIcon from "@icons/steam.png";

	const log = createLogger("Versions");

	const SHORT_PATH_SEGMENTS = 5;
	const PROTONDB_URL = "https://protondb.com";
	const PROTONPLUS_URL = "https://github.com/Vysp3r/ProtonPlus";
	const PROTONUP_URL = "https://github.com/DavidoTek/ProtonUp-Qt";
	const SCAN_ERROR = "Proton versions could not be scanned.";

	let protonVersions = $state<core.ProtonTool[]>([]);
	let loading = $state(true);
	let loadError = $state("");

	const subtitle = $derived(
		loading ? "Scanning..." : loadError ? "Scan failed" : `${protonVersions.length} installed`
	);

	onMount(() => {
		void scan();
	});

	async function scan() {
		loading = true;
		loadError = "";
		try {
			protonVersions = await ScanProtonVersions();
		} catch (err) {
			log.error("Failed to scan versions", err);
			loadError = SCAN_ERROR;
		} finally {
			loading = false;
		}
	}

	/* Keeps the first two and last two folders so the name stays readable. The full path is in the tooltip. */
	function shortenPath(path: string): string {
		const parts = path.split("/");
		if (parts.length <= SHORT_PATH_SEGMENTS) return path;
		return [...parts.slice(0, 2), "…", ...parts.slice(-2)].join("/");
	}

	function openExternal(url: string) {
		OpenURL(url);
	}
</script>

<div class="versions">
	<PageHeader title={routeTitle("versions")} {subtitle} icon={externalIcon} isCustomIcon>
		{#snippet actions()}
			<Button
				variant="secondary"
				icon="travel_explore"
				tooltip="ProtonDB: check game compatibility reports (opens in browser)"
				onclick={() => openExternal(PROTONDB_URL)}
			>
				ProtonDB
			</Button>
			<Button
				variant="secondary"
				icon="extension"
				tooltip="ProtonPlus: manage Proton versions (opens GitHub)"
				onclick={() => openExternal(PROTONPLUS_URL)}
			>
				ProtonPlus
			</Button>
			<Button
				variant="secondary"
				icon="download"
				tooltip="ProtonUp-Qt: install Proton versions (opens GitHub)"
				onclick={() => openExternal(PROTONUP_URL)}
			>
				ProtonUp
			</Button>
		{/snippet}
	</PageHeader>

	<PageToolbar>
		{#snippet start()}
			<div class="legend">
				<Badge tone="accent">Steam</Badge> found in Steam's compatibility folders
				<Badge>External</Badge> found in other tool folders
				<Badge tone="success">Wayland</Badge> has Wine's Wayland driver
				<Badge>X11 only</Badge> no Wayland driver
			</div>
		{/snippet}
	</PageToolbar>

	{#if loadError}
		<Notice tone="error">
			<p>{loadError}</p>
			<Button size="sm" icon="refresh" onclick={() => void scan()}>Retry</Button>
		</Notice>
	{:else if loading}
		<LoadingState label="Scanning Proton versions..." />
	{:else if protonVersions.length === 0}
		<EmptyState icon="deployed_code" title="No Proton versions found" hint="Install one with ProtonUp or ProtonPlus, then scan again.">
			<Button size="sm" icon="refresh" onclick={() => void scan()}>Scan again</Button>
		</EmptyState>
	{:else}
		<ul class="list" aria-label="Installed Proton versions">
			{#each protonVersions as tool (tool.Path)}
				<li class="version-card">
					<div class="icon">
						<img src={tool.IsSteam ? steamIcon : externalIcon} alt="" class="tool-icon" />
					</div>
					<div class="info">
						<div class="name">{tool.Name}</div>
						<div class="path" use:tooltip={tool.Path}>{shortenPath(tool.Path)}</div>
					</div>
					<div class="tags">
						<Badge tone={tool.IsSteam ? "accent" : "neutral"}>
							{tool.IsSteam ? "Steam" : "External"}
						</Badge>
						<Badge tone={tool.HasWayland ? "success" : "neutral"}>
							{tool.HasWayland ? "Wayland" : "X11 only"}
						</Badge>
					</div>
				</li>
			{/each}
		</ul>
	{/if}
</div>

<style lang="scss">
	.versions {
		display: flex;
		flex-direction: column;
		gap: 16px;
		min-width: 0;
	}

	.legend {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		font-size: 0.8rem;
		color: var(--text-muted);
	}

	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	.version-card {
		display: flex;
		align-items: center;
		gap: 16px;
		padding: 16px 20px;
		min-width: 0;
		background: var(--bg-surface);
		border: 2px solid var(--glass-border);
		border-radius: var(--radius-lg);
		transition:
			border-color var(--transition-fast),
			box-shadow var(--transition-fast);

		&:hover {
			border-color: var(--accent-primary);
			box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
		}
	}

	.icon {
		background: var(--bg-base);
		border: 2px solid var(--glass-border);
		width: 52px;
		height: 52px;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: var(--radius-md);
		flex-shrink: 0;
	}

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

	.info {
		flex: 1;
		min-width: 0;
	}

	.name {
		font-size: 1.1rem;
		font-weight: 800;
		color: var(--text-main);
		margin-bottom: 4px;
		letter-spacing: -0.3px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.path {
		font-size: 0.8rem;
		color: var(--text-muted);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.tags {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 8px;
		flex-shrink: 0;
	}

	@media (max-width: 600px) {
		.version-card {
			flex-wrap: wrap;
			gap: 12px;
			padding: 14px;
		}

		.info {
			flex-basis: calc(100% - 68px);
		}

		.tags {
			justify-content: flex-start;
		}
	}
</style>
