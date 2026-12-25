<script lang="ts">
	import type { Snippet } from "svelte";
	import NumberStepper from "./NumberStepper.svelte";

	let {
		id,
		label,
		value,
		min,
		max,
		step = 1,
		invalid = false,
		describedBy,
		noLimit,
		oninput,
		labelExtra,
		children
	}: {
		id: string;
		label: string;
		value: string;
		min?: number;
		max?: number;
		step?: number | "any";
		invalid?: boolean;
		describedBy?: string;
		/** A value that means "no limit" (for example -1). It is not clamped and the hint says "No Limit". */
		noLimit?: number;
		oninput: (value: string) => void;
		labelExtra?: Snippet;
		children?: Snippet;
	} = $props();

	const isNoLimit = $derived(noLimit !== undefined && Number(value) === noLimit);
	/** The arrows cannot step below the no-limit value, so the first step up lands on min. */
	const stepperMin = $derived(isNoLimit ? noLimit : min);
	const rangeHint = $derived(
		isNoLimit ? "No Limit" : min !== undefined && max !== undefined ? `${min}-${max}` : ""
	);

	function keepInRange(next: number): number {
		if (noLimit !== undefined && next === noLimit) return next;
		const floored = min === undefined ? next : Math.max(min, next);
		return max === undefined ? floored : Math.min(max, floored);
	}

	// Arrow buttons report a number, so it is sent on as text like typed input.
	function handleStep(next: number) {
		oninput(String(keepInRange(next)));
	}
</script>

<div class="number-field">
	<div class="label-row">
		<label for={id}>{label}</label>
		{@render labelExtra?.()}
	</div>
	<NumberStepper
		{id}
		{label}
		{value}
		min={stepperMin}
		{max}
		{step}
		{invalid}
		{describedBy}
		{oninput}
		onChange={handleStep}
	/>
	{#if noLimit !== undefined && rangeHint}
		<span class="range-hint">{rangeHint}</span>
	{/if}
	{@render children?.()}
</div>

<style lang="scss">
	.label-row {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.number-field {
		display: flex;
		flex-direction: column;
		gap: 6px;
		min-width: 0;

		label {
			font-size: 0.875rem;
			font-weight: 600;
			color: var(--text-main);
		}

		.range-hint {
			font-size: 0.75rem;
			font-weight: 700;
			color: var(--text-muted);
		}
	}
</style>
