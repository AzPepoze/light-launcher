<script lang="ts">
	import type { Partition, SetupEntry } from "@shared";
	import Badge from "@components/shared/Badge.svelte";
	import Button from "@components/shared/Button.svelte";
	import EmptyState from "@components/shared/EmptyState.svelte";
	import ProgressBar from "@components/shared/ProgressBar.svelte";
	import { formatBytes } from "@lib/features/format";
	import { letterForPath, letterLabel, usedBytes, usedRatio } from "@lib/driveSetup";
	import { tooltip } from "@components/shared/tooltip";

	let {
		partitions,
		entries,
		nextLetter,
		onAdd
	}: {
		partitions: Partition[];
		entries: SetupEntry[];
		/** Empty when every drive letter is taken. */
		nextLetter: string;
		onAdd: (partition: Partition) => void;
	} = $props();
</script>

{#if partitions.length === 0}
	<EmptyState icon="storage" title="No disks found" />
{:else}
	<ul class="disk-list">
		{#each partitions as partition (partition.device)}
			{@const setupLetter = letterForPath(entries, partition.mount)}
			<li class="disk-row">
				<div class="disk-id">
					<span class="disk-name" use:tooltip={partition.mount || ""}>{partition.name || partition.device}</span>
					<Badge>{partition.fsType || "Unknown"}</Badge>
				</div>
				<div class="disk-usage">
					<div class="bar">
						<ProgressBar value={usedRatio(partition)} label="Used space" />
					</div>
					<span class="size">
						{formatBytes(usedBytes(partition))} / {formatBytes(partition.totalBytes)}
					</span>
				</div>
				<div class="disk-action">
					{#if setupLetter}
						<Badge tone="success">In setup as {letterLabel(setupLetter)}</Badge>
					{:else}
						<Button
							size="sm"
							disabled={!partition.mount || !nextLetter}
							onclick={() => onAdd(partition)}
						>
							Add as drive
						</Button>
					{/if}
				</div>
			</li>
		{/each}
	</ul>
{/if}

<style lang="scss">
	.disk-list {
		display: flex;
		flex-direction: column;
		gap: 6px;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.disk-row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto;
		align-items: center;
		gap: 16px;
		padding: 10px 14px;
		background: var(--bg-input);
		border: 1px solid var(--glass-border);
		border-radius: var(--radius-md);
	}

	.disk-id {
		display: flex;
		align-items: center;
		gap: 10px;
		min-width: 0;
	}

	.disk-name {
		color: var(--text-main);
		font-weight: 800;
		font-size: 0.9rem;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.disk-usage {
		display: flex;
		align-items: center;
		gap: 12px;
		min-width: 0;

	}

	.bar {
		flex: 1;
		min-width: 80px;
	}

	.size {
		flex-shrink: 0;
		color: var(--text-muted);
		font-size: 0.8rem;
		white-space: nowrap;
	}

	.disk-action {
		display: flex;
		justify-content: flex-end;
	}

	@media (max-width: 720px) {
		.disk-row {
			grid-template-columns: minmax(0, 1fr) auto;
		}

		.disk-usage {
			grid-column: 1 / -1;
			order: 3;
		}
	}
</style>
