<script lang="ts">
	import { loadExeIcon } from "@lib/iconService";
	import SlideButton from "@components/shared/SlideButton.svelte";
	import BrowseInput from "@components/shared/BrowseInput.svelte";
	import Icon from "@components/shared/Icon.svelte";
	import { createLogger } from "@lib/logger";

	const log = createLogger("ExecutableSelector");

	export let launcherPath = "";
	export let gamePath = "";
	export let useGamePath = false;
	export let launcherIcon = "";
	export let gameIcon = "";
	export let onBrowseLauncher: () => Promise<void>;
	export let onBrowseGame: () => Promise<void>;

	let gameIconFailed = false;
	let prevLauncherPath = "";
	let prevGamePath = "";

	// Internal state for inputs - keep in sync with props
	let internalLauncherPath = launcherPath;
	let internalGamePath = gamePath;

	// When props change, update internal state
	$: if (launcherPath !== internalLauncherPath) {
		log.debug("launcherPath prop changed", launcherPath);
		internalLauncherPath = launcherPath;
	}

	$: if (gamePath !== internalGamePath) {
		log.debug("gamePath prop changed", gamePath);
		internalGamePath = gamePath;
	}

	// Load launcher icon when launcher path changes; the game panel shows it
	$: if (internalLauncherPath && internalLauncherPath !== prevLauncherPath) {
		prevLauncherPath = internalLauncherPath;
		(async () => {
			launcherIcon = (await loadExeIcon(internalLauncherPath)) ?? "";
		})();
	}

	// Reload game icon when game path changes
	$: if (internalGamePath && internalGamePath !== prevGamePath) {
		prevGamePath = internalGamePath;
		gameIconFailed = false;
		if (useGamePath) {
			(async () => {
				const icon = await loadExeIcon(internalGamePath);
				if (icon) {
					gameIcon = icon;
					gameIconFailed = false;
				} else {
					gameIconFailed = true;
				}
			})();
		}
	}

	async function handleBrowseLauncherClick() {
		await onBrowseLauncher();
		// Give parent time to update binding, then force update
		await new Promise((r) => setTimeout(r, 0));
	}

	async function handleBrowseGameClick() {
		await onBrowseGame();
		// Give parent time to update binding, then force update
		await new Promise((r) => setTimeout(r, 0));
	}
</script>

<div class="exe-selector">
	<div class="field">
		<label for="launcherExe">Launcher executable</label>
		<BrowseInput
			id="launcherExe"
			bind:value={internalLauncherPath}
			placeholder="Path to launcher.exe"
			type="file"
			focusBorderColor="var(--accent-primary)"
			browseHandler={handleBrowseLauncherClick}
		/>
		<p class="help">The program that starts the game. Required to launch.</p>
	</div>

	<SlideButton
		flat
		bind:checked={useGamePath}
		label="Separate game exe"
		subtitle="Use a different exe for the LSFG-VK profile"
	/>

	{#if useGamePath}
		<div class="field">
			<label for="gameExe">Game executable</label>
			<div class="game-exe-row">
				<div class="game-icon">
					{#if gameIcon && !gameIconFailed}
						<img src={gameIcon} alt="" class="exe-icon" />
					{:else}
						<Icon name="laptop_windows" size={28} />
					{/if}
				</div>
				<div class="game-exe-input">
					<BrowseInput
						id="gameExe"
						bind:value={internalGamePath}
						placeholder="Select game .exe file"
						type="file"
						focusBorderColor="var(--accent-secondary)"
						browseHandler={handleBrowseGameClick}
					/>
				</div>
			</div>
			<p class="help">Used for LSFG-VK profile matching and configuration.</p>
		</div>
	{/if}
</div>

<style lang="scss">
	.exe-selector {
		display: flex;
		flex-direction: column;
		gap: 20px;
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	label {
		font-size: 0.95rem;
		font-weight: 700;
		color: var(--text-main);
	}

	.game-exe-row {
		display: flex;
		gap: 12px;
		align-items: center;
	}

	.game-exe-input {
		flex: 1 1 0;
		min-width: 0;
	}

	.game-icon {
		flex-shrink: 0;
		width: 48px;
		height: 48px;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: var(--radius-md);
		background: var(--bg-base);
		border: 2px solid var(--glass-border);
		overflow: hidden;
		color: var(--text-muted);
	}

	.exe-icon {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.help {
		margin: 0;
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--text-muted);
	}
</style>
