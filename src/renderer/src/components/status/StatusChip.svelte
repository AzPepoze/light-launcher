<script lang="ts">
	import { onMount, onDestroy } from "svelte";
	import { GetRunningSessions } from "@lib/api";
	import AppMenu from "@components/shared/AppMenu.svelte";
	import StatusDrawer from "./StatusDrawer.svelte";

	const POLL_MS = 2000;

	let runningCount = $state(0);
	let isOpen = $state(false);
	let isFetching = false;
	let timer: ReturnType<typeof setInterval> | undefined;

	const label = $derived(runningCount > 0 ? `${runningCount} running` : "Idle");

	async function refreshRunning() {
		if (isFetching) return;
		isFetching = true;
		try {
			const sessions = (await GetRunningSessions()) ?? [];
			runningCount = sessions.length;
		} catch {
			runningCount = 0;
		} finally {
			isFetching = false;
		}
	}

	onMount(() => {
		refreshRunning();
		timer = setInterval(refreshRunning, POLL_MS);
	});

	onDestroy(() => {
		if (timer) clearInterval(timer);
	});
</script>

<div class="status-chip-wrap">
	<!-- The menu-trigger class keeps the menu from closing on this click, so the toggle below decides. -->
	<button
		class="status-chip menu-trigger"
		class:busy={runningCount > 0}
		class:open={isOpen}
		type="button"
		aria-haspopup="menu"
		aria-expanded={isOpen}
		onclick={() => (isOpen = !isOpen)}
	>
		<span class="dot" aria-hidden="true"></span>
		<span class="label">{label}</span>
	</button>

	<AppMenu visible={isOpen} mode="anchor" onClose={() => (isOpen = false)}>
		<div class="status-popover">
			<StatusDrawer />
		</div>
	</AppMenu>
</div>

<style lang="scss">
	.status-chip-wrap {
		position: relative;
		flex-shrink: 0;
	}

	.status-chip {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		height: 36px;
		padding: 0 14px;
		border: 1px solid var(--glass-border);
		border-radius: var(--radius-pill);
		background: var(--bg-surface);
		color: var(--text-muted);
		font: inherit;
		font-size: 0.85rem;
		font-weight: 700;
		white-space: nowrap;
		cursor: pointer;
		transition:
			border-color var(--transition-fast),
			color var(--transition-fast),
			background var(--transition-fast);

		.dot {
			width: 8px;
			height: 8px;
			border-radius: 50%;
			background: var(--text-dim);
		}

		&.busy .dot {
			background: var(--success);
			box-shadow: 0 0 8px var(--success);
		}

		&:hover,
		&:focus-visible,
		&.open {
			color: var(--text-main);
			border-color: var(--glass-border-bright);
			background: var(--bg-elevated);
			outline: none;
		}
	}

	.status-popover {
		width: min(440px, calc(100vw - 32px));
		max-height: 70vh;
		overflow-y: auto;
	}
</style>
