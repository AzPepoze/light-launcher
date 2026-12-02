<script lang="ts">
	import Badge from "@components/shared/Badge.svelte";
	import Button from "@components/shared/Button.svelte";
	import Notice from "@components/shared/Notice.svelte";
	import ProgressBar from "@components/shared/ProgressBar.svelte";
	import Section from "@components/shared/Section.svelte";
	import SettingRow from "@components/shared/SettingRow.svelte";
	import { getPrefixComponents, installPrefixComponent } from "@lib/prefixService";
	import type { PrefixComponent, PrefixComponentStatus } from "@lib/api";

	const POLL_MS = 5000;
	const TICK_MS = 1000;

	let {
		/** Why the installs cannot run yet. Empty when they are ready. */
		blockReason = "",
		prefixPath = "",
		protonPath = ""
	}: {
		blockReason?: string;
		prefixPath?: string;
		protonPath?: string;
	} = $props();

	const BADGES: Record<PrefixComponentStatus, { tone: "success" | "neutral" | "warning"; label: string }> = {
		installed: { tone: "success", label: "Installed" },
		missing: { tone: "neutral", label: "Not installed" },
		installing: { tone: "warning", label: "Installing" }
	};

	let components = $state<PrefixComponent[]>([]);
	const anyInstalling = $derived(components.some((c) => c.status === "installing"));
	const firstError = $derived(components.find((c) => c.error)?.error ?? "");
	let now = $state(Date.now());

	function formatElapsed(startedAt: number, current: number): string {
		const total = Math.max(0, Math.floor((current - startedAt) / 1000));
		const minutes = Math.floor(total / 60);
		const seconds = String(total % 60).padStart(2, "0");
		return minutes > 0 ? `${minutes}m ${seconds}s` : `${seconds}s`;
	}

	async function refresh(): Promise<void> {
		const next = await getPrefixComponents(prefixPath);
		components = next;
	}

	async function install(component: PrefixComponent): Promise<void> {
		await installPrefixComponent(prefixPath, component.id, protonPath);
		await refresh();
	}

	$effect(() => {
		if (blockReason || !prefixPath) return;
		void refresh();
	});

	$effect(() => {
		if (!anyInstalling) return;
		const timer = setInterval(() => void refresh(), POLL_MS);
		return () => clearInterval(timer);
	});

	$effect(() => {
		if (!anyInstalling) return;
		const timer = setInterval(() => (now = Date.now()), TICK_MS);
		return () => clearInterval(timer);
	});
</script>

<Section
	title="Quick setup"
	help="One-click installs for Windows components. Each one runs in the selected prefix."
>
	{#each components as component (component.id)}
		<SettingRow title={component.label} help={component.description}>
			<div class="row-actions">
				<Badge tone={BADGES[component.status].tone}>{BADGES[component.status].label}</Badge>
				<Button
					size="sm"
					loading={component.status === "installing"}
					disabled={!!blockReason || component.status !== "missing"}
					onclick={() => install(component)}
				>
					Install
				</Button>
			</div>
		</SettingRow>
		{#if component.status === "installing"}
			<div class="progress">
				<ProgressBar value={null} label="{component.label} install progress" />
				<div class="progress-meta">
					<span class="progress-line">{component.progress || "Starting…"}</span>
					{#if component.startedAt}
						<span class="elapsed">{formatElapsed(component.startedAt, now)}</span>
					{/if}
				</div>
			</div>
		{/if}
	{/each}
	{#if firstError}
		<Notice tone="error">
			<strong>Install failed. Open the log to see why.</strong>
			<div class="error-detail">{firstError}</div>
		</Notice>
	{/if}
</Section>

<style lang="scss">
	.row-actions {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-shrink: 0;
	}

	.progress {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 0 4px 10px;
	}

	.progress-meta {
		display: flex;
		justify-content: space-between;
		gap: 12px;
		font-size: 0.8rem;
		color: var(--text-muted);
	}

	.progress-line {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.elapsed {
		flex-shrink: 0;
		font-variant-numeric: tabular-nums;
	}

	.error-detail {
		margin-top: 4px;
		font-size: 0.8rem;
		opacity: 0.85;
		overflow-wrap: anywhere;
	}
</style>
