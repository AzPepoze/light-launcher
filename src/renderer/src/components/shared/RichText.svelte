<script lang="ts">
	import { parseInlineMarks } from "@lib/inlineMarks";

	let { text }: { text: string } = $props();

	const segments = $derived(parseInlineMarks(text));
</script>

{#each segments as segment, index (index)}{#if segment.mark === "strong"}<strong>{segment.text}</strong>{:else if segment.mark === "code"}<code>{segment.text}</code>{:else}{segment.text}{/if}{/each}

<style>
	strong {
		font-weight: 600;
	}

	code {
		padding: 1px 6px;
		border-radius: var(--radius-sm);
		background: var(--bg-input);
		font-family: ui-monospace, monospace;
		font-size: 0.92em;
	}
</style>
