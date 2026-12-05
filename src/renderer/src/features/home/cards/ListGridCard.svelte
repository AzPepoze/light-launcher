<script lang="ts">
	import CardRunningIndicator from "../../../components/games/CardRunningIndicator.svelte";
	import CardSelectionCheckbox from "../../../components/games/CardSelectionCheckbox.svelte";
	import Icon from "@components/shared/Icon.svelte";
	import { tooltip } from "@components/shared/tooltip";
	import { getGamePath } from "@lib/gameUtils";
	import LauncherMenu from "../shared/LauncherMenu.svelte";
	import { iconFade } from "@lib/iconReveal";
	import { cardIconState, type CardIconState } from "../shared/cardIconState";

	export let game: any;
	export let icon: string = "";
	export let iconPending: boolean = false;
	/** The icon was cached when the card was created, so it shows without a fade. */
	export let instant: boolean = false;
	export let isRunning: boolean = false;
	export let isSelectionMode: boolean = false;
	export let isSelected: boolean = false;
	export let onLaunch: (game: any) => void = () => {};
	export let onConfigure: (game: any) => void = () => {};
	export let onChooseLauncher: (launcherPath: string | null) => void = () => {};
	export let onSelect: (game: any, shiftKey: boolean, ctrlKey?: boolean) => void = () => {};

	let imageFailed = false;
	let lastIcon = icon;
	let displayState: CardIconState = "missing";

	$: displayState = cardIconState({ icon, pending: iconPending, failed: imageFailed });

	$: if (icon !== lastIcon) {
		lastIcon = icon;
		imageFailed = false;
	}

	function handleLaunch(event?: MouseEvent) {
		if (isSelectionMode) {
			onSelect(game, !!event?.shiftKey, !!(event?.ctrlKey || event?.metaKey));
			return;
		}
		onLaunch(game);
	}

	function handleConfigure() {
		onConfigure(game);
	}

	function handleIconError() {
		imageFailed = true;
	}
</script>

<div
	class="list-card"
	class:running={isRunning}
	class:selection-mode={isSelectionMode}
	class:selected={isSelected}
	on:click={handleLaunch}
	role="button"
	tabindex="0"
	on:keydown={(e) => e.key === "Enter" && handleLaunch()}
>
	{#if isSelectionMode}
		<CardSelectionCheckbox {isSelected} inline={true} />
	{/if}

	<div class="icon-section">
		{#if displayState === "ready"}
			<img
				use:iconFade={icon}
				src={icon}
				alt={game.name}
				class="game-icon"
				class:instant
				decoding="async"
				draggable="false"
				on:error={handleIconError}
			/>
		{:else if displayState === "pending"}
			<div class="icon-skeleton" aria-hidden="true"></div>
		{:else}
			<div class="fallback-wrapper">
				<Icon name="rocket_launch" size={32} />
			</div>
		{/if}

		{#if isRunning}
			<CardRunningIndicator compact={true} />
		{/if}
	</div>

	<div class="content-section">
		<div class="info">
			<span class="game-name">{game.name}</span>
			<span class="game-path">{getGamePath(game)}</span>
		</div>

		<div class="actions">
			<LauncherMenu {game} onChoose={onChooseLauncher} />
			<button
				class="action-btn play"
				use:tooltip={"Play Now"} aria-label="Play Now"
				on:click|stopPropagation={(e) => handleLaunch(e)}
			>
				<Icon name="play_arrow" size={20} class="play-icon" />
			</button>
			<button
				class="action-btn config"
				use:tooltip={"Configure"} aria-label="Configure"
				on:click|stopPropagation={handleConfigure}
			>
				<Icon name="settings" size={20} />
			</button>
		</div>
	</div>
</div>

<style lang="scss">
	.list-card {
		display: flex;
		align-items: center;
		background: var(--bg-surface);
		border: 2px solid rgba(255, 255, 255, 0.05);
		border-radius: var(--radius-lg);
		padding: 8px 16px;
		gap: 12px;
		cursor: pointer;
		transition: transform var(--transition-spring), background var(--transition-fast), border-color var(--transition-fast), box-shadow var(--transition-fast);
		width: 100%;
		max-width: 100%;
		min-width: 0;
		box-sizing: border-box;
		overflow: visible;

		&:hover {
			border-color: var(--accent-primary);
			box-shadow: 0 4px 20px rgba(0,0,0,0.3);

			.icon-section .game-icon {
				transform: scale(1.1);
			}

			.play :global(.play-icon) {
				transform: scale(1.15);
			}
		}

		// Selection mode: checkbox gets the hover emphasis, not launch zoom.
		&.selection-mode:hover {
			.icon-section .game-icon {
				transform: none;
			}

			:global(.selection-checkbox .checkbox) {
				border-color: var(--accent-primary);
				transform: scale(1.1);
			}
		}

		&.running {
			border-color: var(--success, #44ffaa);
			background: var(--bg-surface);
			box-shadow: 0 0 16px rgba(68, 255, 170, 0.15);
		}

		&.selected {
			border-color: var(--accent-primary);
			background: var(--bg-elevated);
		}
	}

	.icon-section {
		height: 108px;
		aspect-ratio: 1/1;
		border-radius: var(--radius-lg);
		overflow: hidden;
		position: relative;
		flex-shrink: 0;
		background: var(--bg-base);
		border: none;

		.game-icon {
			width: 100%;
			height: 100%;
			object-fit: cover;
			border-radius: var(--radius-lg);
			opacity: 0;
			transform: scale(0.96);
			transition: opacity var(--motion-image-fade) var(--ease-out), transform 320ms var(--ease-spring);

			&:global(.loaded) {
				opacity: 1;
				transform: none;
			}

			&.instant {
				transition: none;
			}
		}

		// Neutral placeholder while the icon cache is still resolving this game.
		.icon-skeleton {
			width: 100%;
			height: 100%;
			background: linear-gradient(
				90deg,
				rgba(255, 255, 255, 0.03) 25%,
				rgba(255, 255, 255, 0.07) 37%,
				rgba(255, 255, 255, 0.03) 63%
			);
			background-size: 400% 100%;
			animation: icon-skeleton-sweep 1.6s infinite linear;
		}

		.fallback-wrapper {
			width: 100%;
			height: 100%;
			display: flex;
			align-items: center;
			justify-content: center;
			color: var(--text-dim);
			opacity: 0.5;
			border-radius: var(--radius-lg);
			overflow: hidden;
		}
	}

	.content-section {
		flex: 1;
		display: flex;
		justify-content: space-between;
		align-items: center;
		min-width: 0;
		overflow: visible;
		gap: 12px;
	}

	.info {
		display: flex;
		flex-direction: column;
		gap: 4px;
		min-width: 0;
		flex: 1;
		overflow: hidden;

		.game-name {
			font-weight: 800;
			color: var(--text-main);
			font-size: 1.15rem;
			white-space: nowrap;
			overflow: hidden;
			text-overflow: ellipsis;
			letter-spacing: -0.3px;
			max-width: 100%;
		}

		.game-path {
			font-size: 0.8rem;
			color: var(--text-muted);
			white-space: nowrap;
			overflow: hidden;
			text-overflow: ellipsis;
			max-width: 100%;
			min-width: 0;
			word-break: break-all;
		}
	}

	.actions {
		display: flex;
		gap: 10px;
		flex-shrink: 0;
	}

	.action-btn {
		background: var(--bg-elevated);
		border: 2px solid rgba(255, 255, 255, 0.05);
		color: var(--text-main);
		padding: 10px;
		border-radius: var(--radius-pill);
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: center;
		transition: transform var(--transition-spring), background var(--transition-fast), border-color var(--transition-fast);

		&:hover {
			background: var(--bg-surface);
			border-color: var(--accent-secondary);
			transform: scale(1.15);
		}

		&:active {
			transform: scale(0.9);
		}

		&.play:hover {
			background: var(--accent-primary);
			border-color: var(--accent-primary);
			color: #ffffff;
			box-shadow: 0 4px 10px var(--accent-glow);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.icon-section .game-icon {
			transition: none;
			transform: none;
			opacity: 1;
		}

		.icon-section .icon-skeleton {
			animation: none;
			background: rgba(255, 255, 255, 0.04);
		}
	}

	@keyframes icon-skeleton-sweep {
		0% {
			background-position: 200% 0;
		}
		100% {
			background-position: -200% 0;
		}
	}
</style>
