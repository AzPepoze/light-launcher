<script lang="ts">
	import type { Snippet } from "svelte";
	import DropOverlay from "@components/shared/DropOverlay.svelte";
	import { carriesFiles, DragDepth } from "../../lib/fileDrag";
	import { collectDroppedFiles } from "../../lib/features/pluginEntries";
	import type { UploadFile } from "../../lib/features/pluginUpload";
	import { DROP_OVERLAY_TEXT } from "./pluginCopy";

	let {
		onFiles,
		children,
	}: { onFiles: (files: UploadFile[]) => void; children: Snippet } = $props();

	let dragging = $state(false);
	const dragDepth = new DragDepth();

	function onDragEnter(event: DragEvent) {
		if (!carriesFiles(event)) return;
		event.preventDefault();
		dragDepth.enter();
		dragging = true;
	}

	function onDragOver(event: DragEvent) {
		if (!carriesFiles(event)) return;
		event.preventDefault();
	}

	function onDragLeave(event: DragEvent) {
		if (!carriesFiles(event)) return;
		if (dragDepth.leave()) dragging = false;
	}

	async function onDrop(event: DragEvent) {
		if (!carriesFiles(event) || !event.dataTransfer) return;
		event.preventDefault();
		dragDepth.reset();
		dragging = false;
		onFiles(await collectDroppedFiles(event.dataTransfer));
	}
</script>

<div
	class="drop-zone"
	ondragenter={onDragEnter}
	ondragover={onDragOver}
	ondragleave={onDragLeave}
	ondrop={onDrop}
	role="region"
	aria-label="Plugin drop zone"
>
	{@render children()}

	{#if dragging}
		<DropOverlay title={DROP_OVERLAY_TEXT} />
	{/if}
</div>

<style lang="scss">
	.drop-zone {
		position: relative;
		min-height: 100%;
	}
</style>
