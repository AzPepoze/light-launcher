<script lang="ts">
	import Button from "@components/shared/Button.svelte";
	import RichText from "@components/shared/RichText.svelte";
	import { OpenURL } from "@lib/api";
	import type { PluginGuideStep } from "../../lib/features/types";

	let { steps }: { steps: PluginGuideStep[] } = $props();

	function isHttpsLink(link: string): boolean {
		return link.startsWith("https://");
	}

	function hostOf(link: string): string {
		try {
			return new URL(link).hostname;
		} catch {
			return link;
		}
	}

	function openLink(link: string) {
		if (isHttpsLink(link)) OpenURL(link);
	}
</script>

<ol class="steps">
	{#each steps as step, index (index)}
		<li>
			<span class="marker" aria-hidden="true">{index + 1}</span>
			<div class="content">
				<h4>{step.title}</h4>
				{#if step.body}
					<p class="body"><RichText text={step.body} /></p>
				{/if}
				{#if step.link && isHttpsLink(step.link)}
					<Button size="sm" icon="open_in_new" class="open-link" onclick={() => openLink(step.link ?? "")}>
						Open {hostOf(step.link)}
					</Button>
				{/if}
			</div>
		</li>
	{/each}
</ol>

<style lang="scss">
	.steps {
		display: flex;
		flex-direction: column;
		gap: 18px;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li {
		position: relative;
		display: grid;
		grid-template-columns: 28px minmax(0, 1fr);
		column-gap: 14px;
	}

	/* The line runs from this circle down through the gap to the next circle. */
	li:not(:last-child)::before {
		content: "";
		position: absolute;
		top: 28px;
		bottom: -18px;
		left: 13px;
		width: 1px;
		background: var(--glass-border);
	}

	.marker {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 28px;
		height: 28px;
		border: 1px solid var(--glass-border-bright);
		border-radius: 50%;
		background: var(--bg-surface);
		color: var(--text-main);
		font-size: 0.8125rem;
		font-weight: 600;
	}

	.content {
		display: flex;
		flex-direction: column;
		gap: 6px;
		min-width: 0;
		padding-top: 2px;
	}

	h4 {
		margin: 0;
		font-size: 0.9375rem;
		font-weight: 600;
		color: var(--text-main);
	}

	.body {
		margin: 0;
		max-width: 68ch;
		font-size: 0.875rem;
		line-height: 1.55;
		color: var(--text-muted);
	}

	.content :global(.open-link) {
		align-self: flex-start;
	}
</style>
