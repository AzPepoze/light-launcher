<script lang="ts">
	import type { Snippet } from "svelte";
	import IconButton from "./IconButton.svelte";

	let {
		sideWidth = "var(--side-pane-width)",
		collapsed = $bindable(true),
		sideLabel,
		side,
		main
	}: {
		/** Any CSS length, normally a token such as var(--side-pane-width). */
		sideWidth?: string;
		/** Narrow pages only: true hides the side pane until the toggle opens it. */
		collapsed?: boolean;
		/** Names the side pane on the drawer toggle. */
		sideLabel: string;
		side: Snippet;
		main: Snippet;
	} = $props();

	const toggleLabel = $derived(collapsed ? `Show ${sideLabel}` : `Hide ${sideLabel}`);

	function toggle() {
		collapsed = !collapsed;
	}
</script>

<div class="split-layout" class:collapsed style:--side-width={sideWidth}>
	<aside class="split-side" aria-label={sideLabel}>
		{@render side()}
	</aside>
	<div class="split-main">
		<div class="split-toggle">
			<IconButton
				icon={collapsed ? "left_panel_open" : "left_panel_close"}
				label={toggleLabel}
				onclick={toggle}
			/>
		</div>
		<div class="split-content">
			{@render main()}
		</div>
	</div>
</div>

<style lang="scss">
	.split-layout {
		position: relative;
		display: grid;
		grid-template-columns: var(--side-width) minmax(0, 1fr);
		gap: 24px;
		align-items: start;
		min-width: 0;
	}

	.split-side {
		min-width: 0;
	}

	.split-main,
	.split-content {
		min-width: 0;
	}

	.split-toggle {
		display: none;
	}

	/* Below the page breakpoint the side pane becomes a drawer over the main content.
	   The toggle sits in a narrow left column beside the content, so it takes no row of its own. */
	@media (max-width: 1000px) {
		.split-layout {
			grid-template-columns: minmax(0, 1fr);
		}

		.split-main {
			display: grid;
			grid-template-columns: auto minmax(0, 1fr);
			gap: 12px;
			align-items: start;
		}

		.split-toggle {
			display: flex;
		}

		.split-side {
			position: absolute;
			top: 0;
			bottom: 0;
			left: 0;
			z-index: 6;
			width: min(var(--side-width), 85%);
			padding: 16px;
			overflow-y: auto;
			background: var(--bg-surface);
			border-right: 2px solid var(--glass-border);
			box-shadow: var(--glass-shadow);
			transition: transform var(--transition-normal);
		}

		.collapsed .split-side {
			transform: translateX(-105%);
			visibility: hidden;
			transition:
				transform var(--transition-normal),
				visibility var(--transition-normal);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.split-side {
			transition: none !important;
		}
	}
</style>
