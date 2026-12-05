<script lang="ts">
	import type { Snippet } from "svelte";

	let {
		start,
		end
	}: {
		/** Left side: tabs or the main filter. */
		start?: Snippet;
		/** Right side: search, view tools and other controls. */
		end?: Snippet;
	} = $props();
</script>

<div class="page-toolbar">
	<div class="toolbar-start">
		{@render start?.()}
	</div>
	<div class="toolbar-end">
		{@render end?.()}
	</div>
</div>

<style lang="scss">
	.page-toolbar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 12px 16px;
		margin-bottom: 20px;
		min-width: 0;
	}

	.toolbar-start,
	.toolbar-end {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px;
		min-width: 0;
	}

	.toolbar-end {
		justify-content: flex-end;
		margin-left: auto;
	}
</style>
