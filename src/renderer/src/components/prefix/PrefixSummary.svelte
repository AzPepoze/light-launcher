<script lang="ts">
	import Badge from "@components/shared/Badge.svelte";
	import Icon from "@components/shared/Icon.svelte";
	import IconButton from "@components/shared/IconButton.svelte";
	import { tooltip } from "@components/shared/tooltip";
	import { OpenFileLocation } from "@lib/api";
	import { shortenPath } from "@lib/features/format";
	import { plainMessage } from "@lib/plainMessage";
	import { notifications } from "@stores/notificationStore";
	import { formatGamesLinked, runtimeLabel, SUMMARY_PATH_SEGMENTS } from "./prefixSummary";

	let {
		name,
		protonName,
		protonInstalled,
		gamesLinked,
		path
	}: {
		name: string;
		protonName: string;
		protonInstalled: boolean;
		gamesLinked: number;
		path: string;
	} = $props();

	const shortPath = $derived(shortenPath(path, SUMMARY_PATH_SEGMENTS));
	const protonText = $derived(runtimeLabel(protonName, protonInstalled));

	async function openFolder() {
		try {
			await OpenFileLocation(path);
		} catch (err) {
			notifications.error(`Failed to open prefix folder: ${plainMessage(err)}`);
		}
	}
</script>

<div class="prefix-summary">
	<Icon name="folder" size={20} class="summary-icon" />
	<span class="summary-name">{name}</span>
	<Badge tone={protonInstalled ? "accent" : "warning"} icon="science">{protonText}</Badge>
	<span class="summary-sep" aria-hidden="true">·</span>
	<span class="summary-games">{formatGamesLinked(gamesLinked)}</span>
	<span class="summary-sep" aria-hidden="true">·</span>
	<span class="summary-path" use:tooltip={path}>{shortPath}</span>
	<IconButton icon="folder_open" label="Open prefix folder" size={32} onclick={openFolder} />
</div>

<style lang="scss">
	.prefix-summary {
		display: flex;
		align-items: center;
		gap: 10px;
		min-width: 0;
		padding: 10px 14px;
		background: var(--bg-surface);
		border: 2px solid var(--glass-border);
		border-radius: var(--radius-lg);

		:global(.summary-icon) {
			color: var(--accent-primary);
			flex-shrink: 0;
		}
	}

	.summary-name {
		font-size: 1rem;
		font-weight: 800;
		color: var(--text-main);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		min-width: 0;
	}

	.summary-sep {
		color: var(--text-muted);
		flex-shrink: 0;
	}

	.summary-games {
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--text-muted);
		white-space: nowrap;
		flex-shrink: 0;
	}

	.summary-path {
		flex: 1 1 auto;
		min-width: 0;
		font-size: 0.8rem;
		color: var(--text-muted);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
</style>
