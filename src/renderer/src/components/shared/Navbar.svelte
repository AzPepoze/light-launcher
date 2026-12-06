<script lang="ts">
	import appIcon from "@icons/appicon.png";
	import { isPageAvailable, platform } from "@stores/platformStore";
	import { notifications } from "@stores/notificationStore";
	import { groupRoutes, routes, type AppRoute } from "../../app/routes";
	import Icon from "./Icon.svelte";
	import IconButton from "./IconButton.svelte";
	import { tooltip } from "./tooltip";

	export let activePage: string = "home";
	export let onNavigate: (page: string) => void = () => {};
	/** Pinned rail shows the labels. The parent sizes the column to match. */
	export let pinned: boolean = false;
	export let onTogglePin: () => void = () => {};

	const navItems = routes.filter((route) => !route.hidden);
	const unreadCount = notifications.unreadCount;

	$: visibleItems = navItems.filter((item) => isPageAvailable(item.id, $platform.features));
	$: mainSections = groupRoutes(visibleItems.filter((item) => !item.bottom));
	$: bottomItems = visibleItems.filter((item) => item.bottom);

	let navbarRef: HTMLElement;
	let indicatorStyle = "";

	function navIcon(item: AppRoute, unread: number): string {
		if (item.id !== "notifications") return item.icon;
		return unread > 0 ? "notifications_active" : "notifications";
	}

	function badgeLabel(unread: number): string {
		return unread > 99 ? "99+" : String(unread);
	}

	function updateIndicator(id: string) {
		if (!navbarRef) return;
		const activeEl = navbarRef.querySelector(
			`button[data-id="${id}"]`,
		) as HTMLElement;
		if (activeEl) {
			const navRect = navbarRef.getBoundingClientRect();
			const btnRect = activeEl.getBoundingClientRect();
			const top = btnRect.top - navRect.top;
			indicatorStyle = `top: ${top}px; height: ${btnRect.height}px; opacity: 1;`;
		}
	}

	$: {
		if (activePage && navbarRef) {
			setTimeout(() => updateIndicator(activePage), 0);
		}
	}

	function setActive(id: string) {
		onNavigate(id);
	}
</script>

{#snippet navItem(item: AppRoute)}
	<button
		class="nav-item"
		data-id={item.id}
		class:active={activePage === item.id}
		on:click={() => setActive(item.id)}
		use:tooltip={item.label}
		aria-label={item.id === "notifications" && $unreadCount > 0
			? `${item.label}, ${$unreadCount} unread`
			: item.label}
		aria-current={activePage === item.id ? "page" : undefined}
	>
		{#if item.isCustomIcon}
			<img src={item.icon} class="custom-icon" alt="" />
		{:else}
			<Icon name={navIcon(item, $unreadCount)} size={22} class="icon" />
		{/if}
		{#if item.id === "notifications" && $unreadCount > 0}
			<span class="nav-badge" aria-hidden="true">{badgeLabel($unreadCount)}</span>
		{/if}
		<span class="nav-label">{item.label}</span>
	</button>
{/snippet}

<div class="navbar-wrapper" class:pinned>
	<div class="rail-head">
		<div class="brand-logo">
			<img src={appIcon} alt="App Logo" />
		</div>
		<div class="rail-toggle">
			<IconButton
				icon={pinned ? "left_panel_close" : "left_panel_open"}
				label={pinned ? "Collapse sidebar" : "Expand sidebar"}
				size={36}
				tone={pinned ? "accent" : "default"}
				onclick={onTogglePin}
			/>
		</div>
	</div>

	<nav class="navbar" bind:this={navbarRef}>
		<div class="indicator" style={indicatorStyle}></div>
		<div class="nav-main">
			{#each mainSections as section, index (section.group)}
				{#if index > 0}<div class="nav-divider" role="separator"></div>{/if}
				{#each section.items as item (item.id)}
					{@render navItem(item)}
				{/each}
			{/each}
		</div>
		<div class="nav-bottom">
			{#each bottomItems as item (item.id)}
				{@render navItem(item)}
			{/each}
		</div>
	</nav>
</div>

<style lang="scss">
	.navbar-wrapper {
		width: 100%;
		height: 100%;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		justify-content: flex-start;
		padding: 16px 0;
		gap: 24px;
		box-sizing: border-box;
		position: relative;
		overflow-x: hidden;
		overflow-y: auto;
		scrollbar-width: thin;
		scrollbar-color: var(--glass-border) transparent;
	}

	.brand-logo {
		width: 32px;
		height: 32px;
		display: flex;
		align-items: center;
		justify-content: center;
		cursor: pointer;
		/* In the flow above the icons, so a short window scrolls the icons and never slides them under the logo. */
		flex-shrink: 0;
		margin-left: 16px;

		img {
			width: 100%;
			height: 100%;
			object-fit: contain;
		}
	}

	.navbar {
		width: 100%;
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 4px;
		position: relative;
		flex: 1;
		min-height: 0;
		margin-block: 0;
	}

	/* Main pages stay centred; the bottom page is pinned to the rail's bottom edge. */
	.nav-main,
	.nav-bottom {
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 4px;
	}

	.nav-main {
		margin-block: auto;
	}

	.nav-bottom {
		flex-shrink: 0;
	}

	/* The toggle sits under the logo in the narrow rail and beside it in the pinned rail. */
	.rail-head {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 8px;
		width: 100%;
		box-sizing: border-box;
	}

	.rail-toggle {
		margin-left: 14px;
	}

	.navbar-wrapper.pinned .rail-head {
		flex-direction: row;
		align-items: center;
		justify-content: space-between;
		padding-right: 14px;
	}

	.navbar-wrapper.pinned .rail-toggle {
		margin-left: 0;
	}

	/* Spans the same width as a nav item, between two rail sections. */
	.nav-divider {
		flex-shrink: 0;
		height: 1px;
		margin: 6px 12px;
		background: var(--glass-border);
	}

	.indicator {
		position: absolute;
		left: 12px;
		width: 3px;
		border-radius: 0 var(--radius-pill) var(--radius-pill) 0;
		background: var(--accent-primary);
		box-shadow: 0 0 12px var(--accent-glow);
		opacity: 0;
		transition:
			top 400ms var(--ease-spring),
			height 300ms var(--ease-out),
			opacity 200ms ease;
		z-index: 2;
	}

	.nav-item {
		display: flex;
		align-items: center;
		justify-content: flex-start;
		margin: 0 12px;
		padding: 0 11px;
		height: 44px;
		flex-shrink: 0;
		border: none;
		background: transparent;
		color: var(--text-muted);
		font: inherit;
		text-align: left;
		cursor: pointer;
		border-radius: var(--radius-md);
		transition:
			transform var(--transition-spring),
			color var(--transition-fast);
		outline: none;
		position: relative;
		z-index: 3;

		:global(.icon) {
			flex-shrink: 0;
			color: inherit;
			transition:
				color var(--transition-fast),
				transform var(--transition-spring);
		}

		.nav-label {
			min-width: 0;
			margin-left: 12px;
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;
			font-size: 0.9rem;
			font-weight: 600;
			display: none;
		}

		.custom-icon {
			flex-shrink: 0;
			width: 22px;
			height: 22px;
			object-fit: contain;
			filter: grayscale(100%) opacity(0.6);
			transition:
				filter var(--transition-fast),
				transform var(--transition-spring);
		}

		&:hover {
			color: var(--text-main);
			.custom-icon {
				filter: grayscale(0%) opacity(0.9);
			}
		}

		&:active {
			transform: scale(0.9);
		}

		&.active {
			color: var(--accent-primary);

			:global(.icon) {
				color: var(--accent-primary);
			}

			.custom-icon {
				filter: grayscale(0%) opacity(1) drop-shadow(0 0 4px var(--accent-glow));
			}
		}
	}

	.nav-badge {
		position: absolute;
		top: 2px;
		right: 0;
		min-width: 18px;
		height: 18px;
		padding: 0 5px;
		box-sizing: border-box;
		border-radius: var(--radius-pill);
		background: var(--accent-primary);
		color: var(--bg-base);
		font-size: 0.7rem;
		font-weight: 700;
		line-height: 18px;
		text-align: center;
		pointer-events: none;
	}

	.navbar-wrapper.pinned .nav-label {
		display: block;
	}
</style>
