<script lang="ts">
	import type { Snippet } from "svelte";
	import { onMount, tick } from "svelte";
	import Badge from "./Badge.svelte";
	import Icon from "./Icon.svelte";
	import TabPanel from "./TabPanel.svelte";
	import { trackSlideDirection } from "./slideDirection.svelte";
	import { tooltip } from "./tooltip";
	import {
		indicatorBox,
		indicatorStyle,
		nextTabId,
		type TabBox,
		type TabItem,
		type TabOrientation,
		type TabVariant
	} from "./tabs";

	const ICON_PX = 18;
	const ICON_ONLY_PX = 20;

	let {
		tabs,
		value,
		onChange,
		"aria-label": ariaLabel,
		showZeroBadges = false,
		variant = "pill",
		orientation = "horizontal",
		children
	}: {
		tabs: TabItem[];
		value: string;
		onChange: (id: string) => void;
		"aria-label": string;
		/** Shows a badge with a zero count too. Off by default, since most tabs hide an empty count. */
		showZeroBadges?: boolean;
		/** Pill is the default; underline draws a 2px line under the active tab; rail is a row of icon tiles. */
		variant?: TabVariant;
		/** Horizontal is the default; vertical stacks the tabs in a column and uses Up and Down. */
		orientation?: TabOrientation;
		/** Content of the active tab; it slides in with the tab. Leave out when the content sits elsewhere. */
		children?: Snippet<[string]>;
	} = $props();

	let strip: HTMLDivElement | undefined = $state();
	let indicator: TabBox | null = $state(null);
	let ready = $state(false);
	const slide = trackSlideDirection(
		() => tabs.map((tab) => tab.id),
		() => value
	);

	/* Arrow keys, Home and End move between tabs and select the one reached. */
	function handleKeydown(event: KeyboardEvent) {
		const next = nextTabId(
			tabs.map((tab) => tab.id),
			value,
			event.key,
			orientation
		);
		if (next === null) return;
		event.preventDefault();
		onChange(next);
		const tablist = event.currentTarget as HTMLElement;
		tablist.querySelector<HTMLElement>(`[data-id="${CSS.escape(next)}"]`)?.focus();
	}

	function activeButton(): HTMLElement | null {
		if (!strip) return null;
		return strip.querySelector<HTMLElement>(`[data-id="${CSS.escape(value)}"]`);
	}

	function measureIndicator() {
		const button = activeButton();
		if (!button || !strip) return;
		const stripBox = strip.getBoundingClientRect();
		const buttonBox = button.getBoundingClientRect();
		indicator = indicatorBox(
			{
				left: buttonBox.left - stripBox.left,
				top: buttonBox.top - stripBox.top,
				width: buttonBox.width,
				height: buttonBox.height
			},
			variant,
			orientation
		);
		if (!ready) enableMotionAfterPaint();
	}

	/* Two frames: the first paints the indicator at its start spot, so the slide does not start from 0. */
	function enableMotionAfterPaint() {
		requestAnimationFrame(() => requestAnimationFrame(() => (ready = true)));
	}

	/* An icon-only tab has no visible label, so its tooltip falls back to the label. */
	function tooltipOf(tab: TabItem): string {
		if (!tab.iconOnly) return tab.hint ?? "";
		return tab.hint ?? tab.label;
	}

	function iconSizeOf(tab: TabItem): number {
		return tab.iconOnly ? ICON_ONLY_PX : ICON_PX;
	}

	$effect(() => {
		void tabs;
		void value;
		void variant;
		void orientation;
		tick().then(measureIndicator);
	});

	onMount(() => {
		if (!strip) return;
		const observer = new ResizeObserver(measureIndicator);
		observer.observe(strip);
		return () => observer.disconnect();
	});
</script>

{#snippet countBadge(tab: TabItem)}
	{#if tab.badge !== undefined && (tab.badge > 0 || showZeroBadges)}
		<Badge tone={tab.badge > 0 ? "accent" : "neutral"}>{tab.badge}</Badge>
	{/if}
{/snippet}

<div
	bind:this={strip}
	class="tabs {variant} {orientation}"
	role="tablist"
	aria-label={ariaLabel}
	aria-orientation={orientation}
	onkeydown={handleKeydown}
>
	<span
		class="indicator"
		class:measured={indicator !== null}
		class:ready
		style={indicator ? indicatorStyle(indicator, orientation) : ""}
		aria-hidden="true"
	></span>
	{#each tabs as tab (tab.id)}
		{@const selected = tab.id === value}
		<button
			type="button"
			role="tab"
			class="tab"
			class:selected
			class:icon-only={tab.iconOnly}
			aria-selected={selected}
			aria-label={tab.iconOnly ? tab.label : undefined}
			tabindex={selected ? 0 : -1}
			data-id={tab.id}
			use:tooltip={tooltipOf(tab)}
			onclick={() => onChange(tab.id)}
		>
			{#if tab.icon}
				<Icon name={tab.icon} size={iconSizeOf(tab)} filled={selected && variant === "rail"} />
			{/if}
			{#if !tab.iconOnly}<span>{tab.label}</span>{/if}
			{#if tab.dot}<span class="dot {tab.dot}" aria-hidden="true"></span>{/if}
			{#if tab.iconOnly}
				<span class="corner">{@render countBadge(tab)}</span>
			{:else}
				{@render countBadge(tab)}
			{/if}
		</button>
	{/each}
</div>
{#if children}
	<TabPanel key={value} direction={slide.direction}>
		{@render children(value)}
	</TabPanel>
{/if}

<style lang="scss">
	.tabs {
		--indicator-ms: 220ms;
		position: relative;
		display: flex;
		flex-wrap: wrap;
		gap: 6px;

		&.vertical {
			flex-direction: column;
			flex-wrap: nowrap;
			align-items: flex-start;
		}
	}

	.indicator {
		position: absolute;
		top: 0;
		left: 0;
		z-index: 0;
		box-sizing: border-box;
		opacity: 0;
		pointer-events: none;

		&.measured {
			opacity: 1;
		}

		&.ready {
			transition:
				transform var(--indicator-ms) var(--ease-out),
				width var(--indicator-ms) var(--ease-out),
				height var(--indicator-ms) var(--ease-out);
		}
	}

	.tabs.pill .indicator {
		border: 1px solid color-mix(in srgb, var(--accent-primary) 45%, transparent);
		border-radius: var(--radius-pill);
		background: color-mix(in srgb, var(--accent-primary) 12%, transparent);
	}

	.tabs.underline .indicator {
		background: var(--accent-primary);
	}

	.tabs.rail .indicator {
		border-radius: var(--radius-md);
		background: var(--bg-elevated);
	}

	/* The 3px accent bar sits on the outer edge: the left edge in a column, the bottom edge in a row. */
	.tabs.rail.vertical .indicator::before {
		content: "";
		position: absolute;
		left: -6px;
		top: 10px;
		bottom: 10px;
		width: 3px;
		border-radius: 2px;
		background: var(--accent-primary);
	}

	.tabs.rail.horizontal .indicator::before {
		content: "";
		position: absolute;
		left: 10px;
		right: 10px;
		bottom: -6px;
		height: 3px;
		border-radius: 2px;
		background: var(--accent-primary);
	}

	.tab {
		position: relative;
		z-index: 1;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 6px 14px;
		border: 1px solid transparent;
		border-radius: var(--radius-pill);
		background: transparent;
		color: var(--text-muted);
		font: inherit;
		font-size: 0.9rem;
		font-weight: 700;
		cursor: pointer;
		transition: color var(--transition-fast);

		&:hover {
			color: var(--text-main);
		}

		&.selected {
			color: var(--accent-primary);
		}

		&:focus-visible {
			outline: 2px solid var(--accent-primary);
			outline-offset: 2px;
		}
	}

	.tabs.rail .tab {
		box-sizing: border-box;
		width: 40px;
		height: 40px;
		padding: 0;
		justify-content: center;
		border-radius: var(--radius-md);

		&.selected {
			color: var(--text-main);
		}
	}

	/* The count sits in the tile's top-right corner, outside the glyph, and never takes layout space. */
	.corner {
		position: absolute;
		z-index: 2;
		top: -4px;
		right: -4px;
		pointer-events: none;
	}

	.tabs.rail .corner :global(.badge) {
		min-width: 18px;
		padding: 0 5px;
		border: none;
		background: var(--bg-surface);
		box-shadow: 0 0 0 1px var(--glass-border);
		color: var(--text-muted);
		font-size: 0.6875rem;
		font-weight: 600;
		line-height: 18px;
	}

	.tabs.underline.horizontal {
		gap: 4px;
		border-bottom: 1px solid var(--glass-border);

		.tab {
			margin-bottom: -1px;
			padding: 10px 14px;
			border: none;
			border-bottom: 2px solid transparent;
			border-radius: 0;
			background: transparent;
			font-size: 0.875rem;
			font-weight: 500;

			&.selected {
				color: var(--text-main);
			}
		}
	}

	.dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;

		&.success {
			background: var(--success);
		}

		&.warning {
			background: var(--warning);
		}

		&.muted {
			background: var(--text-dim);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.indicator.ready {
			transition: none;
		}
	}
</style>
