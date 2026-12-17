<script lang="ts">
	import Icon from "./Icon.svelte";

	import type { StepStage, TransferStage } from "@lib/features/transfer";

	let {
		steps,
		stage,
		failed = false
	}: { steps: readonly StepStage[]; stage: TransferStage; failed?: boolean } = $props();

	const STEP_VIEW: Record<StepStage, { label: string; icon: string }> = {
		download: { label: "Download", icon: "download" },
		extract: { label: "Extract", icon: "unarchive" },
		install: { label: "Install", icon: "install_desktop" }
	};

	const shownSteps = $derived(
		steps.map((key) => ({ key, label: STEP_VIEW[key].label, icon: STEP_VIEW[key].icon }))
	);

	/* Index of the current step. A done stage is past the last step. */
	const current = $derived(stage === "done" ? steps.length : steps.indexOf(stage));

	function stepState(index: number): "done" | "current" | "failed" | "later" {
		if (index < current) return "done";
		if (index > current) return "later";
		return failed ? "failed" : "current";
	}
</script>

<ol class="stages">
	{#each shownSteps as step, index (step.key)}
		{@const state = stepState(index)}
		<li class="step {state}" aria-current={state === "current" ? "step" : undefined}>
			<span class="step-icon">
				{#if state === "done"}
					<Icon name="check" size={16} />
				{:else if state === "failed"}
					<Icon name="error" size={16} />
				{:else}
					<Icon name={step.icon} size={16} filled={state === "current"} />
				{/if}
			</span>
			<span class="step-label">{step.label}</span>
		</li>
	{/each}
</ol>

<style lang="scss">
	.stages {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: 0.8rem;
	}

	.step {
		display: flex;
		align-items: center;
		gap: 6px;
		color: var(--text-dim);

		&.done {
			color: var(--text-muted);

			.step-icon {
				color: var(--success);
			}
		}

		&.current {
			color: var(--text-main);
			font-weight: 700;

			.step-icon {
				color: var(--accent-primary);
			}
		}

		&.failed {
			color: var(--danger);
			font-weight: 700;

			.step-icon {
				color: var(--danger);
			}
		}

		&:not(:last-child)::after {
			content: "";
			width: 16px;
			height: 2px;
			margin-left: 2px;
			border-radius: var(--radius-pill);
			background: var(--glass-border);
		}

		&.done:not(:last-child)::after {
			background: var(--success);
		}
	}

	.step-icon {
		position: relative;
		display: inline-flex;
	}

</style>
