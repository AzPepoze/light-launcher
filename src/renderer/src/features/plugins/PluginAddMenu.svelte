<script lang="ts">
	import AppMenu from "@components/shared/AppMenu.svelte";
	import Button from "@components/shared/Button.svelte";
	import Icon from "@components/shared/Icon.svelte";
	import { filesFromInput } from "../../lib/features/pluginEntries";
	import type { UploadFile } from "../../lib/features/pluginUpload";
	import {
		ADD_PLUGIN_LABEL,
		CHOOSE_FILE_LABEL,
		CHOOSE_FOLDER_LABEL,
		COMMUNITY_OPEN_LABEL,
		LINK_PLUGIN_LABEL
	} from "./pluginCopy";

	let {
		onFiles,
		onCommunity,
		onLink
	}: {
		onFiles: (files: UploadFile[]) => void;
		onCommunity: () => void;
		onLink: () => void;
	} = $props();

	let isOpen = $state(false);
	let fileInput: HTMLInputElement | undefined = $state();
	let folderInput: HTMLInputElement | undefined = $state();

	/** Passes the picked files on and clears the input, so picking the same item again still fires. */
	function onPicked(input: HTMLInputElement) {
		const picked = Array.from(input.files ?? []);
		input.value = "";
		onFiles(filesFromInput(picked));
	}

	function choose(input: HTMLInputElement | undefined) {
		isOpen = false;
		input?.click();
	}

	function openCommunity() {
		isOpen = false;
		onCommunity();
	}

	function openLink() {
		isOpen = false;
		onLink();
	}
</script>

<div class="add-menu">
	<Button
		variant="primary"
		size="sm"
		icon="add"
		class="menu-trigger"
		aria-haspopup="menu"
		aria-expanded={isOpen}
		onclick={() => (isOpen = !isOpen)}
	>
		{ADD_PLUGIN_LABEL}
	</Button>
	<AppMenu visible={isOpen} mode="anchor" onClose={() => (isOpen = false)}>
		<button class="menu-item" role="menuitem" onclick={() => choose(fileInput)}>
			<Icon name="draft" size={18} />
			<span>{CHOOSE_FILE_LABEL}</span>
		</button>
		<button class="menu-item" role="menuitem" onclick={() => choose(folderInput)}>
			<Icon name="folder_open" size={18} />
			<span>{CHOOSE_FOLDER_LABEL}</span>
		</button>
		<button class="menu-item" role="menuitem" onclick={openCommunity}>
			<Icon name="public" size={18} />
			<span>{COMMUNITY_OPEN_LABEL}</span>
		</button>
		<button class="menu-item" role="menuitem" onclick={openLink}>
			<Icon name="link" size={18} />
			<span>{LINK_PLUGIN_LABEL}</span>
		</button>
	</AppMenu>
	<input
		bind:this={fileInput}
		class="hidden-input"
		type="file"
		accept=".llplugin,.zip"
		multiple
		onchange={() => fileInput && onPicked(fileInput)}
	/>
	<input
		bind:this={folderInput}
		class="hidden-input"
		type="file"
		webkitdirectory
		onchange={() => folderInput && onPicked(folderInput)}
	/>
</div>

<style lang="scss">
	.add-menu {
		position: relative;
		display: inline-flex;
	}

	.hidden-input {
		display: none;
	}
</style>
