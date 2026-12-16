<script lang="ts">
	import type { RawSettings, SettingsField, SettingsSection } from "../../lib/features/settingsForm";
	import FormField from "./FormField.svelte";

	let {
		sections,
		raw = $bindable(),
		errors,
	}: {
		sections: SettingsSection[];
		raw: RawSettings;
		errors: Record<string, string>;
	} = $props();

	function hasError(section: SettingsSection): boolean {
		return section.fields.some((field) => Boolean(errors[field.key]));
	}
</script>

{#snippet fieldList(fields: SettingsField[])}
	<div class="fields">
		{#each fields as field (field.key)}
			<FormField {field} bind:raw error={errors[field.key]} />
		{/each}
	</div>
{/snippet}

<div class="form">
	{#each sections as section}
		{#if section.advanced}
			<details class="panel advanced" open={hasError(section)}>
				<summary>{section.title}</summary>
				{@render fieldList(section.fields)}
			</details>
		{:else}
			<div class="panel">
				{#if section.title}
					<h4>{section.title}</h4>
				{/if}
				{@render fieldList(section.fields)}
			</div>
		{/if}
	{/each}
</div>

<style lang="scss">
	.form {
		display: flex;
		flex-direction: column;
		container-type: inline-size;
	}

	.panel {
		margin-bottom: 16px;
		padding: 16px 18px;
		border: 1px solid var(--glass-border);
		border-radius: 10px;
		background: var(--bg-surface);

		h4,
		summary {
			margin: 0 0 12px;
			font-size: 0.875rem;
			font-weight: 600;
			color: var(--text-main);
			cursor: pointer;
		}
	}

	.fields {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 14px;
	}

	@container (min-width: 900px) {
		.fields {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			column-gap: 24px;
			row-gap: 18px;
		}
	}

	.advanced summary + .fields {
		margin-top: 12px;
	}
</style>
