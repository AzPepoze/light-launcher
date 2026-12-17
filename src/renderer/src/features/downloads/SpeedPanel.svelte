<script lang="ts">
	import Badge from "@components/shared/Badge.svelte";
	import Icon from "@components/shared/Icon.svelte";
	import Sparkline from "@components/shared/Sparkline.svelte";
	import { speed as formatSpeed } from "../../lib/features/format";
	import { speedLimitLabel } from "./speedView";

	const CHART_HEIGHT = 24;

	let {
		speed,
		samples,
		active,
		queued,
		limitKBps
	}: {
		/** Bytes per second, all downloads together. */
		speed: number;
		samples: number[];
		active: number;
		queued: number;
		limitKBps: number;
	} = $props();

	const limit = $derived(speedLimitLabel(limitKBps));
	const isMoving = $derived(active > 0);
</script>

<section class="speed-line" aria-label="Total speed">
	<Icon name="download" size={18} />
	<span class="value">{formatSpeed(speed)}</span>
	<span class="counts">· {active} active · {queued} queued</span>
	{#if limit}<Badge icon="speed">{limit}</Badge>{/if}
	{#if isMoving}
		<div class="chart">
			<Sparkline {samples} height={CHART_HEIGHT} label="Total speed over the last minute" />
		</div>
	{/if}
</section>

<style lang="scss">
	.speed-line {
		display: flex;
		align-items: center;
		gap: 8px;
		height: 32px;
		margin-bottom: 12px;
		color: var(--text-muted);
		font-size: 0.85rem;
	}

	.value {
		color: var(--text-main);
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}

	.counts {
		white-space: nowrap;
	}

	.chart {
		flex: 1;
		min-width: 0;
		height: 24px;
	}
</style>
