<script lang="ts">
	import MissingDependenciesModal from "@components/run/MissingDependenciesModal.svelte";
	import PrefixSelector from "@components/run/PrefixSelector.svelte";
	import ProtonSelector from "@components/run/ProtonSelector.svelte";
	import RunActions from "@components/run/RunActions.svelte";
	import RunGamePanel from "@components/run/RunGamePanel.svelte";
	import { RunPageState } from "@components/run/RunPageState.svelte";
	import { RUN_TAB, resolveRunTab, runTabs } from "@components/run/runTabs";
	import ConfigForm from "@components/shared/ConfigForm.svelte";
	import PageHeader from "@components/shared/PageHeader.svelte";
	import SaveBar from "@components/shared/SaveBar.svelte";
	import SlideButton from "@components/shared/SlideButton.svelte";
	import Tabs from "@components/shared/Tabs.svelte";
	import { routeTitle } from "../app/routes";
	import { leaveGuard } from "@stores/leaveGuard";
	import { isLinux, platform } from "@stores/platformStore";
	import { onDestroy, onMount } from "svelte";

	const run = new RunPageState();

	onMount(() => {
		leaveGuard.set({ isDirty: () => run.isDirty, save: () => run.handleSave() });
		run.initialize();
	});

	onDestroy(() => leaveGuard.set(null));

	const profileName = $derived(run.options.Name?.trim() || "Unnamed profile");
	const tabs = $derived(runTabs($platform.features, $isLinux));
	let requestedTab = $state<string>(RUN_TAB.runtime);
	const activeTab = $derived(resolveRunTab(tabs, requestedTab));

	function selectTab(id: string) {
		requestedTab = id;
	}
</script>

<div class="run-page">
	<PageHeader title={routeTitle("run")} subtitle={profileName} icon="rocket_launch">
		{#snippet actions()}
			<RunActions run={run} />
		{/snippet}
	</PageHeader>

	<div class="run-layout">
		<RunGamePanel run={run} />

		<div class="settings">
			<Tabs tabs={tabs} value={activeTab} onChange={selectTab} aria-label="Run settings" />

			{#if activeTab === RUN_TAB.runtime}
				<div class="tab-panel" role="tabpanel">
					<p class="tab-help">Where the game runs and which Proton build it uses.</p>
					{#if $platform.features.prefix}
						<PrefixSelector
							bind:availablePrefixes={run.availablePrefixes}
							bind:selectedPrefixName={run.selectedPrefixName}
							bind:prefixPath={run.prefixPath}
							baseDir={run.baseDir}
							onPrefixChange={(name) => run.handlePrefixChange(name)}
							onBrowsePrefix={() => run.handleBrowsePrefix()}
						/>
					{/if}

					{#if $platform.features.proton}
						<SlideButton
							flat
							bind:checked={run.options.UseCustomProton}
							label="Use custom Proton"
							subtitle="Keep your Proton choice when the prefix changes"
						/>

						<ProtonSelector
							bind:protonOptions={run.proton.protonOptions}
							protonVersions={run.proton.protonVersions}
							bind:selectedProton={run.proton.selectedProton}
							bind:isLoadingProton={run.proton.isLoadingProton}
							onProtonChange={(val) => run.proton.handleProtonChange(val)}
							disabled={!run.options.UseCustomProton}
							disabledMessage="Turn on 'Use custom Proton' to change the version"
						/>
					{/if}
				</div>
			{:else if activeTab === RUN_TAB.compatibility}
				<div class="tab-panel" role="tabpanel">
					<p class="tab-help">Fixes for Windows games and their tools.</p>
					<ConfigForm section="compatibility" bind:options={run.options} />
				</div>
			{:else if activeTab === RUN_TAB.performance}
				<div class="tab-panel" role="tabpanel">
					<p class="tab-help">Overlays, frame generation and memory limits.</p>
					<ConfigForm section="performance" bind:options={run.options} />
				</div>
			{:else if activeTab === RUN_TAB.env}
				<div class="tab-panel" role="tabpanel">
					<p class="tab-help">Extra arguments, environment variables and logs.</p>
					<ConfigForm
						section="advanced"
						bind:options={run.options}
						bind:showLogsWindow={run.showLogsWindow}
					/>
				</div>
			{/if}
		</div>
	</div>

	<SaveBar
		dirty={run.isDirty}
		saving={run.isSaving}
		onSave={() => run.handleSave()}
		onDiscard={() => run.discard()}
	/>

	<MissingDependenciesModal
		show={run.showValidationModal}
		missingTools={run.missingToolsList}
		onClose={() => (run.showValidationModal = false)}
		onConfirm={() => run.proceedToLaunch()}
	/>
</div>

<style lang="scss">
	.run-page {
		display: flex;
		flex-direction: column;
		gap: 0;
	}

	.run-layout {
		display: grid;
		grid-template-columns: var(--side-pane-width) minmax(0, 1fr);
		gap: 32px;
		align-items: start;
	}

	.settings {
		display: flex;
		flex-direction: column;
		gap: 20px;
		min-width: 0;
	}

	.tab-panel {
		display: flex;
		flex-direction: column;
		gap: 20px;
		min-width: 0;
	}

	.tab-help {
		margin: 0;
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--text-muted);
	}

	@media (max-width: 1000px) {
		.run-layout {
			grid-template-columns: minmax(0, 1fr);
			gap: 24px;
		}
	}
</style>
