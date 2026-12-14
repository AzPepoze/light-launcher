<script lang="ts">
	import Dropdown from "@components/shared/Dropdown.svelte";
	import { protonDropdownOptions } from "@lib/protonOptions";
	import type { ProtonTool } from "@shared";

	export let protonOptions: string[] = [];
	export let protonVersions: ProtonTool[] = [];
	export let selectedProton: string = "";
	export let isLoadingProton: boolean = true;
	export let onProtonChange: (value: string) => void;
	export let disabled: boolean = false;
	export let disabledMessage: string = "";

	$: protonItems = protonDropdownOptions(protonOptions, protonVersions);
</script>

<div class="form-group" class:disabled>
	<label for="protonVersion">Proton version</label>
	<div id="protonVersion">
		<Dropdown
			options={protonItems}
			bind:value={selectedProton}
			placeholder={isLoadingProton ? "Scanning..." : "Select Version"}
			disabled={isLoadingProton || disabled}
			{disabledMessage}
			onChange={onProtonChange}
		/>
	</div>
</div>

<style lang="scss">
	.form-group label {
		display: block;
		font-size: 0.95rem;
		font-weight: 700;
		color: var(--text-main);
		margin-bottom: 8px;
		transition: color 0.2s ease, opacity 0.2s ease;
	}
	.form-group.disabled label {
		color: var(--text-muted);
		opacity: 0.7;
	}
</style>
