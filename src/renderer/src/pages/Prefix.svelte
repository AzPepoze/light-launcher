<script lang="ts">
	import { ScanProtonVersions, GetRunningSessions, GetAllGames, GetPrefixStats } from "@lib/api";
	import * as core from "@shared";
	import PrefixList from "@components/prefix/PrefixList.svelte";
	import PrefixComponents from "@components/prefix/PrefixComponents.svelte";
	import PrefixTools from "@components/prefix/PrefixTools.svelte";
	import PrefixSettings from "@components/prefix/PrefixSettings.svelte";
	import PrefixSummary from "@components/prefix/PrefixSummary.svelte";
	import { formatPrefixCount } from "@components/prefix/prefixSummary";
	import PrefixDrives from "@components/prefix/PrefixDrives.svelte";
	import ConfigForm from "@components/shared/ConfigForm.svelte";
	import PageHeader from "@components/shared/PageHeader.svelte";
	import Button from "@components/shared/Button.svelte";
	import EmptyState from "@components/shared/EmptyState.svelte";
	import LoadingState from "@components/shared/LoadingState.svelte";
	import Notice from "@components/shared/Notice.svelte";
	import SaveBar from "@components/shared/SaveBar.svelte";
	import SettingRow from "@components/shared/SettingRow.svelte";
	import SplitLayout from "@components/shared/SplitLayout.svelte";
	import Tabs from "@components/shared/Tabs.svelte";
	import type { TabItem } from "@components/shared/tabs";
	import { routeTitle } from "../app/routes";
	import { createLaunchOptions } from "@lib/formService";
	import { formatBytes } from "@lib/features/format";
	import { plainMessage } from "@lib/plainMessage";
	import { confirmLeave, leaveGuard } from "@stores/leaveGuard";
	import { createLogger } from "@lib/logger";
	import * as service from "@lib/prefixService";
	import { onMount, onDestroy } from "svelte";

	const log = createLogger("Prefix");

	let availablePrefixes: string[] = [];
	let baseDir = "";
	let prefixPath = "";
	let chosenProton: core.ProtonTool | null = null;
	let chosenProtonName = "";
	let protonVersions: core.ProtonTool[] = [];
	let protonDisplayNames: string[] = [];
	let newPrefixName = "";
	let isPageLoading = true;
	let loadError = "";
	let listCollapsed = true;
	let showCreateForm = false;
	let isSaving = false;
	let runningToolName = "";
	let isToolRunning = false;

	let prefixOptions: core.LaunchOptions = createLaunchOptions();
	/** The options and Proton version as last loaded or saved; the dirty check compares against these. */
	let savedOptions: core.LaunchOptions = createLaunchOptions();
	let savedProtonName = "";
	$: hasUnsavedChanges = isDirty(prefixOptions, chosenProtonName, savedOptions, savedProtonName);
	type PrefixTab = "tools" | "setup" | "settings" | "advanced" | "drives";
	const prefixTabs: TabItem[] = [
		{ id: "tools", label: "Wine tools", icon: "build" },
		{ id: "setup", label: "Quick setup", icon: "bolt" },
		{ id: "settings", label: "Settings", icon: "tune" },
		{ id: "advanced", label: "Advanced", icon: "settings" },
		{ id: "drives", label: "Drives", icon: "hard_drive" }
	];
	let activeTab: PrefixTab = "tools";

	function selectTab(id: string) {
		activeTab = id as PrefixTab;
	}
	let runningMap: Record<string, string[]> = {};
	let runningPoll: ReturnType<typeof setInterval> | null = null;
	let destroyed = false;
	let prefixStatsMap: Record<string, core.PrefixStats> = {};
	let prefixGameCounts: Record<string, number> = {};

	$: if (chosenProtonName) {
		chosenProton =
			protonVersions.find((t) => t.DisplayName === chosenProtonName) ||
			null;
	}

	function getToolBlockReason(proton: core.ProtonTool | null, path: string): string {
		if (!proton) return "Choose a Proton version first";
		if (!path.trim()) return "Choose a prefix folder first";
		return "";
	}

	$: toolBlockReason = getToolBlockReason(chosenProton, prefixPath);

	$: currentPrefixName = prefixPath.startsWith(baseDir)
		? prefixPath.replace(baseDir + "/", "")
		: prefixPath.split("/").filter(Boolean).pop() || "Custom";

	function formatCreated(ts: number | null | undefined): string {
		if (!ts) return "Created --";
		try {
			const d = new Date(ts);
			return `Created ${d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}`;
		} catch {
			return "Created --";
		}
	}

	$: prefixSubtitle = formatPrefixCount(availablePrefixes.length);
	$: hasPrefixes = availablePrefixes.length > 0;
	$: protonInstalled = protonDisplayNames.includes(chosenProtonName);

	$: currentStats = prefixStatsMap[currentPrefixName];
	$: currentGameCount = prefixGameCounts[currentPrefixName] ?? 0;
	$: sizeLabel = formatBytes(currentStats?.sizeBytes);
	$: createdLabel = formatCreated(currentStats?.createdAt);

	function openCreateForm() {
		listCollapsed = false;
		showCreateForm = true;
	}

	function extractPrefixName(prefixPath: string): string {
		if (!prefixPath) return "";
		const parts = prefixPath.split("/").filter(Boolean);
		return parts[parts.length - 1] || "";
	}

	async function refreshRunningMap() {
		try {
			const [sessions, games] = await Promise.all([GetRunningSessions(), GetAllGames()]);
			const gamePrefixMap = new Map<string, string>();
			for (const g of games || []) {
				const pName = extractPrefixName((g as core.GameInfo).config?.PrefixPath || "");
				if (g.path) gamePrefixMap.set(g.path, pName);
				// also map by name fallback
				if ((g as core.GameInfo).name) gamePrefixMap.set((g as core.GameInfo).name, pName);
			}
			const next: Record<string, string[]> = {};
			for (const s of sessions || []) {
				const pName = gamePrefixMap.get(s.gamePath) || gamePrefixMap.get(s.gameName) || "";
				if (!pName) continue;
				if (!next[pName]) next[pName] = [];
				next[pName].push(s.gameName || s.gamePath.split("/").pop() || "Game");
			}
			runningMap = next;
		} catch (e) {
			// silent - running check is best effort
		}
	}

	async function refreshPrefixMeta() {
		try {
			const games = await GetAllGames();
			const counts: Record<string, number> = {};
			for (const g of games || []) {
				const pName = extractPrefixName((g as core.GameInfo).config?.PrefixPath || "");
				if (!pName) continue;
				counts[pName] = (counts[pName] || 0) + 1;
			}
			prefixGameCounts = counts;

			const statsEntries = await Promise.all(
				availablePrefixes.map(async (name) => {
					try {
						const s = await GetPrefixStats(name);
						return [name, s] as const;
					} catch {
						return [name, { name, createdAt: null, sizeBytes: null }] as const;
					}
				})
			);
			const nextMap: Record<string, core.PrefixStats> = {};
			for (const [name, stats] of statsEntries) nextMap[name] = stats;
			prefixStatsMap = nextMap;
		} catch {
			// best effort
		}
	}

	async function refreshPrefixes(autoSelect = true) {
		const data = await service.getPrefixData();
		availablePrefixes = data.availablePrefixes;
		baseDir = data.baseDir;

		if (autoSelect) {
			if (!prefixPath && availablePrefixes.length > 0) {
				await selectPrefix(availablePrefixes[0]);
			} else if (!prefixPath) {
				prefixPath = baseDir + "/Default";
			}
		}
		await refreshPrefixMeta();
	}

	function isDirty(
		options: core.LaunchOptions,
		protonName: string,
		saved: core.LaunchOptions,
		savedName: string
	): boolean {
		return protonName !== savedName || JSON.stringify(options) !== JSON.stringify(saved);
	}

	function copyOptions(options: core.LaunchOptions): core.LaunchOptions {
		return JSON.parse(JSON.stringify(options));
	}

	function markSaved() {
		savedOptions = copyOptions(prefixOptions);
		savedProtonName = chosenProtonName;
	}

	function discardChanges() {
		prefixOptions = copyOptions(savedOptions);
		chosenProtonName = savedProtonName;
	}

	async function loadPage() {
		isPageLoading = true;
		loadError = "";
		log.info("loadPage starting");
		try {
			const tools = await ScanProtonVersions();
			protonVersions = tools;
			protonDisplayNames = protonVersions.map((t) => t.DisplayName);
			await refreshPrefixes();
			await refreshRunningMap();
			if (!destroyed && !runningPoll) runningPoll = setInterval(refreshRunningMap, 2000);
		} catch (err) {
			log.error("loadPage error", err);
			loadError = plainMessage(err, "Could not load prefixes.");
		} finally {
			isPageLoading = false;
		}
	}

	onMount(() => {
		leaveGuard.set({ isDirty: () => hasUnsavedChanges, save: handleSaveConfig });
		loadPage();
	});

	onDestroy(() => {
		destroyed = true;
		if (runningPoll) clearInterval(runningPoll);
		leaveGuard.set(null);
	});

	async function selectPrefix(name: string) {
		if (!(await confirmLeave())) return;
		log.info("selectPrefix called", { name });
		const result = await service.getPrefixConfig(name, baseDir);
		prefixPath = result.path;
		if (result.options) {
			prefixOptions = { ...prefixOptions, ...result.options };
			if (result.selectedProton) {
				chosenProtonName = result.selectedProton;
			} else if (protonVersions.length > 0) {
				chosenProtonName = protonVersions[0].DisplayName;
			}
		} else {
			prefixOptions = createLaunchOptions();
			if (protonVersions.length > 0 && !chosenProton) {
				chosenProtonName = protonVersions[0].DisplayName;
			}
		}
		markSaved();
	}

	/** Saves the options and Proton version. Resolves false when the save failed. */
	async function handleSaveConfig(): Promise<boolean> {
		if (isSaving) return false;
		isSaving = true;
		try {
			await service.savePrefixDefaults(prefixPath, prefixOptions, chosenProton);
			markSaved();
			return true;
		} catch {
			return false;
		} finally {
			isSaving = false;
		}
	}

	async function handleCreatePrefix() {
		if (!newPrefixName.trim()) return;
		const name = newPrefixName.trim();
		await service.createNewPrefix(name);
		newPrefixName = "";
		await refreshPrefixes(false);
		await selectPrefix(name);
	}

	async function duplicateCurrentPrefix() {
		const base = currentPrefixName.replace(/[^a-zA-Z0-9_-]/g, "") || "Default";
		newPrefixName = `${base}-copy`;
		await handleCreatePrefix();
	}

	async function handleRemovePrefix(name: string) {
		await service.deletePrefix(name);
		await refreshPrefixes(false);
		if (availablePrefixes.length > 0) {
			await selectPrefix(availablePrefixes[0]);
		} else {
			prefixPath = baseDir + "/Default";
		}
	}

	async function runTool(tool: string) {
		if (isToolRunning) return;
		isToolRunning = true;
		runningToolName = tool;

		try {
			await service.executePrefixTool(
				prefixPath,
				tool,
				chosenProton?.Path || "",
			);
		} finally {
			setTimeout(() => {
				isToolRunning = false;
				runningToolName = "";
			}, 500);
		}
	}
</script>

<div class="prefix-page">
	<PageHeader title={routeTitle("prefix")} subtitle={prefixSubtitle} icon="folder_shared">
		{#snippet toolbar()}
			{#if hasPrefixes}
				<Tabs
					tabs={prefixTabs}
					value={activeTab}
					onChange={selectTab}
					aria-label="Prefix sections"
				/>
			{/if}
		{/snippet}
		{#snippet actions()}
			<Button variant="primary" size="sm" icon="add" onclick={openCreateForm}>New prefix</Button>
		{/snippet}
	</PageHeader>

	{#if isPageLoading}
		<LoadingState label="Loading prefixes..." />
	{:else if loadError}
		<Notice tone="error" icon="error">
			<p>{loadError}</p>
			<Button size="sm" icon="refresh" onclick={loadPage}>Retry</Button>
		</Notice>
	{:else}
		<SplitLayout sideLabel="prefix list" bind:collapsed={listCollapsed}>
			{#snippet side()}
				<PrefixList
					{availablePrefixes}
					{currentPrefixName}
					bind:newPrefixName
					bind:showCreateForm
					onSelectPrefix={selectPrefix}
					onCreatePrefix={handleCreatePrefix}
					onRemovePrefix={handleRemovePrefix}
					{runningMap}
					prefixStats={prefixStatsMap}
				/>
			{/snippet}

			{#snippet main()}
				<div class="prefix-main">
					{#if availablePrefixes.length === 0}
						<EmptyState icon="folder_off" title="No prefix selected" hint="Create a prefix to set up Wine tools and defaults." />
					{:else}
						<PrefixSummary
							name={currentPrefixName}
							protonName={chosenProtonName}
							{protonInstalled}
							gamesLinked={currentGameCount}
							path={prefixPath}
						/>

						<section class="tab-card">
						{#if activeTab === 'tools'}
							<div class="tab-content" role="tabpanel">
								<PrefixTools {runningToolName} blockReason={toolBlockReason} onRunTool={runTool} />
							</div>
						{:else if activeTab === 'setup'}
							<div class="tab-content" role="tabpanel">
								<PrefixComponents blockReason={toolBlockReason} {prefixPath} protonPath={chosenProton?.Path || ""} />
							</div>
						{:else if activeTab === 'settings'}
							<div class="tab-content" role="tabpanel">
								<PrefixSettings
									{protonDisplayNames}
									{protonVersions}
									bind:chosenProtonName
									bind:prefixPath
									{sizeLabel}
									{createdLabel}
								/>
								<ConfigForm bind:options={prefixOptions} />
							</div>
						{:else if activeTab === 'drives'}
							<div class="tab-content" role="tabpanel">
								<PrefixDrives {prefixPath} />
							</div>
						{:else}
							<div class="tab-content" role="tabpanel">
								<SettingRow title="Repair symlinks" help="Fix broken prefix symlinks after moving storage.">
									<Button size="sm">Repair</Button>
								</SettingRow>
								<SettingRow title="Duplicate prefix" help="Copy the config and Wine files into a new prefix.">
									<Button size="sm" onclick={duplicateCurrentPrefix}>Duplicate</Button>
								</SettingRow>
							</div>
						{/if}
						</section>
					{/if}

					<SaveBar
						dirty={hasUnsavedChanges}
						saving={isSaving}
						onSave={handleSaveConfig}
						onDiscard={discardChanges}
					/>
				</div>
			{/snippet}
		</SplitLayout>
	{/if}
</div>

<style lang="scss">
	/* The whole page scrolls, so the save bar stays at the bottom of the visible part. */
	.prefix-page {
		display: flex;
		flex-direction: column;
		height: 100%;
		min-height: 0;
		min-width: 0;
		overflow-y: auto;
		padding-bottom: 20px;
	}

	.prefix-main {
		display: flex;
		flex-direction: column;
		gap: 16px;
		min-width: 0;
	}

	.tab-card {
		display: flex;
		flex-direction: column;
		gap: 16px;
		padding: 16px 20px 20px;
		background: var(--bg-surface);
		border: 2px solid var(--glass-border);
		border-radius: var(--radius-lg);
	}

	.tab-content {
		display: flex;
		flex-direction: column;
		gap: 16px;
		min-width: 0;
		animation: fadeIn 150ms ease;
	}

	@keyframes fadeIn {
		from { opacity: 0; transform: translateY(4px); }
		to { opacity: 1; transform: translateY(0); }
	}
</style>
