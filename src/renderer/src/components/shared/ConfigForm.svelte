<script lang="ts">
	import SlideButton from "@components/shared/SlideButton.svelte";
	import Modal from "@components/shared/Modal.svelte";
	import RangeSlider from "@components/shared/RangeSlider.svelte";
	import LsfgConfigForm from "@components/editlsfg/LsfgConfigForm.svelte";
	import GamescopeConfigForm from "@components/editgamescope/GamescopeConfigForm.svelte";
	import {
		PickFileCustom,
		GetTotalRam,
	} from "@lib/api";
	import * as core from "@shared";
	import { onMount } from "svelte";
	import { loadLsfgResources, parseMemoryValue } from "@lib/formService";
	import { createLogger } from "@lib/logger";
	import { currentFeatures, isLinux, platform } from "@stores/platformStore";

	const log = createLogger("ConfigForm");

	export let options: core.LaunchOptions;
	export let showLogsWindow = false;
	/** Which group of fields to show. "all" keeps the whole form. */
	export let section: "compatibility" | "performance" | "advanced" | "all" = "all";
	const loadsDevices = section === "performance" || section === "all";
	/** A split section is a list of rows, not a grid of cards. */
	const listLayout = section !== "all";
	let showLsfgModal = false;
	let showGamescopeModal = false;
	let showMemoryModal = false;

	let memorySliderValue = 4;
	let systemRamTotal = 16;
	let gpuList: string[] = ["Auto (Detect)"];

	$: if (options.Extras.Memory.Value) {
		const val = parseMemoryValue(options.Extras.Memory.Value);
		if (val !== memorySliderValue) {
			memorySliderValue = val;
		}
	}

	onMount(async () => {
		if (!loadsDevices) return;
		try {
			const ram = await GetTotalRam();
			if (ram > 0) systemRamTotal = ram;
			if (!currentFeatures().lsfg) return;

			const { gpus, dll } = await loadLsfgResources();

			if (gpus.length > 0) {
				gpuList = ["Auto (Detect)", ...gpus];
			}
			if (dll && !options.Extras.Lsfg.DllPath) {
				options.Extras.Lsfg.DllPath = dll;
				log.debug("Auto-detected DLL", dll);
			}
		} catch (e) {
			log.error("Failed to initialize config form", e);
		}
	});

	async function handleBrowseDll() {
		try {
			const path = await PickFileCustom("Select Lossless.dll", [
				{ displayName: "Lossless.dll", pattern: "Lossless.dll" },
			]);
			if (path) options.Extras.Lsfg.DllPath = path;
		} catch (err) {
			log.error("Failed to browse for DLL", err);
		}
	}
</script>

<div class="config-form">
	{#if section === "advanced" || section === "all"}
		<div class="form-group">
			<label for="customArgs">Custom arguments</label>
			<input
				id="customArgs"
				type="text"
				class="input"
				bind:value={options.CustomArgs}
				placeholder="e.g. -windowed -novid"
			/>
		</div>

		<div class="form-group">
			<label for="envVars">Environment variables</label>
			<input
				id="envVars"
				type="text"
				class="input"
				bind:value={options.EnvVars}
				placeholder="e.g. USE_FAKE_EPIC_EXE=true"
			/>
		</div>
	{/if}

	{#if section === "compatibility" || section === "all"}
		{#if $platform.features.proton}
			<div class="toggles-grid" class:list={listLayout}>
				<SlideButton
					flat={listLayout}
					bind:checked={options.Extras.UseNativeDotNet}
					label="Windows .NET"
					subtitle="Use real .NET for .NET mods. WPF games need the Install button in Prefix > Quick setup."
				/>
				<SlideButton
					flat={listLayout}
					bind:checked={options.Extras.DisableXalia}
					label="Hide Xalia"
					subtitle="Stop Proton's accessibility popup"
				/>
				<SlideButton
					flat={listLayout}
					bind:checked={options.Extras.ForceX11}
					onChange={(value) => {
						if (value) options.Extras.UseWineWayland = false;
					}}
					label="Force X11"
					subtitle="Fixes invisible cursor on Wayland"
				/>
				<SlideButton
					flat={listLayout}
					bind:checked={options.Extras.UseWineWayland}
					onChange={(value) => {
						if (value) options.Extras.ForceX11 = false;
					}}
					label="Wine Wayland"
					subtitle="Fixes mouse lock on Wayland. Needs a Proton with Wayland support; see Versions."
				/>
			</div>
		{/if}
	{/if}

	{#if section === "performance" || section === "all"}
		<div class="toggles-grid" class:list={listLayout}>
			{#if $platform.features.mangoHud}
				<SlideButton
					flat={listLayout}
					bind:checked={options.Extras.EnableMangoHud}
					label="MangoHud"
					subtitle="Performance overlay"
				/>
			{/if}
			{#if $platform.features.gameMode}
				<SlideButton
					flat={listLayout}
					bind:checked={options.Extras.EnableGamemode}
					label="GameMode"
					subtitle="Optimize priorities"
				/>
			{/if}
			{#if $platform.features.lsfg}
				<SlideButton
					flat={listLayout}
					bind:checked={options.Extras.Lsfg.Enabled}
					label="LSFG-VK"
					subtitle="Lossless Scaling Frame Generation"
					hasConfig={true}
					onConfig={() => (showLsfgModal = true)}
				/>
			{/if}
			{#if $platform.features.gamescope}
				<SlideButton
					flat={listLayout}
					bind:checked={options.Extras.Gamescope.Enabled}
					label="Gamescope"
					subtitle="Micro-compositor"
					hasConfig={true}
					onConfig={() => (showGamescopeModal = true)}
				/>
			{/if}
			{#if $isLinux}
				<SlideButton
					flat={listLayout}
					bind:checked={options.Extras.Memory.Enabled}
					label="Memory Protect"
					subtitle="Prevent Swap (Min RAM)"
					hasConfig={true}
					onConfig={() => (showMemoryModal = true)}
				/>
			{/if}
		</div>
	{/if}

	{#if section === "advanced" || section === "all"}
		{#if $platform.features.liveTerminalLogs}
			<div class="toggles-grid" class:list={listLayout}>
				<SlideButton
					flat={listLayout}
					bind:checked={showLogsWindow}
					label="Show Logs"
					subtitle="Open logs in terminal"
				/>
			</div>
		{/if}
	{/if}

	<!-- LSFG Settings Modal -->
	<Modal
		show={showLsfgModal}
		title="LSFG-VK Configuration"
		fullscreen={true}
		onClose={() => (showLsfgModal = false)}
	>
		<LsfgConfigForm {options} {gpuList} onDllBrowse={handleBrowseDll} />
	</Modal>

	<!-- Gamescope Settings Modal -->
	<Modal
		show={showGamescopeModal}
		title="Gamescope Configuration"
		fullscreen={true}
		onClose={() => (showGamescopeModal = false)}
	>
		<GamescopeConfigForm {options} />
	</Modal>

	<!-- Memory Settings Modal -->
	<Modal
		show={showMemoryModal}
		title="Memory Protection"
		onClose={() => (showMemoryModal = false)}
	>
		<div class="modal-form">
			<div class="form-group">
				<label for="memorySlider">Minimum RAM Allocation</label>
				<RangeSlider
					value={memorySliderValue}
					max={systemRamTotal}
					snapValues={[2, 4, 6, 8, 12, 16, 24, 32, 48, 64]}
					onChange={(changedValue) => {
						memorySliderValue = changedValue;
						options.Extras.Memory.Value = changedValue + "G";
					}}
				/>
			</div>
			<p class="note">
				Guarantees {options.Extras.Memory.Value} of physical RAM for the game
				process, preventing swapping.
				<br />Values in Red Zone (>75%) might cause system
				instability.
			</p>
		</div>
	</Modal>
</div>

<style lang="scss">
	.toggles-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(260px, 100%), 1fr));
		gap: 20px;
		margin-top: 12px;
	}
	.toggles-grid.list {
		grid-template-columns: 1fr;
		gap: 0;
		margin-top: 0;
	}
	.modal-form {
		display: flex;
		flex-direction: column;
		gap: 20px;
	}
	.form-group {
		label {
			display: block;
			font-size: 0.95rem;
			font-weight: 700;
			color: var(--text-main);
			margin-bottom: 8px;
		}

		.input {
			width: 100%;
			box-sizing: border-box;
			display: block;
			background: var(--bg-input);
			border: 2px solid var(--glass-border);
			padding: 12px 16px;
			border-radius: var(--radius-md);
			color: var(--text-main);
			font-weight: 600;
			outline: none;
			transition: border-color var(--transition-fast), transform var(--transition-fast);

			&:focus {
				border-color: var(--accent-primary);
				transform: scale(1.005);
			}
		}
	}
	.note {
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--text-muted);
		line-height: 1.5;
		margin-top: 8px;
	}
</style>
