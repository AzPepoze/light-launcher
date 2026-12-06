<script lang="ts">
	import LaunchChain from "@components/run/LaunchChain.svelte";
	import MissingDependenciesModal from "@components/run/MissingDependenciesModal.svelte";
	import PrefixSelector from "@components/run/PrefixSelector.svelte";
	import ProtonSelector from "@components/run/ProtonSelector.svelte";
	import RunActions from "@components/run/RunActions.svelte";
	import RunGamePanel from "@components/run/RunGamePanel.svelte";
	import { RunPageState } from "@components/run/RunPageState.svelte";
	import ConfigForm from "@components/shared/ConfigForm.svelte";
	import PageHeader from "@components/shared/PageHeader.svelte";
	import SaveBar from "@components/shared/SaveBar.svelte";
	import Section from "@components/shared/Section.svelte";
	import SlideButton from "@components/shared/SlideButton.svelte";
	import { routeTitle } from "../app/routes";
	import { leaveGuard } from "@stores/leaveGuard";
	import { isLinux, platform } from "@stores/platformStore";
	import { onDestroy, onMount } from "svelte";

	const state = new RunPageState();

	onMount(() => {
		leaveGuard.set({ isDirty: () => state.isDirty, save: () => state.handleSave() });
		state.initialize();
	});

	onDestroy(() => leaveGuard.set(null));

	const profileName = $derived(state.options.Name?.trim() || "Unnamed profile");
	const showRuntime = $derived($platform.features.prefix || $platform.features.proton);
	const showPerformance = $derived(
		$platform.features.mangoHud ||
			$platform.features.gameMode ||
			$platform.features.lsfg ||
			$platform.features.gamescope ||
			$isLinux
	);
</script>

<div class="run-page">
	<PageHeader title={routeTitle("run")} subtitle={profileName} icon="rocket_launch">
		{#snippet actions()}
			<RunActions run={state} />
		{/snippet}
	</PageHeader>

	<div class="run-layout">
		<RunGamePanel run={state} />

		<div class="settings">
			<LaunchChain options={state.options} />

			{#if showRuntime}
				<Section title="Runtime" help="Where the game runs and which Proton build it uses.">
					{#if $platform.features.prefix}
						<PrefixSelector
							bind:availablePrefixes={state.availablePrefixes}
							bind:selectedPrefixName={state.selectedPrefixName}
							bind:prefixPath={state.prefixPath}
							baseDir={state.baseDir}
							onPrefixChange={(name) => state.handlePrefixChange(name)}
							onBrowsePrefix={() => state.handleBrowsePrefix()}
						/>
					{/if}

					{#if $platform.features.proton}
						<SlideButton
							flat
							bind:checked={state.options.UseCustomProton}
							label="Use custom Proton"
							subtitle="Keep your Proton choice when the prefix changes"
						/>

						<ProtonSelector
							bind:protonOptions={state.proton.protonOptions}
							protonVersions={state.proton.protonVersions}
							bind:selectedProton={state.proton.selectedProton}
							bind:isLoadingProton={state.proton.isLoadingProton}
							onProtonChange={(val) => state.proton.handleProtonChange(val)}
							disabled={!state.options.UseCustomProton}
							disabledMessage="Turn on 'Use custom Proton' to change the version"
						/>
					{/if}
				</Section>
			{/if}

			{#if $platform.features.proton}
				<Section title="Compatibility" help="Fixes for Windows games and their tools.">
					<ConfigForm section="compatibility" bind:options={state.options} />
				</Section>
			{/if}

			{#if showPerformance}
				<Section title="Performance" help="Overlays, frame generation and memory limits.">
					<ConfigForm section="performance" bind:options={state.options} />
				</Section>
			{/if}

			<Section title="Advanced" help="Extra arguments, environment variables and logs.">
				<ConfigForm
					section="advanced"
					bind:options={state.options}
					bind:showLogsWindow={state.showLogsWindow}
				/>
			</Section>
		</div>
	</div>

	<SaveBar
		dirty={state.isDirty}
		saving={state.isSaving}
		onSave={() => state.handleSave()}
		onDiscard={() => state.discard()}
	/>

	<MissingDependenciesModal
		show={state.showValidationModal}
		missingTools={state.missingToolsList}
		onClose={() => (state.showValidationModal = false)}
		onConfirm={() => state.proceedToLaunch()}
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
		grid-template-columns: 320px minmax(0, 1fr);
		gap: 32px;
		align-items: start;
	}

	.settings {
		display: flex;
		flex-direction: column;
		gap: 20px;
		min-width: 0;
	}

	@media (max-width: 899px) {
		.run-layout {
			grid-template-columns: minmax(0, 1fr);
			gap: 24px;
		}
	}
</style>
