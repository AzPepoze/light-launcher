<script lang="ts">
	import type { SourceProblem } from "@shared";
	import { OpenURL } from "@lib/api";
	import { navigateToPluginTab } from "@stores/navigationStore";
	import Button from "./Button.svelte";
	import Notice from "./Notice.svelte";
	import { problemButton, type ProblemButton } from "./sourceProblemButton";

	let {
		problem,
		source,
		sourceLabel,
		onretry
	}: {
		problem: SourceProblem;
		source: string;
		sourceLabel: string;
		onretry?: () => void;
	} = $props();

	const button = $derived(visibleButton(problemButton(problem, sourceLabel)));

	function visibleButton(found: ProblemButton | null): ProblemButton | null {
		if (found?.kind === "retry" && !onretry) return null;
		return found;
	}

	function runButton() {
		if (!button) return;
		if (button.kind === "openAccount") navigateToPluginTab(source, "account");
		if (button.kind === "openSettings") navigateToPluginTab(source, "settings");
		if (button.kind === "retry") onretry?.();
		if (button.kind === "openUrl" && problem.url) void OpenURL(problem.url);
	}
</script>

<Notice tone="error">
	<p class="message">{problem.message}</p>
	{#if problem.hint}<p class="hint">{problem.hint}</p>{/if}
	{#if button}
		<div class="actions">
			<Button size="sm" onclick={runButton}>{button.label}</Button>
		</div>
	{/if}
</Notice>

<style lang="scss">
	p {
		margin: 0;
	}

	.message {
		font-weight: 600;
	}

	.hint {
		margin-top: 4px;
		color: var(--text-muted);
		font-size: 0.85rem;
	}

	.actions {
		margin-top: 10px;
	}
</style>
