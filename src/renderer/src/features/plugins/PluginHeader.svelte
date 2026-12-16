<script lang="ts">
	import Badge from "@components/shared/Badge.svelte";
	import Button from "@components/shared/Button.svelte";
	import ConfirmDialog, { type ConfirmAction } from "@components/shared/ConfirmDialog.svelte";
	import Notice from "@components/shared/Notice.svelte";
	import type { PluginInfo, PluginUpdateStatus } from "../../lib/features/types";
	import PluginIdentity from "./PluginIdentity.svelte";
	import UnsignedBadge from "./UnsignedBadge.svelte";
	import {
		DEV_BADGE,
		DEV_WARNING,
		SLEEPING_BADGE,
		UNLINK_LABEL,
		UNSIGNED_WARNING,
	} from "./pluginCopy";

	const REMOVE_CONFIRM_ID = "remove";
	const CANCEL_ID = "cancel";
	const REMOVE_ACTIONS: ConfirmAction[] = [
		{ id: REMOVE_CONFIRM_ID, label: "Remove", variant: "danger" },
		{ id: CANCEL_ID, label: "Cancel", variant: "secondary" },
	];

	let {
		plugin,
		update,
		busy,
		onToggle,
		onRollback,
		onUnlink,
		onRemove,
	}: {
		plugin: PluginInfo;
		update: PluginUpdateStatus | null;
		busy: boolean;
		onToggle: () => void;
		onRollback: () => void;
		onUnlink: () => void;
		onRemove: () => void;
	} = $props();

	let confirmingRemove = $state(false);
	const sourceLabel = $derived(plugin.dev ? DEV_BADGE : (plugin.repository ?? "Installed plugin"));

	function handleConfirm(id: string) {
		confirmingRemove = false;
		if (id === REMOVE_CONFIRM_ID) onRemove();
	}
</script>

<section class="card" aria-label="Plugin summary">
	<div class="top">
		<div class="identity">
			<PluginIdentity id={plugin.id} name={plugin.name} large />
			<div class="names">
				<h2>{plugin.name}</h2>
				<p class="meta" title={plugin.devPath ?? undefined}>v{plugin.version} · {sourceLabel}</p>
			</div>
		</div>
		<div class="badges">
			{#if plugin.dev}<Badge tone="accent" icon="code">{DEV_BADGE}</Badge>{/if}
			<Badge>{plugin.enabled ? "Enabled" : "Disabled"}</Badge>
			{#if plugin.idle}<Badge icon="bedtime">{SLEEPING_BADGE}</Badge>{/if}
			{#if !plugin.signed}<UnsignedBadge />{/if}
			{#if plugin.status === "broken"}<Badge tone="danger" icon="error">Error</Badge>{/if}
			{#if update?.available}<Badge tone="accent">Update available ({update.version})</Badge>{/if}
		</div>
	</div>

	{#if plugin.dev}
		<Notice tone="warning" icon="warning">{DEV_WARNING}</Notice>
	{:else if !plugin.signed}
		<Notice tone="warning" icon="warning">{UNSIGNED_WARNING}</Notice>
	{/if}

	<div class="actions">
		<Button size="sm" aria-pressed={plugin.enabled} disabled={busy} onclick={onToggle}>
			{plugin.enabled ? "Disable" : "Enable"}
		</Button>
		<Button size="sm" disabled={busy} onclick={onRollback}>Roll back</Button>
		{#if plugin.dev}
			<Button size="sm" disabled={busy} onclick={onUnlink}>{UNLINK_LABEL}</Button>
		{/if}
		<Button size="sm" variant="danger" disabled={busy} onclick={() => (confirmingRemove = true)}>
			Remove
		</Button>
	</div>
</section>

<ConfirmDialog
	show={confirmingRemove}
	title="Remove {plugin.name}?"
	message="This removes the plugin from this computer."
	tone="danger"
	actions={REMOVE_ACTIONS}
	{busy}
	onAction={handleConfirm}
	onCancel={() => (confirmingRemove = false)}
/>

<style lang="scss">
	.card {
		display: flex;
		flex-direction: column;
		gap: 14px;
		padding: 20px;
		border: 1px solid var(--glass-border);
		border-radius: 12px;
		background: var(--bg-surface);
	}

	.top {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 12px;
		flex-wrap: wrap;
	}

	.identity {
		display: flex;
		align-items: center;
		gap: 14px;
		min-width: 0;
	}

	h2 {
		margin: 0;
		font-size: 1.25rem;
		font-weight: 600;
	}

	.meta {
		margin: 4px 0 0;
		font-size: 0.8125rem;
		color: var(--text-muted);
	}

	.badges {
		display: flex;
		gap: 6px;
		flex-wrap: wrap;
	}

	.actions {
		display: flex;
		justify-content: flex-end;
		flex-wrap: wrap;
		gap: 8px;
	}
</style>
