<script lang="ts">
	import Badge from "@components/shared/Badge.svelte";
	import Button from "@components/shared/Button.svelte";
	import CoverImage from "@components/shared/CoverImage.svelte";
	import Icon from "@components/shared/Icon.svelte";
	import IconButton from "@components/shared/IconButton.svelte";
	import ProgressBar from "@components/shared/ProgressBar.svelte";
	import TransferMeta from "@components/shared/TransferMeta.svelte";
	import TransferStages from "@components/shared/TransferStages.svelte";
	import { tooltip } from "@components/shared/tooltip";
	import { DOWNLOAD_COPY } from "@lib/constants";
	import { percent } from "../../lib/features/format";
	import type { DownloadAction, Game } from "../../lib/features/types";
	import { downloadDetailParts, pieceTooltip } from "./downloadDetails";
	import type { TransferRow } from "./downloadGroups";
	import {
		archiveFolder,
		canPlay,
		fileIcon,
		fileTooltip,
		finishedActions,
		finishedStatus,
		progressTone,
		progressValue,
		rowActions,
		rowBadge,
		rowMeta,
		rowSubline
	} from "./rowView";

	const DETAIL_SEPARATOR = " · ";
	const CLOCK_TICK_MS = 1000;

	let {
		row,
		game,
		unlinked,
		onAct,
		onPlay,
		onOpenFolder,
		onLink,
		onInstall,
		onLinkFolder
	}: {
		row: TransferRow;
		/** The library game the row points at, or null when there is none. */
		game: Game | null;
		/** A finished install that no game with a folder points at. */
		unlinked: boolean;
		onAct: (action: DownloadAction) => void;
		onPlay: () => void;
		onOpenFolder: (path: string) => void;
		onLink: () => void;
		onInstall: () => void;
		onLinkFolder: () => void;
	} = $props();

	let now = $state(Date.now());

	$effect(() => {
		const timer = setInterval(() => {
			now = Date.now();
		}, CLOCK_TICK_MS);
		return () => clearInterval(timer);
	});

	const transfer = $derived(row.transfer);
	const item = $derived(row.item);
	const isFinished = $derived(row.group === "finished");
	const installDir = $derived(item.installDir);
	const playable = $derived(canPlay(game));
	const actions = $derived(rowActions(row));
	const finish = $derived(finishedActions(row));
	const badge = $derived(rowBadge(transfer));
	const meta = $derived(rowMeta(transfer));
	const details = $derived(downloadDetailParts(item, now));
	const segments = $derived(row.item.segments);
</script>

<li class="row {transfer.state}">
	{#if game}
		<span class="cover"><CoverImage {game} /></span>
	{:else}
		<span class="kind">
			<Icon name={fileIcon(item.filename)} size={24} />
		</span>
	{/if}

	<div class="main">
		<div class="heading">
			{#if game}
				<p class="title">{game.title}</p>
			{:else}
				<p class="title" use:tooltip={fileTooltip(item.filename)}>{item.filename}</p>
			{/if}
			{#if badge}<Badge tone={badge.tone}>{badge.label}</Badge>{/if}
		</div>

		{#if game}
			<p class="sub" use:tooltip={fileTooltip(item.filename)}>{rowSubline(item, game)}</p>
		{:else if item.size > 0}
			<p class="sub">{rowSubline(item, game)}</p>
		{/if}

		{#if unlinked}
			<p class="unlinked">
				<Icon name="warning" size={16} />
				{DOWNLOAD_COPY.notLinked}
				<Button variant="text" size="sm" onclick={onLink}>{DOWNLOAD_COPY.linkToGame}</Button>
			</p>
		{/if}

		<TransferStages
			steps={transfer.steps}
			stage={transfer.stage}
			failed={transfer.state === "failed"}
		/>

		{#if finish.shown}
			<div class="finish-actions">
				{#if finish.install}
					<Button variant="secondary" size="sm" icon="install_desktop" onclick={onInstall}>
						{DOWNLOAD_COPY.install}
					</Button>
				{/if}
				<Button variant="secondary" size="sm" icon="link" onclick={onLinkFolder}>
					{DOWNLOAD_COPY.linkFolder}
				</Button>
				<Button
					variant="secondary"
					size="sm"
					icon="folder_open"
					onclick={() => onOpenFolder(archiveFolder(item))}
				>
					{DOWNLOAD_COPY.openFolder}
				</Button>
			</div>
		{/if}

		{#if !isFinished}
			<ProgressBar
				value={progressValue(transfer)}
				tone={progressTone(transfer.state)}
				active={transfer.state === "active"}
				label="Progress for {item.filename}"
			/>

			{#if segments.length > 1}
				<div class="segments" aria-hidden="true">
					{#each segments as segment, index (index)}
						<span
							class="segment"
							style:flex-grow={segment.size}
							use:tooltip={pieceTooltip(index, segment)}
						>
							<span class="segment-fill" style:width="{percent(segment.done, segment.size)}%"></span>
						</span>
					{/each}
				</div>
			{/if}

			<TransferMeta
				speed={meta.speed}
				eta={meta.eta}
				done={meta.done}
				total={meta.total}
				percent={transfer.percent}
			/>

			{#if details.length > 0}<p class="detail">{details.join(DETAIL_SEPARATOR)}</p>{/if}
		{/if}

		{#if transfer.error}<p class="error">{transfer.error}</p>{/if}
	</div>

	<div class="actions">
		{#if isFinished}
			<span class="status">
				<Icon name="check_circle" size={18} filled />
				{finishedStatus(item)}
			</span>
			{#if playable}
				<Button variant="secondary" size="sm" icon="play_arrow" onclick={onPlay}>{DOWNLOAD_COPY.play}</Button>
			{/if}
			{#if installDir}
				<IconButton icon="folder_open" label={DOWNLOAD_COPY.openFolder} onclick={() => onOpenFolder(installDir)} />
			{/if}
		{/if}
		{#each actions as action (action.action)}
			<IconButton
				icon={action.icon}
				label={action.label}
				tone={action.action === "cancel" ? "danger" : "default"}
				onclick={() => onAct(action.action)}
			/>
		{/each}
	</div>
</li>

<style lang="scss">
	.row {
		display: flex;
		align-items: center;
		gap: 14px;
		padding: 14px 16px;
		border-radius: var(--radius-md);
		background: var(--bg-surface);
		list-style: none;
		animation: row-in var(--motion-base) var(--ease-out) both;
	}

	.kind {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 40px;
		height: 40px;
		flex-shrink: 0;
		border-radius: var(--radius-md);
		background: var(--bg-elevated);
		color: var(--text-muted);
	}

	.cover {
		display: block;
		width: 48px;
		height: 48px;
		flex-shrink: 0;
		overflow: hidden;
		border-radius: 8px;
		background: var(--bg-elevated);
	}

	.main {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.heading {
		display: flex;
		align-items: center;
		gap: 10px;
		min-width: 0;
	}

	.title {
		margin: 0;
		min-width: 0;
		font-weight: 600;
		font-size: 15px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.sub {
		margin: 0;
		min-width: 0;
		color: var(--text-muted);
		font-size: 13px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.unlinked {
		display: flex;
		align-items: center;
		gap: 6px;
		margin: 0;
		color: var(--warning);
		font-size: 13px;
	}

	.status {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		color: var(--success);
		font-size: 13px;
		white-space: nowrap;
	}

	.segments {
		display: flex;
		gap: 2px;
		height: 4px;
	}

	.segment {
		display: flex;
		flex-basis: 0;
		flex-shrink: 1;
		min-width: 0;
		overflow: hidden;
		border-radius: var(--radius-sm);
		background: var(--bg-elevated);
	}

	.segment-fill {
		display: block;
		height: 100%;
		border-radius: var(--radius-sm);
		background: var(--text-main);
	}

	.finish-actions {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 8px;
	}

	.detail {
		margin: 0;
		color: var(--text-muted);
		font-size: 12px;
	}

	.error {
		margin: 0;
		color: var(--danger);
		font-size: 0.85rem;
	}

	.actions {
		display: flex;
		align-items: center;
		gap: 4px;
		flex-shrink: 0;
	}

	@keyframes row-in {
		from {
			opacity: 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.row {
			animation: none;
		}
	}
</style>
