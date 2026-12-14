<script lang="ts">
	import Dropdown, { asOptions } from "@components/shared/Dropdown.svelte";

	$: prefixItems = asOptions([...availablePrefixes, "Custom..."]);
	import BrowseInput from "@components/shared/BrowseInput.svelte";
	import Button from "@components/shared/Button.svelte";

	export let availablePrefixes: string[] = [];
	export let selectedPrefixName: string = "Default";
	export let prefixPath: string = "";
	export let baseDir: string = "";
	export let onPrefixChange: (name: string) => Promise<void>;
	export let onBrowsePrefix: () => Promise<void>;
</script>

<div class="form-group">
	<label for="winePrefix">Prefix</label>
	<div class="input-group">
		<div class="dropdown-wrapper">
			<Dropdown
				options={prefixItems}
				bind:value={selectedPrefixName}
				onChange={onPrefixChange}
			/>
		</div>
		<Button onclick={onBrowsePrefix}>Browse</Button>
	</div>
	{#if selectedPrefixName === "Custom..." || !prefixPath.startsWith(baseDir)}
		<div class="custom-path">
			<BrowseInput
				bind:value={prefixPath}
				type="folder"
				placeholder="Custom WINEPREFIX path..."
				browseHandler={onBrowsePrefix}
			/>
		</div>
	{/if}
</div>

<style lang="scss">
	.form-group label {
		display: block;
		font-size: 0.95rem;
		font-weight: 700;
		color: var(--text-main);
		margin-bottom: 8px;
	}
	.custom-path {
		margin-top: 12px;
	}
	.input-group {
		display: flex;
		gap: 12px;
		width: 100%;
		.dropdown-wrapper {
			flex: 1;
		}
	}
</style>
