<script lang="ts">
	import Button from "@components/shared/Button.svelte";
	import type { PluginGuide } from "../../lib/features/types";
	import PluginGuideSteps from "./PluginGuideSteps.svelte";

	let {
		guide,
		hasAccountTab,
		onSetupAccount,
	}: {
		guide: PluginGuide;
		hasAccountTab: boolean;
		onSetupAccount: () => void;
	} = $props();

	const accountSteps = $derived(guide.account?.steps ?? []);
	const showSetup = $derived(hasAccountTab && accountSteps.length > 0);
</script>

<div class="guide">
	{#if guide.intro}
		<p class="intro">{guide.intro}</p>
	{/if}
	{#if guide.steps?.length}
		<PluginGuideSteps steps={guide.steps} />
	{/if}
	{#if showSetup}
		<div>
			<Button variant="primary" size="sm" onclick={onSetupAccount}>Set up account</Button>
		</div>
	{/if}
</div>

<style lang="scss">
	.guide {
		display: flex;
		flex-direction: column;
		gap: 20px;
	}

	.intro {
		margin: 0;
		max-width: 68ch;
		font-size: 0.9375rem;
		line-height: 1.55;
		color: var(--text-main);
	}
</style>
