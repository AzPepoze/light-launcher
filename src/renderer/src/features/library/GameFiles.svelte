<script lang="ts">
	import { platform } from "@stores/platformStore";
	import { notifications } from "@stores/notificationStore";
	import Badge from "@components/shared/Badge.svelte";
	import Icon from "@components/shared/Icon.svelte";
	import IconButton from "@components/shared/IconButton.svelte";
	import { tooltip } from "@components/shared/tooltip";
	import { downloadsApi } from "../../lib/features/downloadsApi";
	import { bytes } from "../../lib/features/format";
	import type { GameFile, SourceProblem } from "../../lib/features/types";
	import SourceProblemNotice from "@components/shared/SourceProblemNotice.svelte";
	import { PREPARING_TEXT, queueGameFile } from "./gameFileQueue";
	import { fileIcon, groupFiles, kindBadge, visibleHost } from "./fileGroups";
	import { fileIdMatch } from "./gameDownload";
	import type { TransferRow } from "../downloads/downloadGroups";
	import { percentLabel } from "../../lib/features/format";

	let {
		gameId,
		files,
		problem,
		source,
		sourceLabel,
		onretry,
		activeRow
	}: {
		gameId: number;
		files: GameFile[];
		problem: SourceProblem | null;
		source: string;
		sourceLabel: string;
		onretry: () => void;
		/** The game's live download, or null. Its file shows the percent instead of the button. */
		activeRow: TransferRow | null;
	} = $props();

	// The only sign-out signal kept locally; asking the plugin would go online.
	const signedOut = $derived(problem?.reason === "auth_required");

	let preparingId = $state<number | null>(null);
	/** Platform groups the person closed. Every group starts open. */
	let closedGroups = $state<Record<string, boolean>>({});

	const groups = $derived(groupFiles(files, $platform.os));
	const activeFileId = $derived(activeRow ? fileIdMatch(activeRow.item, files) : null);
	const activePercent = $derived(activeRow ? percentLabel(activeRow.transfer.percent) : "");

	async function queue(file: GameFile) {
		const result = await queueGameFile(
			gameId,
			file,
			enqueueFile,
			(id) => {
				preparingId = id;
			},
			downloadsApi.filenameOf
		);
		if (result.ok) notifications.success(result.message);
		else notifications.error(result.message);
	}

	function enqueueFile(targetGameId: number, fileId: number): Promise<number> {
		return downloadsApi.enqueueFile(targetGameId, fileId);
	}

	function toggleGroup(platformName: string) {
		closedGroups = { ...closedGroups, [platformName]: !closedGroups[platformName] };
	}
</script>

<section>
	<h4 class="sub-title" id="files-title">Files</h4>

	{#if files.length === 0 && problem}
		<SourceProblemNotice {problem} {source} {sourceLabel} {onretry} />
	{:else if files.length === 0}
		<p class="muted">No files found for this game.</p>
	{:else}
		<div class="groups" aria-labelledby="files-title">
			{#each groups as group (group.platform)}
				{@const open = !closedGroups[group.platform]}
				<div class="group">
					<button type="button" class="group-header" aria-expanded={open} onclick={() => toggleGroup(group.platform)}>
						<Icon name={open ? "expand_less" : "expand_more"} size={18} />
						<Icon name={group.icon} size={16} />
						<span class="group-name">{group.label}</span>
						<span class="count">{group.files.length}</span>
					</button>

					{#if open}
						<ul class="files">
							{#each group.files as file (file.id)}
								{@const name = file.filename ?? file.label}
								{@const host = visibleHost(file.host)}
								{@const badge = kindBadge(file.kind)}
								<li>
									<span class="type"><Icon name={fileIcon(file)} size={20} /></span>
									<div class="info">
										<p class="label" use:tooltip={name}>{name}</p>
										<p class="meta">
											{#if file.size}<span>{bytes(file.size)}</span>{/if}
											{#if host}<span>{host}</span>{/if}
											{#if badge}<Badge>{badge}</Badge>{/if}
											{#if file.requiresAuth && signedOut}<span>Needs sign-in</span>{/if}
										</p>
									</div>
									{#if file.id === activeFileId}
										<span class="file-percent">{activePercent}</span>
									{:else}
										<IconButton
											icon={preparingId === file.id ? "hourglass_top" : "download"}
											label={preparingId === file.id ? PREPARING_TEXT : `Download ${name}`}
											disabled={preparingId !== null}
											onclick={() => queue(file)}
										/>
									{/if}
								</li>
							{/each}
						</ul>
					{/if}
				</div>
			{/each}
		</div>
	{/if}
</section>

<style lang="scss">
	section {
		display: flex;
		flex-direction: column;
		gap: 10px;
		min-width: 0;

		p {
			margin: 0;
		}
	}

	.groups {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	.group {
		display: flex;
		flex-direction: column;
		gap: 6px;
		align-items: stretch;
	}

	.group-header {
		display: flex;
		align-items: center;
		gap: 8px;
		width: 100%;
		padding: 8px 10px 8px 4px;
		border: 0;
		border-top: 1px solid var(--glass-border);
		border-radius: var(--radius-md);
		background: transparent;
		color: var(--text-main);
		font: inherit;
		font-size: 0.9rem;
		font-weight: 600;
		text-align: left;
		cursor: pointer;

		&:hover {
			background: var(--bg-elevated);
		}

		&:focus-visible {
			outline: 2px solid var(--accent-primary);
			outline-offset: 2px;
		}
	}

	.count {
		margin-left: auto;
		width: 36px;
		flex-shrink: 0;
		text-align: center;
		color: var(--text-muted);
	}

	.files {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 6px;

		li {
			display: flex;
			align-items: center;
			gap: 10px;
			padding: 8px 10px;
			border-radius: var(--radius-md);
			background: var(--bg-surface);
			min-width: 0;
		}
	}

	.type {
		display: inline-flex;
		flex-shrink: 0;
		color: var(--text-muted);
	}

	.info {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	.label {
		font-weight: 600;
		font-size: 0.95rem;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.meta {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 8px;
		color: var(--text-muted);
		font-size: 0.8rem;
	}

	.muted {
		color: var(--text-muted);
		font-size: 0.875rem;
	}

	.file-percent {
		flex-shrink: 0;
		color: var(--text-muted);
		font-size: 12px;
		font-variant-numeric: tabular-nums;
	}
</style>
