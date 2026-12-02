<script module lang="ts">
	export type ConfirmActionVariant = "primary" | "secondary" | "danger" | "text";

	export interface ConfirmAction {
		id: string;
		label: string;
		variant?: ConfirmActionVariant;
	}

	export type ConfirmTone = "danger" | "warning" | "info";
</script>

<script lang="ts">
	import Button from "./Button.svelte";
	import Icon from "./Icon.svelte";
	import Modal from "./Modal.svelte";

	let {
		show = false,
		title,
		message = "",
		detail = "",
		tone = "danger",
		actions = [],
		busy = false,
		onAction,
		onCancel
	}: {
		show?: boolean;
		title: string;
		message?: string;
		detail?: string;
		tone?: ConfirmTone;
		actions?: ConfirmAction[];
		busy?: boolean;
		onAction: (id: string) => void;
		onCancel: () => void;
	} = $props();

	const toneIcon = $derived(tone === "info" ? "info" : tone === "warning" ? "warning" : "error");
</script>

<Modal {show} {title} showDone={false} onClose={onCancel} contentClass="confirm-dialog">
	<div class="confirm-body">
		<span class="confirm-icon {tone}"><Icon name={toneIcon} size={22} /></span>
		<div class="confirm-text">
			{#if message}<p class="message">{message}</p>{/if}
			{#if detail}<p class="detail">{detail}</p>{/if}
		</div>
	</div>

	<div slot="footer" class="confirm-footer">
		<Button variant="secondary" disabled={busy} onclick={onCancel}>Cancel</Button>
		{#each actions as action (action.id)}
			<Button
				variant={action.variant ?? "primary"}
				disabled={busy}
				onclick={() => onAction(action.id)}
			>
				{action.label}
			</Button>
		{/each}
	</div>
</Modal>

<style lang="scss">
	@use "./tones" as *;

	.confirm-body {
		display: flex;
		align-items: flex-start;
		gap: 14px;
	}

	.confirm-icon {
		--tone: var(--danger);
		display: inline-flex;
		padding-top: 2px;
		color: var(--tone);

		@include tone-classes;
	}

	.message {
		margin: 0;
		color: var(--text-main);
	}

	.detail {
		margin: 8px 0 0;
		color: var(--text-muted);
		font-size: 0.875rem;
		overflow-wrap: anywhere;
	}

	.confirm-footer {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 8px;
		width: 100%;
	}

	:global(.modal-backdrop .modal-content.confirm-dialog) {
		max-width: 460px;
	}
</style>
