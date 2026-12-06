<script lang="ts">
	import { onMount } from "svelte";
	import PageHeader from "@components/shared/PageHeader.svelte";
	import Button from "@components/shared/Button.svelte";
	import IconButton from "@components/shared/IconButton.svelte";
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
	const LEGEND =
		"Steam: found in Steam's compatibility folders. External: found in other tool folders. Wayland: has Wine's Wayland driver. X11 only: no Wayland driver.";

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
			<IconButton icon="info" label={LEGEND} />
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
				<li class="version-row">
					<div class="icon">
						<img src={tool.IsSteam ? steamIcon : externalIcon} alt="" class="tool-icon" />
					</div>
					<div class="info">
						<span class="name">{tool.Name}</span>
						<span class="path" use:tooltip={tool.Path}>{shortenPath(tool.Path)}</span>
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

	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.version-row {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 8px 14px;
		min-width: 0;
		background: var(--bg-surface);
		border: 1px solid var(--glass-border);
		border-radius: var(--radius-md);
		transition: border-color var(--transition-fast);

		&:hover {
			border-color: var(--accent-primary);
		}
	}

	.icon {
		background: var(--bg-base);
		border: 1px solid var(--glass-border);
		width: 36px;
		height: 36px;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: var(--radius-sm);
		flex-shrink: 0;
	}

	.tool-icon {
		width: 22px;
		height: 22px;
		opacity: 0.9;
		object-fit: contain;
		filter: brightness(0) invert(1);

		:global([data-theme="light"]) & {
			filter: brightness(0);
		}
	}

	.info {
		display: flex;
		flex: 1;
		align-items: baseline;
		gap: 10px;
		min-width: 0;
	}

	.name {
		flex-shrink: 0;
		max-width: 45%;
		font-size: 0.95rem;
		font-weight: 800;
		color: var(--text-main);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.path {
		min-width: 0;
		font-size: 0.78rem;
		color: var(--text-muted);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.tags {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 6px;
		flex-shrink: 0;
	}
</style>
