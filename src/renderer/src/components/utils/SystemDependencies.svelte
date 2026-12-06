<script lang="ts">
	import Badge from "@components/shared/Badge.svelte";
	import Icon from "@components/shared/Icon.svelte";

	export let systemStatus: {
		hasGamescope: boolean;
		hasMangoHud: boolean;
		hasGameMode: boolean;
		hasLosslessDll: boolean;
		hasVulkanInfo: boolean;
	};

	/* Install hints come from the Arch PKGBUILD optdepends. */
	$: items = [
		{
			name: "Gamescope",
			ok: systemStatus.hasGamescope,
			statusText: systemStatus.hasGamescope ? "Available" : "Not Found",
			description: "Provides custom resolution sandbox, upscaling, and HDR support.",
			hint: "Arch package: gamescope"
		},
		{
			name: "MangoHud",
			ok: systemStatus.hasMangoHud,
			statusText: systemStatus.hasMangoHud ? "Available" : "Not Found",
			description: "Monitors FPS, frame times, CPU/GPU temperatures, and resource usage.",
			hint: "Arch package: mangohud"
		},
		{
			name: "GameMode",
			ok: systemStatus.hasGameMode,
			statusText: systemStatus.hasGameMode ? "Available" : "Not Found",
			description: "Optimizes CPU governor and scheduler settings for maximum performance.",
			hint: "Arch package: gamemode"
		},
		{
			name: "Vulkan-Tools",
			ok: systemStatus.hasVulkanInfo,
			statusText: systemStatus.hasVulkanInfo ? "Available" : "Missing",
			description: "Enables GPU auto-detection and Vulkan capabilities verification.",
			hint: ""
		},
		{
			name: "Lossless.dll",
			ok: systemStatus.hasLosslessDll,
			statusText: systemStatus.hasLosslessDll ? "Found" : "Not Found",
			description: "Lossless Scaling binary libraries required for LSFG-VK frame generation.",
			hint: ""
		}
	];
</script>

<div class="deps">
	<ul class="dep-list" aria-label="System dependencies">
		{#each items as item (item.name)}
			<li class="dep-row">
				<div class="dep-name">
					<strong>{item.name}</strong>
					<Badge tone={item.ok ? "success" : "danger"}>{item.statusText}</Badge>
				</div>
				<div class="dep-info">
					<span class="desc">{item.description}</span>
					{#if !item.ok && item.hint}
						<code class="hint">{item.hint}</code>
					{/if}
				</div>
			</li>
		{/each}
	</ul>

	{#if !systemStatus.hasVulkanInfo}
		<p class="warning-text important">
			<Icon name="warning" size={21} />
			Vulkan-Tools (vulkaninfo) is missing. This is highly recommended for accurate GPU detection and LSFG compatibility.
		</p>
	{/if}

	{#if !systemStatus.hasGamescope || !systemStatus.hasMangoHud || !systemStatus.hasGameMode || !systemStatus.hasLosslessDll}
		<p class="warning-text">
			Some features may not work until you install these tools.
			LSFG-VK requires Lossless Scaling installed via Steam.
		</p>
	{/if}
</div>

<style lang="scss">
	.deps {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	.dep-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.dep-row {
		display: grid;
		grid-template-columns: minmax(170px, auto) minmax(0, 1fr);
		align-items: center;
		gap: 6px 16px;
		padding: 10px 14px;
		background: var(--bg-surface);
		border: 1px solid var(--glass-border);
		border-radius: var(--radius-md);
	}

	.dep-name {
		display: flex;
		align-items: center;
		gap: 10px;
		min-width: 0;

		strong {
			color: var(--text-main);
			font-weight: 700;
			font-size: 0.9rem;
			white-space: nowrap;
		}
	}

	.dep-info {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 4px 12px;
		min-width: 0;
	}

	.desc {
		font-size: 0.85rem;
		color: var(--text-muted);
		font-weight: 500;
	}

	.hint {
		font-size: 0.75rem;
		color: var(--text-dim);
		background: var(--bg-base);
		border-radius: var(--radius-sm);
		padding: 2px 6px;
	}

	@media (max-width: 720px) {
		.dep-row {
			grid-template-columns: minmax(0, 1fr);
		}
	}

	.warning-text {
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--text-muted);
		margin: 8px 0 0 0;

		&.important {
			color: var(--danger);
			background: rgba(255, 74, 122, 0.1);
			border: 2px solid rgba(255, 74, 122, 0.15);
			padding: 12px 18px;
			border-radius: var(--radius-md);
			font-style: normal;
			display: flex;
			align-items: center;
			gap: 10px;
		}
	}
</style>
