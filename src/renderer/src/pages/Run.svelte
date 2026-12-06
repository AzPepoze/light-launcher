<script lang="ts">
	import LaunchChain from "@components/run/LaunchChain.svelte";
	import MissingDependenciesModal from "@components/run/MissingDependenciesModal.svelte";
	import PrefixSelector from "@components/run/PrefixSelector.svelte";
	import ProtonSelector from "@components/run/ProtonSelector.svelte";
	import RunActions from "@components/run/RunActions.svelte";
	import RunGamePanel from "@components/run/RunGamePanel.svelte";
	import RunGroup from "@components/run/RunGroup.svelte";
	import { RunPageState } from "@components/run/RunPageState.svelte";
	import ConfigForm from "@components/shared/ConfigForm.svelte";
	import PageHeader from "@components/shared/PageHeader.svelte";
	import SlideButton from "@components/shared/SlideButton.svelte";
	import { isLinux, platform } from "@stores/platformStore";
	import { onMount } from "svelte";

	const state = new RunPageState();

	onMount(() => {
		state.initialize();
	});

	const pageTitle = $derived(state.options.Name?.trim() || "Launch settings");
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
	<PageHeader title={pageTitle} icon="tune" />

	<div class="run-scroll">
		<div class="run-layout">
			<RunGamePanel run={state} />

			<div class="settings">
				<LaunchChain options={state.options} />

				{#if showRuntime}
					<RunGroup title="Runtime" description="Where the game runs and which Proton build it uses.">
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
					</RunGroup>
				{/if}

				{#if $platform.features.proton}
					<RunGroup title="Compatibility" description="Fixes for Windows games and their tools.">
						<ConfigForm section="compatibility" bind:options={state.options} />
					</RunGroup>
				{/if}

				{#if showPerformance}
					<RunGroup title="Performance" description="Overlays, frame generation and memory limits.">
						<ConfigForm section="performance" bind:options={state.options} />
					</RunGroup>
				{/if}

				<RunGroup title="Advanced" description="Extra arguments, environment variables and logs.">
					<ConfigForm
						section="advanced"
						bind:options={state.options}
						bind:showLogsWindow={state.showLogsWindow}
					/>
				</RunGroup>
			</div>
		</div>
	</div>

	<div class="mobile-actions">
		<RunActions run={state} />
	</div>

	<MissingDependenciesModal
		show={state.showValidationModal}
		missingTools={state.missingToolsList}
		onClose={() => (state.showValidationModal = false)}
		onConfirm={() => state.proceedToLaunch()}
	/>
</div>

<style lang="scss">
	.run-page {
		height: 100%;
		display: flex;
		flex-direction: column;
		min-height: 0;
	}

	.run-scroll {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		padding-right: 24px;
		padding-bottom: 32px;
	}

	.mobile-actions {
		display: none;
		flex-shrink: 0;
		padding: 12px 16px;
		background: var(--bg-base);
		border-top: 1px solid var(--glass-border);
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
		gap: 36px;
		min-width: 0;
	}

	@media (max-width: 899px) {
		.run-layout {
			grid-template-columns: minmax(0, 1fr);
			gap: 24px;
		}

		.mobile-actions {
			display: block;

			:global(.run-actions) {
				width: 100%;
			}

			:global(.secondary-actions) {
				flex-direction: row;

				:global(.button) {
					flex: 1;
				}
			}
		}
	}
</style>
