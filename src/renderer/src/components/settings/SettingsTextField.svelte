<script lang="ts">
	import type { HTMLInputAttributes } from "svelte/elements";

	let {
		value,
		oninput,
		invalid = false,
		monospace = false,
		...rest
	}: {
		value: string;
		oninput: (text: string) => void;
		invalid?: boolean;
		monospace?: boolean;
	} & Omit<HTMLInputAttributes, "value" | "oninput"> = $props();
</script>

<input
	{...rest}
	class="text-field"
	class:monospace
	type={rest.type ?? "text"}
	{value}
	aria-invalid={invalid || undefined}
	spellcheck="false"
	autocomplete="off"
	oninput={(event) => oninput(event.currentTarget.value)}
/>

<style lang="scss">
	.text-field {
		flex: 1;
		min-width: 0;
		width: 100%;
		box-sizing: border-box;
		padding: 10px 14px;
		font: inherit;
		font-size: 0.9rem;
		color: var(--text-main);
		background: var(--bg-input);
		border: 2px solid var(--glass-border);
		border-radius: var(--radius-md);
		outline: none;

		&::placeholder {
			color: var(--text-dim);
		}

		&:focus-visible,
		&:focus {
			border-color: var(--accent-primary);
		}

		&[aria-invalid="true"] {
			border-color: var(--danger);
		}

		&:disabled {
			opacity: 0.6;
		}

		&.monospace {
			font-family: monospace;
		}
	}
</style>
