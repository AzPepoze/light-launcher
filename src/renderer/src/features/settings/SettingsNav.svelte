<script lang="ts">
	import Badge from "@components/shared/Badge.svelte";
	import type { SettingsNavGroup } from "@lib/features/settingsSection";

	let {
		groups,
		active,
		onSelect
	}: {
		groups: SettingsNavGroup[];
		active: string;
		onSelect: (label: string) => void;
	} = $props();
</script>

<nav class="rail" aria-label="Settings sections">
	<ul>
		{#each groups as group (group.label)}
			<li>
				<button
					type="button"
					class="item"
					class:active={group.label === active}
					aria-current={group.label === active ? "true" : undefined}
					onclick={() => onSelect(group.label)}
				>
					<span class="item-label">{group.label}</span>
					<Badge>{group.items.length}</Badge>
				</button>
			</li>
		{/each}
	</ul>
</nav>

<style lang="scss">
	.rail {
		box-sizing: border-box;
		position: sticky;
		top: 0;
		width: 100%;
		padding: 4px 0;
	}

	ul {
		display: flex;
		flex-direction: column;
		gap: 4px;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.item {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		width: 100%;
		padding: 10px 12px;
		border: 0;
		border-radius: var(--radius-md);
		background: transparent;
		color: var(--text-muted);
		font: inherit;
		font-size: 0.95rem;
		font-weight: 700;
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
				top: 8px;
				bottom: 8px;
				width: 3px;
				border-radius: 0 var(--radius-pill) var(--radius-pill) 0;
				background: var(--accent-primary);
				box-shadow: 0 0 12px var(--accent-glow);
			}
		}
	}

	.item-label {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	@media (prefers-reduced-motion: reduce) {
		.item {
			transition: none;
		}
	}
</style>
