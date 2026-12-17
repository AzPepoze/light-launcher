<script lang="ts">
	import { fade, scale } from "svelte/transition";
	import Button from "./Button.svelte";
	import Icon from "./Icon.svelte";
	import { fadeParams, fadeScale } from "./motion";

	export let show = false;
	export let title = "Settings";
	export let fullscreen = false;
	export let onClose: () => void = () => {};
	export let showDone = true;
	export let contentClass = "";
	export let subtitle = "";
	export let titleCase: "upper" | "normal" = "upper";
	export let width = "";

	function close() {
		onClose();
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === "Escape") {
			close();
		}
	}
</script>

<svelte:window on:keydown={handleKeydown} />

{#if show}
	<div
		class="modal-backdrop"
		on:click={close}
		on:keydown={(e) => e.key === "Escape" && close()}
		in:fade={fadeParams("enter")}
		out:fade={fadeParams("exit")}
		role="presentation"
	>
		<div
			class="modal-content {contentClass}"
			class:fullscreen
			style:width={width || undefined}
			style:max-width={width ? `min(${width}, calc(100vw - 32px))` : undefined}
			on:click|stopPropagation
			on:keydown|stopPropagation={handleKeydown}
			in:scale={fadeScale("enter")}
			out:scale|global={fadeScale("exit")}
			role="dialog"
			tabindex="0"
			aria-modal="true"
		>
			<div class="modal-header">
				<div class="modal-title">
					<h3 class:normal-case={titleCase === "normal"}>{title}</h3>
					{#if subtitle}<p class="modal-subtitle" title={subtitle}>{subtitle}</p>{/if}
				</div>
				<button
					class="close-btn"
					on:click={close}
					aria-label="Close modal"
				>
					<Icon name="close" size={24} />
				</button>
			</div>
			<div class="modal-body">
				<slot></slot>
			</div>
			{#if $$slots.footer || showDone}
				<div class="modal-footer">
					<slot name="footer">
						<Button variant="primary" onclick={close}>Done</Button>
					</slot>
				</div>
			{/if}
		</div>
	</div>
{/if}

<style lang="scss">
	.modal-backdrop {
		position: fixed;
		top: 0;
		left: 0;
		width: 100%;
		height: 100%;
		background: rgba(8, 8, 14, 0.7);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 1000;
	}

	.modal-content {
		width: 90%;
		max-width: 600px;
		background: var(--bg-surface);
		border: 2px solid rgba(255, 255, 255, 0.05);
		border-radius: var(--radius-lg);
		box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
		display: flex;
		flex-direction: column;
		max-height: 90vh;

		&.fullscreen {
			width: 100%;
			height: 100%;
			max-width: none;
			max-height: none;
			border-radius: 0;
			border: none;
			background: var(--bg-base);
		}
	}

	.modal-header {
		padding: 24px 32px;
		border-bottom: 2px solid rgba(255, 255, 255, 0.05);
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-shrink: 0;

		.modal-title {
			display: flex;
			flex-direction: column;
			gap: 4px;
			min-width: 0;
		}

		h3 {
			margin: 0;
			font-size: 1.5rem;
			font-weight: 800;
			color: var(--text-main);
			text-transform: uppercase;
			letter-spacing: 1px;

			&.normal-case {
				font-size: 1.125rem;
				font-weight: 600;
				text-transform: none;
				letter-spacing: normal;
			}
		}

		.modal-subtitle {
			margin: 0;
			font-size: 0.875rem;
			color: var(--text-muted);
			white-space: nowrap;
			overflow: hidden;
			text-overflow: ellipsis;
		}

		.close-btn {
			background: var(--bg-base);
			border: 2px solid rgba(255, 255, 255, 0.05);
			color: var(--text-muted);
			width: 36px;
			height: 36px;
			border-radius: var(--radius-pill);
			display: flex;
			align-items: center;
			justify-content: center;
			cursor: pointer;
			transition: transform var(--transition-spring), background var(--transition-fast), border-color var(--transition-fast), color var(--transition-fast);

			&:hover {
				color: var(--text-main);
				background: var(--bg-elevated);
				border-color: var(--accent-secondary);
				transform: scale(1.1);
			}

			&:active {
				transform: scale(0.9);
			}
		}
	}

	.modal-body {
		padding: 32px;
		overflow-y: auto;
		flex: 1;
		display: flex;
		flex-direction: column;

		&::-webkit-scrollbar {
			width: 8px;
		}
		&::-webkit-scrollbar-track {
			background: transparent;
		}
		&::-webkit-scrollbar-thumb {
			background: rgba(255, 102, 171, 0.2);
			border-radius: 10px;
		}
	}

	.modal-footer {
		padding: 24px 32px;
		border-top: 2px solid rgba(255, 255, 255, 0.05);
		display: flex;
		justify-content: flex-end;
		flex-shrink: 0;
	}
</style>
