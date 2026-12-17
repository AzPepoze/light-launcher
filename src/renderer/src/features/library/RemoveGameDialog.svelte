<script lang="ts">
	import { tick } from "svelte";
	import Button from "@components/shared/Button.svelte";
	import Modal from "@components/shared/Modal.svelte";
	import { REMOVE_GAME_COPY as COPY } from "@lib/constants";

	type RemoveChoice = "keep" | "delete";

	let {
		show = false,
		title,
		folderPath = "",
		isLocal = false,
		busy = false,
		onAction,
		onCancel
	}: {
		show?: boolean;
		title: string;
		folderPath?: string;
		isLocal?: boolean;
		busy?: boolean;
		onAction: (choice: RemoveChoice) => void;
		onCancel: () => void;
	} = $props();

	const ARROW_STEP: Record<string, number> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };

	let choice = $state<RemoveChoice>("keep");
	let group = $state<HTMLElement | null>(null);

	const hasFolder = $derived(folderPath !== "");
	const choices = $derived<RemoveChoice[]>(hasFolder ? ["keep", "delete"] : ["keep"]);
	const isDelete = $derived(choice === "delete");
	const keepLabel = $derived(isLocal ? COPY.hideLabel : COPY.removeLabel);
	const keepNote = $derived(isLocal ? COPY.localKeepNote : COPY.keepNote);

	$effect(() => {
		if (!show) return;
		choice = "keep";
		void tick().then(focusChecked);
	});

	function primaryLabel(): string {
		if (isDelete) return COPY.deleteFolder;
		return isLocal ? COPY.hide : COPY.remove;
	}

	function choose(next: RemoveChoice) {
		choice = next;
	}

	function stepChoice(step: number): RemoveChoice {
		const count = choices.length;
		const index = choices.indexOf(choice);
		return choices[(index + step + count) % count];
	}

	function focusChecked() {
		group?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
	}

	function handleGroupKeydown(event: KeyboardEvent) {
		if (event.key === "Enter") {
			handleEnter(event);
			return;
		}
		const step = ARROW_STEP[event.key];
		if (step === undefined) return;
		event.preventDefault();
		choose(stepChoice(step));
		void tick().then(focusChecked);
	}

	function handleEnter(event: KeyboardEvent) {
		if (isDelete) return;
		event.preventDefault();
		confirm();
	}

	function confirm() {
		if (busy) return;
		onAction(choice);
	}

	function cancel() {
		if (!busy) onCancel();
	}

	function blockDeleteEnter(event: KeyboardEvent) {
		if (event.key === "Enter" && isDelete) event.preventDefault();
	}
</script>

<Modal
	{show}
	title={COPY.heading}
	subtitle={title}
	titleCase="normal"
	width="440px"
	showDone={false}
	onClose={cancel}
	contentClass="remove-game-dialog"
>
	<div class="options" role="radiogroup" aria-label={COPY.heading} bind:this={group} onkeydown={handleGroupKeydown}>
		<div
			class="option"
			class:selected={choice === "keep"}
			role="radio"
			aria-checked={choice === "keep"}
			tabindex={choice === "keep" ? 0 : -1}
			onclick={() => choose("keep")}
		>
			<span class="radio" aria-hidden="true"></span>
			<div class="option-text">
				<span class="option-label">{keepLabel}</span>
				<span class="option-note">{keepNote}</span>
			</div>
		</div>

		{#if hasFolder}
			<div
				class="option delete"
				class:selected={choice === "delete"}
				role="radio"
				aria-checked={choice === "delete"}
				tabindex={choice === "delete" ? 0 : -1}
				onclick={() => choose("delete")}
			>
				<span class="radio" aria-hidden="true"></span>
				<div class="option-text">
					<span class="option-label">{COPY.deleteLabel}</span>
					<span class="option-note">{COPY.deleteNote}</span>
					<span class="folder-path" title={folderPath}>{folderPath}</span>
				</div>
			</div>
		{/if}
	</div>

	<div slot="footer" class="footer">
		<Button variant="secondary" disabled={busy} onclick={cancel}>{COPY.cancel}</Button>
		<Button
			variant={isDelete ? "danger" : "primary"}
			disabled={busy}
			onclick={confirm}
			onkeydown={blockDeleteEnter}
		>
			{primaryLabel()}
		</Button>
	</div>
</Modal>

<style lang="scss">
	:global(.modal-backdrop .modal-content.remove-game-dialog) {
		border: 1px solid var(--glass-border);
		border-radius: 16px;
	}

	:global(.modal-backdrop .modal-content.remove-game-dialog .modal-header) {
		padding: 20px 20px 12px;
		border-bottom: none;
	}

	:global(.modal-backdrop .modal-content.remove-game-dialog .modal-body) {
		padding: 0 20px;
	}

	:global(.modal-backdrop .modal-content.remove-game-dialog .modal-footer) {
		padding: 16px 20px 20px;
		border-top: none;
	}

	.options {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.option {
		display: flex;
		align-items: flex-start;
		gap: 12px;
		padding: 12px;
		border: 1px solid var(--glass-border);
		border-radius: 12px;
		cursor: pointer;

		&.selected {
			border-color: var(--accent-primary);
		}

		&.delete.selected {
			border-color: var(--danger);
		}

		&:focus-visible {
			outline: 2px solid var(--accent-primary);
			outline-offset: 2px;
		}
	}

	.radio {
		flex-shrink: 0;
		width: 16px;
		height: 16px;
		margin-top: 2px;
		border: 1px solid var(--text-muted);
		border-radius: 50%;
		display: inline-flex;
		align-items: center;
		justify-content: center;
	}

	.option.selected .radio {
		border-color: var(--accent-primary);
	}

	.option.selected .radio::after {
		content: "";
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--accent-primary);
	}

	.option.delete.selected .radio {
		border-color: var(--danger);
	}

	.option.delete.selected .radio::after {
		background: var(--danger);
	}

	.option-text {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-width: 0;
	}

	.option-label {
		font-size: 14px;
		font-weight: 600;
		color: var(--text-main);
	}

	.option-note {
		font-size: 13px;
		color: var(--text-muted);
	}

	.folder-path {
		margin-top: 4px;
		font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
		font-size: 12px;
		color: var(--text-muted);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.footer {
		display: flex;
		gap: 8px;
	}
</style>
