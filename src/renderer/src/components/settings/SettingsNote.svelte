<script lang="ts">
	import type { Snippet } from "svelte";

	let { children }: { children: Snippet } = $props();
</script>

<p class="note">{@render children()}</p>

<style lang="scss">
	.note {
		margin: 0;
		color: var(--text-muted);
		font-size: 0.85rem;
	}
</style>
