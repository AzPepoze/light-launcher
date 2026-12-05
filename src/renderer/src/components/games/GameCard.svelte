<script lang="ts">
	import type { Snippet } from "svelte";
	import Badge from "@components/shared/Badge.svelte";
	import CoverImage from "@components/shared/CoverImage.svelte";
	import Icon from "@components/shared/Icon.svelte";
	import IconButton from "@components/shared/IconButton.svelte";
	import Marquee from "@components/shared/Marquee.svelte";
	import { tooltip } from "@components/shared/tooltip";
	import CardRunningIndicator from "./CardRunningIndicator.svelte";
	import CardSelectionCheckbox from "./CardSelectionCheckbox.svelte";
	import { getDominantColor } from "../../lib/dominantColor";
	import { deprioritizeExeIcon, watchExeIcon } from "../../lib/iconService";
	import { cardIcons } from "./cardIcons.svelte";
	import type { CardBadge, GameCardModel } from "./gameCard";

	let {
		model,
		layout = "grid",
		variant = "cover",
		fallbackIcon = "videogame_asset",
		ratio = 1,
		selectable = false,
		selected = false,
		blurUntilHover = false,
		tint = false,
		playOverlay = false,
		onOpen,
		onContext,
		onConfigure,
		actions
	}: {
		/** The card to show. Null shows a loading placeholder in the same space. */
		model: GameCardModel | null;
		layout?: "grid" | "list";
		/** The card look: the media cover, or the padded square frame used for local games. */
		variant?: "cover" | "icon";
		/** Material icon shown when the card has neither a cover nor an exe icon. */
		fallbackIcon?: string;
		/** Width divided by height of the cover in grid layout. */
		ratio?: number;
		selectable?: boolean;
		selected?: boolean;
		/** Covers stay blurred until the card is hovered or focused. The overlay is never blurred. */
		blurUntilHover?: boolean;
		/** Tints the hover glow with the colour of the icon. */
		tint?: boolean;
		/** Shows a play sign over the cover on hover and keyboard focus. Grid layout only. */
		playOverlay?: boolean;
		/** Runs on click or Enter. The event tells the parent which modifier keys were held. */
		onOpen?: (event: MouseEvent | KeyboardEvent) => void;
		/** Opens the card's context menu at the pointer. */
		onContext?: (event: MouseEvent) => void;
		onConfigure?: () => void;
		/** Extra buttons that sit beside the card, outside the card's own button. */
		actions?: Snippet;
	} = $props();

	const iconPath = $derived(model?.iconPath ?? null);
	const customIconPath = $derived(model?.customIconPath ?? null);
	const badges = $derived(model?.badges ?? []);
	const startBadges = $derived(badges.filter((badge) => badge.corner === "start"));
	const endBadges = $derived(badges.filter((badge) => badge.corner === "end"));
	const framed = $derived(variant === "icon");

	/** The executable icon as a data URL, shown only when the card has no cover. */
	const exeIcon = $derived(iconPath ? (cardIcons.gameIcons[iconPath] ?? "") : "");
	let exeImgEl = $state<HTMLImageElement>();
	let tintRgb = $state("255,255,255");

	// Visible cards are loaded first. The loader batches results per frame.
	$effect(() => {
		const path = iconPath;
		if (!path) return;
		watchExeIcon(path);
		void cardIcons.request(path, customIconPath, "high");
		return () => deprioritizeExeIcon(path);
	});

	async function tintFromIcon() {
		if (!tint || !exeIcon) return;
		const color = await getDominantColor(exeIcon, exeImgEl);
		if (color) tintRgb = color.join(",");
	}

	function handleContext(event: MouseEvent) {
		event.preventDefault();
		event.stopPropagation();
		onContext?.(event);
	}
</script>

{#snippet badgeMark(badge: CardBadge)}
	<span class="state-badge {badge.kind}" role="img" aria-label={badge.label} use:tooltip={badge.label}>
		<Badge icon={badge.icon} tone={badge.tone} />
	</span>
{/snippet}

{#snippet art(size: number)}
	{#if model?.cover}
		<CoverImage game={model.cover} />
	{:else if exeIcon}
		<img bind:this={exeImgEl} class="exe-icon" src={exeIcon} alt="" />
	{:else}
		<Icon name={fallbackIcon} {size} class="placeholder" />
	{/if}
{/snippet}

{#if model}
	<div
		class="game-card {layout}"
		class:selected
		class:tint
		class:running={model.running}
		style:--tint-rgb={tintRgb}
	>
		<button
			class="tile"
			class:framed
			type="button"
			data-grid-key={model.key}
			aria-label="Open {model.title}"
			aria-pressed={selectable ? selected : undefined}
			onclick={(event) => onOpen?.(event)}
			onmouseenter={() => void tintFromIcon()}
			oncontextmenu={handleContext}
		>
			{#if layout === "grid"}
				<span class="cover" class:blurred={blurUntilHover && !framed} style:aspect-ratio={ratio}>
					{@render art(framed ? 56 : 40)}
					{#if playOverlay}
						<span class="play-overlay" aria-hidden="true"><Icon name="play_arrow" size={44} /></span>
					{/if}

					{#if model.running}
						<CardRunningIndicator compact />
					{/if}

					{#if startBadges.length > 0 || selectable}
						<span class="corner start">
							{#if selectable}<CardSelectionCheckbox isSelected={selected} inline />{/if}
							{#each startBadges as badge (badge.kind)}
								{@render badgeMark(badge)}
							{/each}
						</span>
					{/if}
					{#if endBadges.length > 0}
						<span class="corner end">
							{#each endBadges as badge (badge.kind)}
								{@render badgeMark(badge)}
							{/each}
						</span>
					{/if}

					<span class="overlay">
						<Marquee text={model.title} class="name" />
						{#if model.subtitle}<span class="subtitle">{model.subtitle}</span>{/if}
						{#if model.details.length > 0}<span class="details">{model.details.join(" · ")}</span>{/if}
					</span>
				</span>
			{:else}
				{#if selectable}<CardSelectionCheckbox isSelected={selected} inline />{/if}
				<span class="row-art">
					{@render art(28)}
					{#if model.running}
						<CardRunningIndicator compact />
					{/if}
				</span>
				<span class="row-info">
					<span class="row-title">{model.title}</span>
					{#if model.subtitle}<span class="row-subtitle">{model.subtitle}</span>{/if}
				</span>
				<span class="row-badges">
					{#each badges as badge (badge.kind)}
						{@render badgeMark(badge)}
					{/each}
				</span>
			{/if}
		</button>

		{#if actions || onConfigure}
			<span class="actions">
				{@render actions?.()}
				{#if onConfigure}
					<IconButton icon="settings" label="Configure {model.title}" size={32} onclick={() => onConfigure()} />
				{/if}
			</span>
		{/if}
	</div>
{:else}
	<div class="game-card skeleton-card {layout}" aria-hidden="true">
		<span class="skeleton cover" class:framed style:aspect-ratio={layout === "grid" ? ratio : undefined}></span>
	</div>
{/if}

<style lang="scss">
	.game-card {
		position: relative;
		min-width: 0;
	}

	.tile {
		display: flex;
		flex-direction: column;
		width: 100%;
		min-width: 0;
		box-sizing: border-box;
		padding: 0;
		border: none;
		border-radius: var(--radius-md);
		background: transparent;
		color: var(--text-main);
		text-align: left;
		cursor: pointer;
		font: inherit;

		&:focus-visible {
			outline: 2px solid var(--accent-primary);
			outline-offset: 2px;
		}

		&:hover .cover,
		&:focus-visible .cover {
			transform: scale(1.03);
		}

		&:active .cover {
			transform: scale(0.97);
		}

		&:hover .cover.blurred :global(img),
		&:focus-visible .cover.blurred :global(img) {
			filter: none;
			transform: none;
		}
	}

	.cover {
		display: flex;
		position: relative;
		width: 100%;
		align-items: center;
		justify-content: center;
		border-radius: var(--radius-md);
		overflow: hidden;
		background: var(--bg-elevated);
		transition: transform var(--motion-quick) var(--ease-out);

		&.blurred :global(img) {
			filter: blur(18px);
			transform: scale(1.1);
			transition:
				filter var(--motion-base) var(--ease-out),
				transform var(--motion-base) var(--ease-out),
				opacity var(--motion-base) var(--ease-out);
		}

		:global(.frame) {
			position: absolute;
			inset: 0;
		}

		:global(.placeholder) {
			color: var(--text-muted);
		}

		/* The exe icon is small art: it keeps its shape and sits centred on the card. */
		.exe-icon {
			width: 48%;
			height: 48%;
			object-fit: contain;
		}
	}

	/* Local games use the padded square frame. */
	.tile.framed {
		padding: 8px;
		box-sizing: border-box;
		border-radius: var(--radius-lg);

		.cover {
			border: 2px solid rgb(255 255 255 / 0.06);
			border-radius: var(--radius-lg);
			background: var(--bg-base);
			transition:
				transform var(--motion-base) var(--ease-out),
				border-color var(--motion-base) var(--ease-out),
				box-shadow var(--motion-base) var(--ease-out);

			:global(img) {
				transition:
					transform var(--motion-quick) var(--ease-out),
					filter var(--motion-quick) var(--ease-out);
			}
		}

		.exe-icon {
			width: 100%;
			height: 100%;
			object-fit: cover;
		}

		&:hover .cover,
		&:focus-visible .cover {
			transform: translateY(-4px) scale(1.015);
			border-color: rgb(255 255 255 / 0.32);
			box-shadow: 0 0 16px rgb(255 255 255 / 0.28);
		}

		&:hover :global(img),
		&:focus-visible :global(img) {
			transform: scale(1.06);
			filter: brightness(1.05);
		}

		&:active .cover {
			transform: scale(0.98);
		}
	}

	.game-card.tint:hover .cover {
		box-shadow: 0 0 18px rgb(var(--tint-rgb) / 0.45);
	}

	.corner {
		position: absolute;
		top: 6px;
		display: flex;
		flex-wrap: wrap;
		gap: 4px;

		&.start {
			left: 6px;
		}

		&.end {
			right: 6px;
			justify-content: flex-end;
		}
	}

	/* Solid round icon badges, coloured by the tone the badge gets from its state. */
	.corner :global(.badge),
	.row-badges :global(.badge) {
		width: 26px;
		height: 26px;
		padding: 0;
		justify-content: center;
		border: none;
		border-radius: 50%;
		background: var(--tone);
		color: var(--bg-base);
		backdrop-filter: none;
	}

	/* Update is yellow and install is green, both with a dark icon. */
	.state-badge.updateAvailable :global(.badge) {
		--tone: var(--tile-update);
	}

	.state-badge.notInstalled :global(.badge) {
		--tone: var(--success);
	}

	/* Badge sets its icon to 14px inline, so this must win over that inline style. */
	.corner :global(.badge .material-symbols-rounded),
	.row-badges :global(.badge .material-symbols-rounded) {
		font-size: 16px !important;
	}

	/* Play sign over the cover: fades in on hover and focus. The card click still launches the game. */
	.play-overlay {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		background: rgb(0 0 0 / 0.35);
		color: #fff;
		opacity: 0;
		transition: opacity 160ms var(--ease-out);
		pointer-events: none;

		:global(.material-symbols-rounded) {
			padding: 8px;
			border-radius: 50%;
			background: rgb(0 0 0 / 0.55);
		}
	}

	.tile:hover .play-overlay,
	.tile:focus-visible .play-overlay {
		opacity: 1;
	}

	/* Bottom overlay: fades in with a 6px slide on hover and focus, always shown on touch. */
	.overlay {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 28px 10px 10px;
		background: linear-gradient(to top, rgb(0 0 0 / 0.75), transparent);
		color: #fff;
		opacity: 0;
		transform: translateY(6px);
		transition:
			opacity 160ms var(--ease-out),
			transform 160ms var(--ease-out);
		pointer-events: none;

		:global(.name) {
			display: block;
			overflow: hidden;
			white-space: nowrap;
			text-overflow: ellipsis;
			font-size: 0.95rem;
			font-weight: 600;
			line-height: 1.25;
		}

		:global(.name.scrolling) {
			overflow: visible;
			text-overflow: clip;
			width: max-content;
		}
	}

	.tile:hover .overlay,
	.tile:focus-visible .overlay {
		opacity: 1;
		transform: none;
	}

	/* Hold the slide until the card is hovered or focused. */
	.tile:not(:hover):not(:focus-visible) :global(.name.scrolling) {
		animation-play-state: paused;
	}

	.subtitle,
	.details {
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
		font-size: 0.8125rem;
	}

	.subtitle {
		color: rgb(255 255 255 / 0.8);
	}

	.details {
		color: rgb(255 255 255 / 0.6);
	}

	/* Touch screens have no hover, so the overlay stays on. */
	@media (hover: none) {
		.overlay {
			opacity: 1;
			transform: none;
		}
	}

	/* Grid actions sit over the bottom right of the cover, shown on hover and focus. */
	.game-card.grid .actions {
		position: absolute;
		right: 8px;
		bottom: 8px;
		display: flex;
		gap: 6px;
		opacity: 0;
		transition: opacity 160ms var(--ease-out);
	}

	.game-card.grid:hover .actions,
	.game-card.grid:focus-within .actions {
		opacity: 1;
	}

	/* List rows: a bordered bar with the art, the name and the path, then the actions. */
	.game-card.list {
		display: flex;
		align-items: center;
		gap: 12px;
	}

	.game-card.list .tile {
		flex: 1;
		display: flex;
		flex-direction: row;
		align-items: center;
		gap: 12px;
		height: 64px;
		padding: 8px 16px;
		box-sizing: border-box;
		border: 2px solid rgb(255 255 255 / 0.05);
		border-radius: var(--radius-lg);
		background: var(--bg-surface);
		transition:
			border-color var(--motion-quick) var(--ease-out),
			background var(--motion-quick) var(--ease-out);

		&:hover,
		&:focus-visible {
			border-color: var(--accent-primary);
		}

		&:hover .row-art :global(img),
		&:focus-visible .row-art :global(img) {
			transform: scale(1.08);
		}
	}

	.game-card.list.selected .tile {
		border-color: var(--accent-primary);
		background: var(--bg-elevated);
	}

	.game-card.list.tint .tile:hover {
		box-shadow: 0 4px 20px rgb(var(--tint-rgb) / 0.3);
	}

	.row-art {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 48px;
		height: 48px;
		flex-shrink: 0;
		overflow: hidden;
		border-radius: var(--radius-md);
		background: var(--bg-base);

		.exe-icon,
		:global(.placeholder) {
			width: 100%;
			height: 100%;
			object-fit: cover;
		}

		:global(.placeholder) {
			color: var(--text-muted);
		}

		:global(img) {
			transition: transform var(--motion-quick) var(--ease-out);
		}
	}

	.row-info {
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: 2px;
		min-width: 0;
	}

	.row-title,
	.row-subtitle {
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
	}

	.row-title {
		color: var(--text-main);
		font-size: 1rem;
		font-weight: 700;
	}

	.row-subtitle {
		color: var(--text-muted);
		font-size: 0.8125rem;
	}

	.row-badges {
		display: flex;
		gap: 4px;
		flex-shrink: 0;
	}

	.game-card.list .actions {
		display: flex;
		gap: 6px;
		flex-shrink: 0;
	}

	.skeleton-card .skeleton {
		display: block;
		width: 100%;
	}

	.skeleton-card .skeleton.framed {
		width: calc(100% - 16px);
		margin: 8px;
		border-radius: var(--radius-lg);
	}

	.skeleton-card.list .skeleton {
		height: 64px;
		border-radius: var(--radius-lg);
	}

	@media (prefers-reduced-motion: reduce) {
		.overlay {
			transform: none;
			transition: opacity 160ms linear;
		}

		.tile.framed {
			&:hover .cover,
			&:focus-visible .cover,
			&:active .cover {
				transform: none;
			}

			&:hover :global(img),
			&:focus-visible :global(img) {
				transform: none;
				filter: none;
			}
		}
	}
</style>
