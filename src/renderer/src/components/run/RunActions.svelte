<script lang="ts">
	import type { RunPageState } from "@components/run/RunPageState.svelte";
	import Button from "@components/shared/Button.svelte";
	import LaunchButton from "./LaunchButton.svelte";

	let { run }: { run: RunPageState } = $props();
</script>

<div class="run-actions">
	<LaunchButton onLaunch={() => run.handleLaunch(true)} />
	<div class="secondary-actions">
		<Button
			variant="secondary"
			icon="play_arrow"
			tooltip="Run in background (keep the launcher open)"
			onclick={() => run.handleLaunch(false)}
		>
			Run in background
		</Button>
		<Button
			variant="secondary"
			icon="save"
			loading={run.isSaving}
			tooltip="Save configuration"
			onclick={() => run.handleSave()}
		>
			Save
		</Button>
	</div>
</div>

<style lang="scss">
	.run-actions {
		display: flex;
		flex-direction: column;
		gap: 12px;
		min-width: 0;
	}

	.secondary-actions {
		display: flex;
		flex-direction: column;
		gap: 8px;

		:global(.button) {
			width: 100%;
			min-width: 0;
			box-sizing: border-box;
		}
	}
</style>
