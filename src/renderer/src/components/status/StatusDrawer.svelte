<script lang="ts">
	import { onMount, onDestroy } from "svelte";
	import SystemResources from "./SystemResources.svelte";
	import CleanupActions from "./CleanupActions.svelte";
	import { StatusDrawerState } from "./StatusDrawerState.svelte";

	const state = new StatusDrawerState();

	onMount(() => {
		state.initialize();
	});

	onDestroy(() => {
		state.destroy();
	});
</script>

<div class="status-drawer">
	<SystemResources
		sysInfo={state.sysInfo}
		sysUsage={state.sysUsage}
		cpuHistory={state.cpuHistory}
		ramHistory={state.ramHistory}
		gpuHistoryMap={state.gpuHistoryMap}
	/>

	<div class="divider"></div>

	<CleanupActions
		isCleaning={state.isCleaning}
		showCleanupSuccess={state.showCleanupSuccess}
		handleCleanup={() => state.handleCleanup()}
		isClearingCache={state.isClearingCache}
		showCacheSuccess={state.showCacheSuccess}
		handleClearCache={() => state.handleClearCache()}
		shaderCacheSize={state.shaderCacheSize}
		isDroppingCaches={state.isDroppingCaches}
		showDropSuccess={state.showDropSuccess}
		handleDropCaches={() => state.handleDropCaches()}
		isClearingSwap={state.isClearingSwap}
		showSwapSuccess={state.showSwapSuccess}
		handleClearSwap={() => state.handleClearSwap()}
	/>
</div>

<style lang="scss">
	.status-drawer {
		display: flex;
		flex-direction: column;
		gap: 20px;
		padding: 18px;
	}

	.divider {
		height: 1px;
		background: rgba(255, 255, 255, 0.06);
	}
</style>
