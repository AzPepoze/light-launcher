<script lang="ts">
	import type { RunPageState } from "@components/run/RunPageState.svelte";
	import Icon from "@components/shared/Icon.svelte";
	import ExecutableSelector from "./ExecutableSelector.svelte";
	import RunActions from "./RunActions.svelte";

	let { run }: { run: RunPageState } = $props();

	let failedIcon = $state("");
	const iconSrc = $derived(run.launcherIcon && run.launcherIcon !== failedIcon ? run.launcherIcon : "");
</script>

<aside class="game-panel">
	<div class="identity">
		<div class="panel-icon">
			{#if iconSrc}
				<img src={iconSrc} alt="" onerror={() => (failedIcon = iconSrc)} />
			{:else}
				<Icon name="laptop_windows" size={40} />
			{/if}
		</div>

		<div class="field">
			<label for="profileName">Profile name</label>
			<input
				id="profileName"
				type="text"
				class="profile-input"
				bind:value={run.options.Name}
				placeholder="Name this profile"
			/>
		</div>
	</div>

	<ExecutableSelector
		launcherPath={run.options.LauncherPath}
		gamePath={run.options.GamePath}
		bind:useGamePath={run.useGamePath}
		bind:launcherIcon={run.launcherIcon}
		bind:gameIcon={run.gameIcon}
		onBrowseLauncher={() => run.handleBrowseLauncher()}
		onBrowseGame={() => run.handleBrowseGame()}
	/>

	<div class="desktop-actions">
		<RunActions {run} />
	</div>
</aside>

<style lang="scss">
	.game-panel {
		position: sticky;
		top: 0;
		align-self: start;
		display: flex;
		flex-direction: column;
		gap: 24px;
	}

	.identity {
		display: flex;
		align-items: center;
		gap: 16px;
	}

	.panel-icon {
		flex-shrink: 0;
		width: 88px;
		height: 88px;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: var(--radius-lg);
		background: var(--bg-surface);
		border: 1px solid var(--glass-border);
		overflow: hidden;
		color: var(--text-muted);

		img {
			width: 100%;
			height: 100%;
			object-fit: cover;
		}
	}

	.field {
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: 8px;
		min-width: 0;
	}

	label {
		font-size: 0.95rem;
		font-weight: 700;
		color: var(--text-main);
	}

	.profile-input {
		width: 100%;
		box-sizing: border-box;
		padding: 12px 16px;
		background: var(--bg-input);
		border: 2px solid var(--glass-border);
		border-radius: var(--radius-md);
		color: var(--text-main);
		font-size: 1rem;
		font-weight: 700;
		outline: none;
		transition: border-color var(--transition-fast);

		&:focus-visible {
			border-color: var(--accent-primary);
		}
	}

	.desktop-actions {
		padding-top: 20px;
		border-top: 1px solid var(--glass-border);
	}

	/* On narrow screens the action row sits below the page, not in the panel. */
	@media (max-width: 899px) {
		.game-panel {
			position: static;
		}

		.desktop-actions {
			display: none;
		}
	}

	@media (max-width: 480px) {
		.identity {
			align-items: flex-start;
			flex-direction: column;
		}

		.panel-icon {
			width: 72px;
			height: 72px;
		}
	}
</style>
