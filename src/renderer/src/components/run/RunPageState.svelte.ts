import { DetectLosslessDll, PickFile, PickFolder, SaveGameConfig } from "@lib/api";
import * as core from "@shared";
import { notifications } from "@stores/notificationStore";
import { plainMessage } from "@lib/plainMessage";
import { runState } from "@stores/runState";
import { currentFeatures } from "@stores/platformStore";
import { createLaunchOptions } from "@lib/formService";
import * as service from "@lib/runService";
import { loadConfigForGame, loadConfigForPrefix } from "@lib/runConfig";
import { createLogger } from "@lib/logger";
import { tick } from "svelte";
import { ProtonState } from "./ProtonState.svelte";

const log = createLogger("RunPage");

export class RunPageState {
	mounted = $state(false);

	// Game Selection
	mainExePath = $state("");
	gameIcon = $state("");
	launcherIcon = $state("");
	prefixPath = $state("");
	baseDir = $state("");
	selectedPrefixName = $state("Default");

	// Prefix & Utilities
	availablePrefixes = $state<string[]>([]);

	// Sub-states
	proton = new ProtonState();

	// Game exe toggle state
	useGamePath = $state(false);

	// UI State
	showLogsWindow = $state(false);
	showValidationModal = $state(false);
	missingToolsList = $state<string[]>([]);
	systemStatus = $state<core.SystemToolsStatus>({
		hasGamescope: false,
		hasMangoHud: false,
		hasGameMode: false,
		hasVulkanInfo: false
	});

	options = $state<core.LaunchOptions>(createLaunchOptions());
	gpuList = $state<string[]>([]);
	isSaving = $state(false);
	/** The config as last loaded or saved, as JSON; the Save bar compares against it. */
	savedSnapshot = $state("");

	get isDirty(): boolean {
		return this.mounted && this.snapshot() !== this.savedSnapshot;
	}

	/** The proton is only part of the config when the profile uses a custom Proton; otherwise it follows the prefix. */
	snapshot(): string {
		return JSON.stringify({
			options: this.options,
			prefixPath: this.prefixPath,
			proton: this.options.UseCustomProton ? this.proton.selectedProton : ""
		});
	}

	markSaved() {
		this.savedSnapshot = this.snapshot();
	}

	discard() {
		const saved = JSON.parse(this.savedSnapshot) as {
			options: core.LaunchOptions;
			prefixPath: string;
			proton: string;
		};
		this.options = saved.options;
		this.prefixPath = saved.prefixPath;
		this.proton.selectedProton = saved.proton || this.proton.selectedProton;
	}

	constructor() {
		// Sync useGamePath and options.UseGamePath
		$effect(() => {
			if (this.options) this.useGamePath = this.options.UseGamePath;
		});
		$effect(() => {
			if (this.options) this.options.UseGamePath = this.useGamePath;
		});

		// Sync options.PrefixPath and options.ProtonPath, and runState
		$effect(() => {
			if (this.mounted) {
				this.options.PrefixPath = this.prefixPath;
				this.options.ProtonPath = this.proton.selectedProton;
				runState.set({
					mainExePath: this.mainExePath,
					gameIcon: this.gameIcon,
					launcherIcon: this.launcherIcon,
					prefixPath: this.prefixPath,
					selectedPrefixName: this.selectedPrefixName,
					selectedProton: this.proton.selectedProton,
					options: this.options
				});
			}
		});

		// Update prefix default proton
		$effect(() => {
			if (this.mounted && this.selectedPrefixName && this.proton.protonVersions.length > 0) {
				this.proton.updatePrefixDefaultProton(this.selectedPrefixName);
			}
		});

		// Fallback to prefix default proton
		$effect(() => {
			if (this.mounted && !this.options.UseCustomProton && this.proton.prefixDefaultProton) {
				this.proton.selectedProton = this.proton.prefixDefaultProton;
			}
		});
	}

	async initialize() {
		try {
			const data = await service.initializeRunPage(
				this.options,
				this.handleConfigUpdate.bind(this)
			);

			this.baseDir = data.baseDir;
			this.gpuList = data.gpuList;
			this.proton.protonVersions = data.protonVersions;
			this.proton.protonOptions = data.protonOptions;
			this.availablePrefixes = data.availablePrefixes;
			this.systemStatus = data.systemStatus;
			this.launcherIcon = data.launcherIcon;
			this.gameIcon = data.gameIcon;
			this.mainExePath = data.mainExePath;

			if (this.proton.protonOptions.length > 0 && !this.proton.selectedProton) {
				this.proton.selectedProton = this.proton.protonOptions[0];
			}

			if (!this.prefixPath && currentFeatures().prefix) {
				this.prefixPath = this.baseDir + "/Default";
				this.selectedPrefixName = "Default";
				await this.doLoadConfigForPrefix("Default");
			}
			await this.applyDetectedDll();
		} catch (err) {
			log.error("Failed to initialize", err);
		} finally {
			this.proton.isLoadingProton = false;
			this.mounted = true;
			await tick();
			this.markSaved();
		}
	}

	/** Fills in the detected Lossless.dll before the baseline, so the default does not count as a change. */
	async applyDetectedDll() {
		if (!currentFeatures().lsfg || this.options.Extras.Lsfg.DllPath) return;
		const dll = await DetectLosslessDll();
		if (dll) this.options.Extras.Lsfg.DllPath = dll;
	}

	handleConfigUpdate(newOpts: core.LaunchOptions, pPath: string, pName: string, proton: string) {
		this.options = { ...newOpts };
		if (pPath) this.prefixPath = pPath;
		if (pName) this.selectedPrefixName = pName;
		if (proton) {
			this.proton.selectedProton = proton;
			if (proton && !this.proton.protonOptions.includes(proton)) {
				this.proton.protonOptions = [...this.proton.protonOptions, proton];
			}
		}
		void tick().then(() => this.markSaved());
	}

	async handleSave(): Promise<boolean> {
		this.isSaving = true;
		try {
			await SaveGameConfig(this.options);
			this.markSaved();
			notifications.add("Configuration saved!", "success");
			return true;
		} catch (err) {
			notifications.add(`Failed to save: ${plainMessage(err)}`, "error");
			return false;
		} finally {
			this.isSaving = false;
		}
	}

	async doLoadConfigForGame(path: string) {
		await loadConfigForGame(
			path,
			this.options,
			this.prefixPath,
			this.baseDir,
			this.selectedPrefixName,
			this.proton.protonVersions,
			this.handleConfigUpdate.bind(this)
		);
	}

	async doLoadConfigForPrefix(name: string) {
		await loadConfigForPrefix(
			name,
			this.options,
			this.prefixPath,
			this.baseDir,
			this.proton.protonVersions,
			this.handleConfigUpdate.bind(this)
		);
	}

	async handlePrefixChange(name: string) {
		if (name !== "Custom...") {
			this.prefixPath = this.baseDir + "/" + name;
			this.selectedPrefixName = name;
			await this.doLoadConfigForPrefix(name);
		}
	}

	async handleBrowseGame() {
		try {
			const path = await PickFile();
			if (path) {
				this.mainExePath = path;
				this.options = { ...this.options, GamePath: path };
			}
		} catch (err) {
			log.error("[GAME] Error loading game", err);
		}
	}

	async handleBrowseLauncher() {
		try {
			const path = await PickFile();
			if (path) {
				this.options = { ...this.options, LauncherPath: path };
				if (!this.options.Name || this.options.Name === "Launcher") {
					this.options.Name =
						path
							.split(/[/\\]/)
							.pop()
							?.replace(/\.exe$/i, "") || "Launcher";
				}
				if (!this.mainExePath) {
					this.options = { ...this.options, GamePath: path };
				}
				await this.doLoadConfigForGame(path);
			}
		} catch (err) {
			log.error("[LAUNCHER] Error selecting launcher", err);
		}
	}

	async handleBrowsePrefix() {
		try {
			const path = await PickFolder();
			if (path) {
				this.prefixPath = path;
				this.selectedPrefixName = path.split("/").filter(Boolean).pop() || "Custom";
			}
		} catch (err) {
			log.error("Failed to browse for prefix", err);
		}
	}

	closeLauncherOnConfirm = true;

	async handleLaunch(closeLauncher = true) {
		const shouldShowModal = await service.validateAndLaunch(
			this.options,
			this.systemStatus,
			this.proton.selectedProton,
			this.proton.protonVersions,
			this.showLogsWindow,
			closeLauncher
		);

		if (shouldShowModal === true) {
			this.closeLauncherOnConfirm = closeLauncher;
			this.missingToolsList = [];
			if (this.options.Extras.Gamescope.Enabled && !this.systemStatus.hasGamescope)
				this.missingToolsList.push("Gamescope");
			if (this.options.Extras.EnableMangoHud && !this.systemStatus.hasMangoHud)
				this.missingToolsList.push("MangoHud");
			if (this.options.Extras.EnableGamemode && !this.systemStatus.hasGameMode)
				this.missingToolsList.push("GameMode");
			if (this.options.Extras.Lsfg.Enabled && !this.systemStatus.hasVulkanInfo)
				this.missingToolsList.push("Vulkan-Tools");
			this.showValidationModal = true;
		}
	}

	async proceedToLaunch() {
		this.showValidationModal = false;
		await service.executeLaunch(
			this.options,
			this.proton.selectedProton,
			this.proton.protonVersions,
			this.showLogsWindow,
			this.closeLauncherOnConfirm
		);
	}
}
