<script lang="ts">
	import { onMount } from "svelte";
	import { platform } from "@stores/platformStore";
	import { notifications } from "@stores/notificationStore";
	import Button from "@components/shared/Button.svelte";
	import Icon from "@components/shared/Icon.svelte";
	import { createLogger } from "@lib/logger";
	import { downloadsApi } from "../../lib/features/downloadsApi";
	import { hostTitle } from "../../lib/features/format";
	import type { GameFile, SourceProblem } from "../../lib/features/types";
	import SourceProblemNotice from "@components/shared/SourceProblemNotice.svelte";
	import { PREPARING_TEXT, queueGameFile } from "./gameFileQueue";
	import { groupFiles, pillLabel, pillTooltip, preferredFileOf } from "./fileGroups";
	import { fileIdMatch } from "./gameDownload";
	import type { TransferRow } from "../downloads/downloadGroups";
	import { percentLabel } from "../../lib/features/format";

	const log = createLogger("GameFiles");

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
	/** The host the person prefers in Settings. Empty when none is set. */
	let preferredHost = $state("");

	const groups = $derived(groupFiles(files, $platform.os));
	const preferredFile = $derived(preferredFileOf(groups, preferredHost));
	const activeFileId = $derived(activeRow ? fileIdMatch(activeRow.item, files) : null);
	const activePercent = $derived(activeRow ? percentLabel(activeRow.transfer.percent) : "");

	onMount(() => {
		void loadPreferredHost();
	});

	async function loadPreferredHost() {
		try {
			preferredHost = await downloadsApi.preferredHost();
		} catch (err) {
			log.error("Could not load the preferred download host", err);
		}
	}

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
		{#if preferredFile}
			<Button
				variant="primary"
				icon="download"
				disabled={preparingId !== null || activeRow !== null}
				onclick={() => queue(preferredFile)}
			>
				Download from {hostTitle(preferredHost)}
			</Button>
		{/if}

		<div class="groups" aria-labelledby="files-title">
			{#each groups as group (group.platform)}
				{@const open = !closedGroups[group.platform]}
				<div class="group">
					<button type="button" class="group-header" aria-expanded={open} onclick={() => toggleGroup(group.platform)}>
						<Icon name={open ? "expand_less" : "expand_more"} size={18} />
						<Icon name={group.icon} size={16} />
						<span class="group-name">{group.label}</span>
						<span class="count">{group.blocks.reduce((total, block) => total + block.files.length, 0)}</span>
					</button>

					{#if open}
						<div class="blocks">
							{#each group.blocks as block (block.group)}
								<div class="block">
									{#if block.group}<h5 class="block-title">{block.group}</h5>{/if}
									<div class="hosts">
										{#each block.files as file (file.id)}
											{#if file.id === activeFileId}
												<span class="file-percent">{activePercent}</span>
											{:else}
												<button
													type="button"
													class="host-pill"
													class:unresolvable={!file.resolvable}
													title={pillTooltip(file, signedOut)}
													aria-label={`Download ${pillLabel(file)}`}
													disabled={preparingId !== null}
													onclick={() => queue(file)}
												>
													<span>{pillLabel(file)}</span>
													<Icon name={preparingId === file.id ? "hourglass_top" : "download"} size={14} />
												</button>
											{/if}
										{/each}
									</div>
								</div>
							{/each}
						</div>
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

	.blocks {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.block {
		display: flex;
		flex-direction: column;
		padding: 12px;
		border: 1px solid var(--glass-border);
		border-radius: 12px;
		background: var(--bg-surface);
		min-width: 0;
	}

	.block-title {
		margin: 0 0 8px;
		color: var(--text-main);
		font-size: 13px;
		font-weight: 600;
	}

	.hosts {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}

	.host-pill {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 28px;
		padding: 0 10px;
		border: 1px solid var(--glass-border-bright);
		border-radius: 9999px;
		background: transparent;
		color: var(--text-main);
		font: inherit;
		font-size: 13px;
		cursor: pointer;

		&:hover:not(:disabled) {
			background: var(--bg-elevated);
		}

		&:disabled {
			cursor: default;
		}

		&.unresolvable {
			opacity: 0.5;
		}

		&:focus-visible {
			outline: 2px solid var(--accent-primary);
			outline-offset: 2px;
		}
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
