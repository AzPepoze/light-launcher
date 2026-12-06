<script lang="ts">
	import PageHeader from "@components/shared/PageHeader.svelte";
	import Section from "@components/shared/Section.svelte";
	import Button from "@components/shared/Button.svelte";
	import EmptyState from "@components/shared/EmptyState.svelte";
	import LoadingState from "@components/shared/LoadingState.svelte";
	import Notice from "@components/shared/Notice.svelte";
	import Tabs from "@components/shared/Tabs.svelte";
	import {
		DetectLosslessDll,
		GetSystemToolsStatus,
		GetUtilsStatus,
		InstallLsfg,
		UninstallLsfg,
		onEvent,
	} from "@lib/api";
	import * as core from "@shared";
	import { notifications } from "@stores/notificationStore";
	import { plainMessage } from "@lib/plainMessage";
	import { onDestroy, onMount } from "svelte";
	import { routeTitle } from "../app/routes";
	import { createLogger } from "@lib/logger";

	import lsfgPng from "@icons/lsfg.png";
	import SystemDependencies from "@components/utils/SystemDependencies.svelte";
	import UtilityCard from "@components/utils/UtilityCard.svelte";
	import { currentFeatures, platform } from "@stores/platformStore";

	const log = createLogger("Utils");
	const LOAD_ERROR = "Utilities status could not be read.";
	const DEPS_TAB = { id: "deps", label: "Dependencies" };
	const EXTRAS_TAB = { id: "extras", label: "Extras" };

	let status = $state<core.UtilsStatus>({ isLsfgInstalled: false, lsfgVersion: "" });
	let systemStatus = $state<core.SystemToolsStatus & { hasLosslessDll: boolean }>({
		hasGamescope: false,
		hasMangoHud: false,
		hasGameMode: false,
		hasVulkanInfo: false,
		hasLosslessDll: false,
	});
	let loaded = $state(false);
	let loadError = $state("");
	let tab = $state("deps");

	function selectTab(id: string) {
		tab = id;
	}
	let isInstalling = $state(false);
	let isUninstalling = $state(false);
	let progressMessage = $state("");
	let progressPercent = $state(0);
	let unsubProgress: (() => void) | null = null;

	const subtitle = $derived(
		!$platform.features.lsfg
			? "Optional system tools"
			: !loaded
				? "Checking..."
				: status.isLsfgInstalled
					? "LSFG-VK installed"
					: "LSFG-VK not installed",
	);

	const hasDeps = $derived($platform.features.gamescope);
	const hasExtras = $derived($platform.features.lsfg);
	const tabs = $derived([...(hasDeps ? [DEPS_TAB] : []), ...(hasExtras ? [EXTRAS_TAB] : [])]);
	const activeTab = $derived(hasDeps && (tab === "deps" || !hasExtras) ? "deps" : "extras");

	const utilities = $derived([
		{
			id: "lsfg",
			name: "LSFG-VK",
			isInstalled: status.isLsfgInstalled,
			isInstalling,
			isUninstalling,
			progressMessage,
			progressPercent,
			description: [
				"Lossless Scaling is a Windows-exclusive program featuring various algorithms for scaling and interpolating programs.",
				"<strong>lsfg-vk</strong> is a Vulkan layer that hooks into Vulkan applications and generates additional frames using Lossless Scaling's frame generation algorithm."
			],
			note: "Note: Requires Lossless Scaling downloaded on Steam.",
			icon: lsfgPng,
			onInstall: handleInstall,
			onUninstall: handleUninstall,
		}
	]);

	onMount(() => {
		void loadStatus();
		unsubProgress = onEvent("lsfg-install-progress", (data: any) => {
			progressMessage = data.message;
			progressPercent = data.percent;
		});
	});

	onDestroy(() => {
		if (unsubProgress) unsubProgress();
	});

	async function loadStatus() {
		if (!currentFeatures().lsfg) {
			loaded = true;
			return;
		}
		loadError = "";
		try {
			const [utilStatus, sysTools, dllPath] = await Promise.all([
				GetUtilsStatus(),
				GetSystemToolsStatus(),
				DetectLosslessDll(),
			]);
			status = utilStatus;
			systemStatus = { ...sysTools, hasLosslessDll: !!dllPath };
		} catch (err) {
			loadError = LOAD_ERROR;
			log.error("Failed to read utilities status", err);
		} finally {
			loaded = true;
		}
	}

	async function handleInstall() {
		isInstalling = true;
		progressMessage = "Starting installation...";
		progressPercent = 0;
		try {
			await InstallLsfg();
			await loadStatus();
			notifications.add("LSFG-VK installed successfully!", "success");
		} catch (err) {
			notifications.add(`Installation failed: ${plainMessage(err)}`, "error");
		} finally {
			isInstalling = false;
			progressMessage = "";
			progressPercent = 0;
		}
	}

	async function handleUninstall() {
		isUninstalling = true;
		try {
			await UninstallLsfg();
			await loadStatus();
			notifications.add("LSFG-VK removed successfully.", "info");
		} catch (err) {
			notifications.add(`Removal failed: ${plainMessage(err)}`, "error");
		} finally {
			isUninstalling = false;
		}
	}
</script>

<div class="utils">
	<PageHeader title={routeTitle("utils")} {subtitle} icon="handyman">
		{#snippet toolbar()}
			{#if tabs.length > 1}
				<Tabs {tabs} value={activeTab} onChange={selectTab} aria-label="Utilities section" />
			{/if}
		{/snippet}
	</PageHeader>

	{#if loadError}
		<Notice tone="error">
			<p>{loadError}</p>
			<Button size="sm" icon="refresh" onclick={() => void loadStatus()}>Retry</Button>
		</Notice>
	{/if}

	{#if !$platform.features.gamescope && !$platform.features.lsfg}
		<EmptyState icon="handyman" title="No utilities for this system" hint="None of the extras below apply to this platform." />
	{:else if !loaded}
		<LoadingState label="Checking utilities..." />
	{:else}
		{#if activeTab === "deps"}
			<Section title="System dependencies" help="Optional tools the launcher uses. Install them with your package manager.">
				<SystemDependencies {systemStatus} />
			</Section>
		{:else}
			<Section title="Extras" help="Optional add-ons. Install or remove them here.">
				<div class="utility-list">
					{#each utilities as util (util.id)}
						<UtilityCard {...util} />
					{/each}
				</div>
			</Section>
		{/if}
	{/if}
</div>

<style lang="scss">
	.utils {
		display: flex;
		flex-direction: column;
		gap: 22px;
		min-width: 0;
	}

	.utility-list {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 360px), 1fr));
		gap: 24px;
	}
</style>
