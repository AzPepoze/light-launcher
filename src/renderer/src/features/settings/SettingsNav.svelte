<script lang="ts">
	import type { SettingsNavGroup } from "@lib/features/settingsSection";

	let {
		groups,
		active,
		onSelect
	}: {
		groups: SettingsNavGroup[];
		active: string | null;
		onSelect: (id: string) => void;
	} = $props();
</script>

<nav class="rail" aria-label="Settings sections">
	<div class="list">
		<ul>
			{#each groups as group (group.label)}
				<li class="group">
					<span class="group-name">{group.label}</span>
					<ul>
						{#each group.items as item (item.id)}
							<li>
								<button
									type="button"
									class="item"
									class:active={item.id === active}
									aria-current={item.id === active ? "true" : undefined}
									onclick={() => onSelect(item.id)}
								>
									{item.label}
								</button>
							</li>
						{/each}
					</ul>
				</li>
			{/each}
		</ul>
	</div>
</nav>

<style lang="scss">
	.rail {
		box-sizing: border-box;
		width: 100%;
		padding: 4px 0;
	}

	ul {
		display: flex;
		flex-direction: column;
		gap: 16px;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.group ul {
		gap: 2px;
		margin-top: 6px;
	}

	.group-name {
		padding: 0 12px;
		color: var(--text-dim);
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.5px;
		text-transform: uppercase;
	}

	.item {
		position: relative;
		display: block;
		width: 100%;
		padding: 7px 12px;
		border: 0;
		border-radius: var(--radius-md);
		background: transparent;
		color: var(--text-muted);
		font: inherit;
		font-size: 0.9rem;
		font-weight: 600;
		text-align: left;
		cursor: pointer;
		transition: background var(--transition-fast), color var(--transition-fast);

		&:hover {
			background: var(--bg-elevated);
			color: var(--text-main);
		}

		&:focus-visible {
			outline: 2px solid var(--accent-primary);
			outline-offset: 2px;
		}

		&.active {
			background: var(--bg-elevated);
			color: var(--text-main);

			/* Same accent bar as the main nav, inset so it sits inside the rounded row. */
			&::before {
				content: "";
				position: absolute;
				left: 0;
				top: 6px;
				bottom: 6px;
				width: 3px;
				border-radius: 0 var(--radius-pill) var(--radius-pill) 0;
				background: var(--accent-primary);
				box-shadow: 0 0 12px var(--accent-glow);
			}
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.item {
			transition: none;
		}
	}
</style>
