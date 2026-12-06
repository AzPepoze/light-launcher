<script lang="ts">
	import type { RunPageState } from "@components/run/RunPageState.svelte";
	import Button from "@components/shared/Button.svelte";

	let { run }: { run: RunPageState } = $props();
</script>

<div class="run-actions">
	<Button
		variant="secondary"
		icon="play_arrow"
		tooltip="Run in background (keep the launcher open)"
		onclick={() => run.handleLaunch(false)}
	>
		Run in background
	</Button>
	<Button variant="primary" icon="rocket_launch" onclick={() => run.handleLaunch(true)}>Launch</Button>
</div>

<style lang="scss">
	.run-actions {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
</style>
