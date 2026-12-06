<script lang="ts">
	import Modal from "@components/shared/Modal.svelte";
	import LsfgConfigForm from "@components/editlsfg/LsfgConfigForm.svelte";
	import {
		GetLsfgProfileForGame,
		GetInitialGamePath,
		SaveLsfgProfile,
		DisableLsfgProfile,
		CloseWindow,
		PickFileCustom,
	} from "@lib/api";
	import * as core from "@shared";
	import { onMount } from "svelte";
	import { loadLsfgResources, createLaunchOptions } from "@lib/formService";
	import { createLogger } from "@lib/logger";
	import { notifications } from "@stores/notificationStore";
	import { plainMessage } from "@lib/plainMessage";
	import Button from "@components/shared/Button.svelte";
	import LoadingState from "@components/shared/LoadingState.svelte";
	import Notice from "@components/shared/Notice.svelte";
	import PageHeader from "@components/shared/PageHeader.svelte";
	import SaveBar from "@components/shared/SaveBar.svelte";

	const log = createLogger("EditLsfg");

	export let gamePath = "";

	let options: core.LaunchOptions = createLaunchOptions();

	let loading = true;
	let error = "";
	let gpuList: string[] = [];
	let saving = false;
	let disabling = false;
	/** The LSFG settings as last loaded or saved, as JSON; the Save bar compares against them. */
	let savedLsfg = "";
	$: isDirty = savedLsfg !== "" && JSON.stringify(options.Extras.Lsfg) !== savedLsfg;

	async function load() {
		loading = true;
		error = "";
		try {
			const currentGamePath = gamePath || (await GetInitialGamePath());

			if (!currentGamePath) {
				error = "No game path provided";
				loading = false;
				return;
			}

			options.GamePath = currentGamePath;
			options.Name = currentGamePath.split(/[/\\]/).pop()?.replace(/\.exe$/i, "") || "Game";

			// Load profile data
			const data = await GetLsfgProfileForGame(options.Name, currentGamePath);
			if (data) {
				if (data.name) options.Name = data.name;
				options.Extras.Lsfg.Multiplier = String(data.multiplier || 2);
				options.Extras.Lsfg.PerfMode = data.performanceMode || false;
				options.Extras.Lsfg.Gpu = data.gpu || "";
				options.Extras.Lsfg.FlowScale = String(data.flowScale || 0.8);
				options.Extras.Lsfg.Pacing = data.pacing || "none";
				options.Extras.Lsfg.DllPath = data.dllPath || "";
				options.Extras.Lsfg.AllowFp16 = data.allowFp16 || false;
			}

			// Auto-detect DLL and load GPUs
			const { gpus, dll } = await loadLsfgResources();
			if (dll && !options.Extras.Lsfg.DllPath) {
				options.Extras.Lsfg.DllPath = dll;
				log.debug("Auto-detected DLL", dll);
			}
			if (gpus && gpus.length > 0) {
				gpuList = gpus;
			}

			loading = false;
			markSaved();
		} catch (err) {
			log.error("Failed to load LSFG profile", err);
			error = plainMessage(err, "Could not load the LSFG profile.");
			loading = false;
		}
	}

	onMount(load);

	function markSaved() {
		savedLsfg = JSON.stringify(options.Extras.Lsfg);
	}

	function discardChanges() {
		options = { ...options, Extras: { ...options.Extras, Lsfg: JSON.parse(savedLsfg) } };
	}

	async function handleSave(): Promise<boolean> {
		saving = true;

		try {
			await SaveLsfgProfile(
				options.Name,
				options.GamePath,
				parseInt(options.Extras.Lsfg.Multiplier) || 2,
				options.Extras.Lsfg.PerfMode,
				options.Extras.Lsfg.DllPath,
				options.Extras.Lsfg.Gpu,
				options.Extras.Lsfg.FlowScale,
				options.Extras.Lsfg.Pacing,
				options.Extras.Lsfg.AllowFp16,
			);
			markSaved();
			notifications.success("Configuration saved successfully!");
			return true;
		} catch (err) {
			notifications.error(`Failed to save configuration: ${plainMessage(err)}`);
			return false;
		} finally {
			saving = false;
		}
	}

	async function handleDisable() {
		disabling = true;
		try {
			await DisableLsfgProfile(options.Name, options.GamePath);
			notifications.success("LSFG profile disabled in global config.");
		} catch (err) {
			notifications.error(`Failed to disable profile: ${plainMessage(err)}`);
		} finally {
			disabling = false;
		}
	}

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

	function handleClose() {
		CloseWindow();
	}
</script>

{#if loading}
	<Modal
		show={true}
		title="LSFG-VK Configuration"
		onClose={handleClose}
		fullscreen={true}
		showDone={false}
	>
		<LoadingState label="Loading LSFG configuration..." />
	</Modal>
{:else if error}
	<Modal
		show={true}
		title="LSFG-VK Configuration"
		onClose={handleClose}
		fullscreen={true}
		showDone={false}
	>
		<div class="error-container">
			<Notice tone="error" icon="error">
				<p>{error}</p>
			</Notice>
			<Button variant="secondary" icon="refresh" onclick={load}>Try again</Button>
		</div>
		<div slot="footer">
			<Button variant="secondary" onclick={handleClose}>Close</Button>
		</div>
	</Modal>
{:else}
	<Modal
		show={true}
		title="LSFG-VK Configuration"
		onClose={handleClose}
		fullscreen={true}
		showDone={false}
	>
		<div class="modal-content">
			<PageHeader title={options.Name} subtitle={options.GamePath} icon="tune" globalTools={false} />

			<LsfgConfigForm
				bind:options
				{gpuList}
				onDllBrowse={handleBrowseDll}
			/>

			<SaveBar
				dirty={isDirty}
				{saving}
				onSave={handleSave}
				onDiscard={discardChanges}
			/>
		</div>

		<div slot="footer" class="actions">
			<Button variant="secondary" onclick={handleClose}>Close</Button>
			<Button
				variant="danger"
				onclick={handleDisable}
				disabled={disabling || saving}
			>
				{disabling ? "Disabling..." : "Disable Profile"}
			</Button>
		</div>
	</Modal>
{/if}

<style lang="scss">
	.error-container {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 16px;
		min-height: 400px;
		max-width: 480px;
		margin: 0 auto;

		p {
			margin: 0;
		}
	}

	.modal-content {
		margin: 0 auto;
	}

	.actions {
		display: flex;
		gap: 12px;
	}
</style>
