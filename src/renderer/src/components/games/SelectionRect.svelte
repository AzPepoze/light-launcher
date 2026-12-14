<script lang="ts">
	import type { Rect } from "./gridSelection";

	let { rect = null }: { rect?: Rect | null } = $props();
</script>

{#if rect && rect.w > 0 && rect.h > 0}
	<div
		class="selection-rect"
		style:left="{rect.x}px"
		style:top="{rect.y}px"
		style:width="{rect.w}px"
		style:height="{rect.h}px"
	></div>
{/if}

<style lang="scss">
	.selection-rect {
		position: fixed;
		z-index: 9000;
		pointer-events: none;
		border: 1px solid var(--accent-primary);
		background: color-mix(in srgb, var(--accent-primary) 12%, transparent);
		border-radius: var(--radius-sm);
		animation: selection-rect-in 120ms ease-out;
	}

	@keyframes selection-rect-in {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.selection-rect {
			animation: none;
		}
	}
</style>
