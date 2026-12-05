<script lang="ts">
	import Badge from "./Badge.svelte";
	import Icon from "./Icon.svelte";

	let {
		title,
		icon,
		count
	}: {
		title: string;
		/** Optional Material icon shown before the title. */
		icon?: string;
		/** Optional count shown in a badge after the title. */
		count?: number | string;
	} = $props();
</script>

<h2 class="section-heading section-title">
	{#if icon}<Icon name={icon} size={20} class="section-title-icon" />{/if}
	<span class="section-title-text">{title}</span>
	{#if count !== undefined}<Badge>{count}</Badge>{/if}
</h2>

<style lang="scss">
	.section-title {
		display: flex;
		align-items: center;
		gap: 10px;
		min-width: 0;
		margin: 0;
	}

	:global(.section-title-icon) {
		color: var(--accent-primary);
	}

	.section-title-text {
		min-width: 0;
	}
</style>
