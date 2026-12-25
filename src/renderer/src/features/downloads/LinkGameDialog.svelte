<script lang="ts">
	import Button from "@components/shared/Button.svelte";
	import Dropdown from "@components/shared/Dropdown.svelte";
	import Modal from "@components/shared/Modal.svelte";
	import { DOWNLOAD_COPY } from "@lib/constants";
	import type { DownloadItem, Game } from "../../lib/features/types";
	import { gameOptions } from "./linkGame";

	let {
		item,
		games,
		onPick,
		onClose
	}: {
		item: DownloadItem;
		games: Game[];
		onPick: (gameId: number) => Promise<void>;
		onClose: () => void;
	} = $props();

	let selected = $state("");

	const options = $derived(gameOptions(games));
	const placeholder = $derived(options.length === 0 ? DOWNLOAD_COPY.linkNoGames : DOWNLOAD_COPY.linkChoose);

	function confirm() {
		if (selected !== "") onPick(Number(selected));
	}
</script>

<Modal
	show={true}
	title={DOWNLOAD_COPY.linkDialogTitle}
	subtitle={item.filename}
	titleCase="normal"
	width="440px"
	showDone={false}
	{onClose}
>
	<Dropdown {options} bind:value={selected} {placeholder} searchable />

	<div slot="footer" class="footer-actions">
		<Button variant="secondary" onclick={onClose}>{DOWNLOAD_COPY.cancel}</Button>
		<Button variant="primary" disabled={selected === ""} onclick={confirm}>{DOWNLOAD_COPY.linkConfirm}</Button>
	</div>
</Modal>

<style lang="scss">
	.footer-actions {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
	}
</style>
