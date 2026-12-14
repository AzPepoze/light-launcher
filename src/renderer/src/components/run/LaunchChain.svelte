<script lang="ts">
	import type { LaunchOptions } from "@shared";
	import Icon from "@components/shared/Icon.svelte";
	import { platform } from "@stores/platformStore";
	import { launchChain } from "./launchChain";

	let { options }: { options: LaunchOptions } = $props();

	const steps = $derived(launchChain(options, $platform.features));
</script>

<div class="launch-chain">
	<p class="caption">Launch order</p>
	{#if steps.length > 0}
		<ol class="chain" aria-label="Launch order">
			{#each steps as step, index (index)}
				{#if index > 0}
					<li class="separator" aria-hidden="true"><Icon name="chevron_right" size={18} /></li>
				{/if}
				<li class="chip">{step}</li>
			{/each}
		</ol>
	{:else}
		<p class="empty">Choose a launcher to see the launch order.</p>
	{/if}
</div>

<style lang="scss">
	.launch-chain {
		display: flex;
		flex-direction: column;
		gap: 10px;
		min-width: 0;
	}

	.caption,
	.empty {
		margin: 0;
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--text-muted);
	}

	.chain {
		display: flex;
		align-items: center;
		gap: 6px;
		margin: 0;
		padding: 0 0 4px;
		list-style: none;
		overflow-x: auto;
	}

	.chip {
		flex-shrink: 0;
		max-width: 240px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		padding: 6px 12px;
		border: 1px solid var(--glass-border);
		border-radius: var(--radius-pill);
		background: var(--bg-elevated);
		color: var(--text-main);
		font-size: 0.85rem;
		font-weight: 700;
	}

	.separator {
		display: flex;
		flex-shrink: 0;
		color: var(--text-muted);
	}
</style>
