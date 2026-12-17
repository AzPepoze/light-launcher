<script lang="ts">
	import PageHeader from "@components/shared/PageHeader.svelte";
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

	import lsfgPng from "@icons/lsfg.png";
	import SystemDependencies from "@components/utils/SystemDependencies.svelte";
	import UtilityCard from "@components/utils/UtilityCard.svelte";
	import { currentFeatures, platform } from "@stores/platformStore";
	import EmptyState from "@components/shared/EmptyState.svelte";
	import ListToolbar from "@components/shared/listview/ListToolbar.svelte";
	import ListPage from "@components/shared/listview/ListPage.svelte";
	import { STATIC_CHOICES, withValue, withoutValues } from "@components/shared/listview/listHelpers";
	import type { ListFilterValue } from "@components/shared/listview/listTypes";
	import { applyListView } from "@components/shared/listview/listQuery";
	import { createListView, type ListViewFilters } from "@components/shared/listview/listViewState.svelte";
	import { UTILITIES_LIST_TEXT } from "@lib/constants";
	import { UTILITIES_LIST_DEFAULTS, UTILITY_SORT_OPTIONS, utilitiesListSpec } from "./utilsListSpec";

	let status = $state<core.UtilsStatus>({ isLsfgInstalled: false, lsfgVersion: "" });
	let systemStatus = $state<core.SystemToolsStatus & { hasLosslessDll: boolean }>({
		hasGamescope: false,
		hasMangoHud: false,
		hasGameMode: false,
		hasVulkanInfo: false,
		hasLosslessDll: false,
	});
	let isInstalling = $state(false);
	let isUninstalling = $state(false);
	let progressMessage = $state("");
	let progressPercent = $state(0);
	let unsubProgress: (() => void) | null = null;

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

	const listView = createListView("utilities", UTILITIES_LIST_DEFAULTS);
	const visibleUtilities = $derived(
		applyListView<(typeof utilities)[number]>(utilities, utilitiesListSpec, listView)
	);

	function setValue(key: string, value: ListFilterValue) {
		listView.update(withValue(listView, key, value));
	}

	function clearValues() {
		listView.update(withoutValues(listView));
	}

	/** Writes the given parts of the list view and keeps the rest. */
	function patchView(next: Partial<ListViewFilters>) {
		listView.update({
			search: listView.search,
			sort: listView.sort,
			order: listView.order,
			values: listView.values,
			...next
		});
	}

	async function loadStatus() {
		if (!currentFeatures().lsfg) return;
		const [utilStatus, sysTools, dllPath] = await Promise.all([
			GetUtilsStatus(),
			GetSystemToolsStatus(),
			DetectLosslessDll(),
		]);

		status = utilStatus;
		systemStatus = { ...sysTools, hasLosslessDll: !!dllPath };
	}

	onMount(() => {
		loadStatus();
		unsubProgress = onEvent("lsfg-install-progress", (data: any) => {
			progressMessage = data.message;
			progressPercent = data.percent;
		});
	});

	onDestroy(() => {
		if (unsubProgress) unsubProgress();
	});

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

<div class="utils-container">
	<PageHeader title="Utilities & Extras" icon="handyman" />

	{#if $platform.features.gamescope}
		<div class="system-deps">
			<SystemDependencies {systemStatus} />
		</div>
	{/if}

	{#if $platform.features.lsfg}
		<ListPage
			groups={[]}
			values={listView.values}
			choices={STATIC_CHOICES}
			showFilters={false}
			onValue={setValue}
			onClear={clearValues}
			panelOpen={listView.panelOpen}
			onClosePanel={() => listView.setPanelOpen(false)}
		>
			{#snippet toolbar()}
				<ListToolbar
					search={listView.search}
					searchPlaceholder={UTILITIES_LIST_TEXT.searchPlaceholder}
					onSearch={(text) => listView.setSearch(text)}
					sorts={UTILITY_SORT_OPTIONS}
					sort={listView.sort}
					order={listView.order}
					orderable={false}
					showFilters={false}
					onSort={(value) => patchView({ sort: value })}
					onOrder={(order) => patchView({ order })}
					activeCount={0}
					panelOpen={listView.panelOpen}
					onTogglePanel={() => listView.setPanelOpen(!listView.panelOpen)}
				/>
			{/snippet}

			{#if visibleUtilities.length === 0}
				<EmptyState icon="search_off" title={UTILITIES_LIST_TEXT.noMatches} />
			{:else}
				<div class="utils-grid">
					{#each visibleUtilities as util (util.id)}
						<UtilityCard {...util} />
					{/each}
				</div>
			{/if}
		</ListPage>
	{/if}
</div>

<style lang="scss">
	/* Fills the page height. The dependency status stays fixed; the utility list scrolls below it. */
	.utils-container {
		display: flex;
		flex-direction: column;
		flex: 1;
		min-height: 0;
		width: 100%;
	}

	.system-deps {
		flex: none;
	}

	.utils-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 400px), 1fr));
		gap: 24px;
		width: 100%;
		margin-top: 8px;
	}
</style>
