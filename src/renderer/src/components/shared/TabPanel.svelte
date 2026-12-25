<script lang="ts">
	import { cubicOut } from "svelte/easing";
	import { fade, fly } from "svelte/transition";
	import type { Snippet } from "svelte";
	import type { SlideDirection } from "./tabs";
	import { prefersReducedMotion } from "./motion";
	import { TAB_MOTION } from "./tabs";

	const LEAVING_CLASS = "leaving";

	let {
		key,
		direction,
		children
	}: { key: string; direction: SlideDirection; children: Snippet } = $props();

	const reduced = prefersReducedMotion();
	const inMs = reduced ? 0 : TAB_MOTION.inMs;
	const outMs = reduced ? 0 : TAB_MOTION.outMs;
	const offset = reduced ? 0 : TAB_MOTION.offsetPx;

	/* The leaving panel stops taking clicks while it fades out. */
	function fadeOutPanel(node: Element, params: { duration: number }) {
		node.classList.add(LEAVING_CLASS);
		return fade(node, params);
	}
</script>

<div class="tab-panels">
	{#key key}
		<div
			class="tab-panel"
			in:fly={{ x: offset * direction, duration: inMs, easing: cubicOut }}
			out:fadeOutPanel={{ duration: outMs }}
		>
			{@render children()}
		</div>
	{/key}
</div>

<style lang="scss">
	.tab-panels {
		display: grid;
		min-width: 0;
		min-height: 0;
	}

	.tab-panel {
		grid-area: 1 / 1;
		min-width: 0;
		min-height: 0;

		&:global(.leaving) {
			pointer-events: none;
		}
	}
</style>
