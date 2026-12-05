<script lang="ts">
	import Badge from "@components/shared/Badge.svelte";
	import Button from "@components/shared/Button.svelte";
	import ProgressBar from "@components/shared/ProgressBar.svelte";

	let {
		name,
		isInstalled,
		isInstalling = false,
		isUninstalling = false,
		progressMessage = "",
		progressPercent = 0,
		description = [],
		note = "",
		icon,
		onInstall,
		onUninstall
	}: {
		name: string;
		isInstalled: boolean;
		isInstalling?: boolean;
		isUninstalling?: boolean;
		progressMessage?: string;
		progressPercent?: number;
		description?: string[];
		note?: string;
		icon: string;
		onInstall: () => Promise<void>;
		onUninstall: () => Promise<void>;
	} = $props();

</script>

<article class="utility">
	<header class="utility-header">
		<div class="icon-bg">
			<img src={icon} alt="" class="utility-logo" />
		</div>
		<div class="title-area">
			<h3>{name}</h3>
			<Badge tone={isInstalled ? "success" : "neutral"}>
				{isInstalled ? "Installed" : "Not Installed"}
			</Badge>
		</div>
	</header>

	<div class="description">
		{#each description as paragraph (paragraph)}
			<p>{@html paragraph}</p>
		{/each}
		{#if note}
			<p class="note">{note}</p>
		{/if}
	</div>

	<div class="action-area">
		{#if isInstalled}
			<Button variant="danger" loading={isUninstalling} onclick={onUninstall}>
				{isUninstalling ? "Removing..." : "Remove Utility"}
			</Button>
			{#if isUninstalling}
				<div class="progress">
					<ProgressBar value={null} label="Removing {name}" />
				</div>
			{/if}
		{:else}
			<Button variant="primary" loading={isInstalling} onclick={onInstall}>
				{isInstalling ? "Installing..." : `Install ${name}`}
			</Button>
			{#if isInstalling}
				<div class="progress">
					<div class="progress-text">
						<span>{progressMessage || "Starting installation..."}</span>
						<span class="percent">{progressPercent}%</span>
					</div>
					<ProgressBar value={progressPercent / 100} label="Installing {name}" />
				</div>
			{/if}
		{/if}
	</div>
</article>

<style lang="scss">
	.utility {
		display: flex;
		flex-direction: column;
		gap: 16px;
		min-width: 0;
	}

	.utility-header {
		display: flex;
		align-items: center;
		gap: 16px;

		.icon-bg {
			width: 56px;
			height: 56px;
			flex-shrink: 0;
			background: var(--bg-base);
			border: 2px solid rgba(255, 255, 255, 0.05);
			border-radius: var(--radius-md);
			display: flex;
			align-items: center;
			justify-content: center;

			.utility-logo {
				width: 32px;
				height: 32px;
				opacity: 0.9;
				object-fit: contain;
				filter: brightness(0) invert(1);
			}
		}

		.title-area {
			display: flex;
			flex-direction: column;
			align-items: flex-start;
			gap: 6px;
			min-width: 0;

			h3 {
				margin: 0;
				font-size: 1.25rem;
				font-weight: 800;
				text-transform: uppercase;
				letter-spacing: 0.5px;
			}
		}
	}

	.description {
		font-size: 0.9rem;
		color: var(--text-muted);
		line-height: 1.6;
		display: flex;
		flex-direction: column;
		gap: 12px;

		p {
			margin: 0;
		}

		:global(strong) {
			color: var(--text-main);
			font-weight: 800;
		}

		.note {
			font-size: 0.8rem;
			color: var(--accent-primary);
			font-style: italic;
			padding-top: 12px;
			border-top: 2px solid rgba(255, 255, 255, 0.05);
		}
	}

	.action-area {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 12px;
	}

	.progress {
		width: 100%;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.progress-text {
		display: flex;
		justify-content: space-between;
		gap: 12px;
		margin: 0;
		font-size: 0.85rem;
		font-weight: 800;
		color: var(--text-muted);

		.percent {
			color: var(--accent-primary);
		}
	}
</style>
