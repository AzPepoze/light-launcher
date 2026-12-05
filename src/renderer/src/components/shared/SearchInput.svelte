<script lang="ts">
	import Icon from "./Icon.svelte";
	import IconButton from "./IconButton.svelte";
	import { isEscapeClear } from "./searchInput";

	let {
		value,
		placeholder = "Search",
		label,
		oninput,
		onclear,
		autofocus = false,
		size = "md",
		input = $bindable(null),
		onkeydown
	}: {
		value: string;
		placeholder?: string;
		/** Accessible name, since the search box has no visible label. */
		label: string;
		oninput: (text: string) => void;
		/** Runs on the clear button and Escape. Defaults to `oninput("")`. */
		onclear?: () => void;
		autofocus?: boolean;
		size?: "sm" | "md";
		/** The text box, for callers that move focus into it. */
		input?: HTMLInputElement | null;
		/** Runs before the built-in Escape handling; call preventDefault to skip it. */
		onkeydown?: (event: KeyboardEvent) => void;
	} = $props();

	function clear() {
		if (onclear) onclear();
		else oninput("");
	}

	function handleKeydown(event: KeyboardEvent) {
		onkeydown?.(event);
		if (event.defaultPrevented || !isEscapeClear(event.key, value)) return;
		event.preventDefault();
		event.stopPropagation();
		clear();
	}
</script>

<div class="search-input {size}">
	<span class="search-icon">
		<Icon name="search" size={size === "sm" ? 16 : 20} />
	</span>
	<input
		bind:this={input}
		class="input"
		type="search"
		{placeholder}
		aria-label={label}
		{autofocus}
		{value}
		oninput={(event) => oninput(event.currentTarget.value)}
		onkeydown={handleKeydown}
	/>
	{#if value}
		<div class="clear">
			<IconButton icon="close" size={32} label="Clear search" onclick={clear} />
		</div>
	{/if}
</div>

<style lang="scss">
	.search-input {
		position: relative;
		display: flex;
		align-items: center;
		min-width: 0;
		width: 100%;

		input.input {
			width: 100%;
			padding: 12px 40px;
			border-radius: var(--radius-md);

			&::-webkit-search-cancel-button {
				display: none;
			}
		}

		&.sm input.input {
			padding: 8px 36px;
			font-size: 0.85rem;
		}
	}

	.search-icon,
	.clear {
		position: absolute;
		top: 50%;
		transform: translateY(-50%);
	}

	.search-icon {
		left: 12px;
		display: flex;
		color: var(--text-muted);
		pointer-events: none;
	}

	.clear {
		right: 2px;
	}
</style>
