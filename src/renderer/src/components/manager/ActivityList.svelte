<script lang="ts">
	import { getDominantColor } from "@lib/dominantColor";
	import { GetImageBase64, GetExeIcon } from "@lib/api";
	import type { GameActivity } from "@shared";
	import Icon from "@components/shared/Icon.svelte";
	import EmptyState from "@components/shared/EmptyState.svelte";
	import Section from "@components/shared/Section.svelte";
	import { formatDuration } from "@lib/features/format";
	import type { ActivityTab, ActivityView } from "./activity";

	let {
		tab,
		view,
		recent,
		mostPlayed,
		stale,
		now,
		trackingEnabled
	}: {
		tab: ActivityTab;
		view: ActivityView;
		recent: GameActivity[];
		mostPlayed: GameActivity[];
		stale: GameActivity[];
		now: number;
		trackingEnabled: boolean;
	} = $props();

	const TAB_TITLES: Record<ActivityTab, string> = { recent: "Recent", played: "Interest", stale: "Stale" };
	const TAB_HELP: Record<ActivityTab, string> = {
		recent: "Last 7 days · sorted by last played",
		played: "By total playtime",
		stale: "Not played in 30+ days or never launched"
	};
	const SCROLL_SECTIONS: { key: ActivityTab; label: string }[] = [
		{ key: "recent", label: "Recent" },
		{ key: "played", label: "Interest" },
		{ key: "stale", label: "Stale" }
	];

	const listOf = (key: ActivityTab): GameActivity[] =>
		key === "recent" ? recent : key === "played" ? mostPlayed : stale;

	const sectionTitle = $derived(view === "tabs" ? TAB_TITLES[tab] : "Library activity");
	const sectionHelp = $derived(
		!trackingEnabled
			? "Tracking disabled"
			: view === "tabs"
				? TAB_HELP[tab]
				: "Recent · Interest · Stale"
	);

	let icons = $state<Record<string, string>>({});
	let tints = $state<Record<string, string>>({});
	const requested = new Set<string>();
	const allActivities = $derived([...recent, ...mostPlayed, ...stale]);

	$effect(() => {
		for (const activity of allActivities) requestIcon(activity);
	});

	function requestIcon(activity: GameActivity) {
		if (requested.has(activity.gamePath)) return;
		requested.add(activity.gamePath);
		void loadIcon(activity);
	}

	async function loadIcon(activity: GameActivity) {
		let base64 = "";
		if (activity.customIconPath) {
			base64 = await GetImageBase64(activity.customIconPath).catch(() => "");
		}
		if (!base64) base64 = await GetExeIcon(activity.gamePath).catch(() => "");
		if (!base64) return;
		icons[activity.gamePath] = base64;
		const rgb = await getDominantColor(base64).catch(() => null);
		if (rgb) tints[activity.gamePath] = `${rgb[0]},${rgb[1]},${rgb[2]}`;
	}

	function formatDate(ts: number): string {
		return new Intl.DateTimeFormat(undefined, {
			month: "short",
			day: "numeric",
			hour: "2-digit",
			minute: "2-digit"
		}).format(new Date(ts));
	}

	function subtitleFor(activity: GameActivity, key: ActivityTab): string {
		if (key !== "stale") return formatDate(activity.lastPlayedAt);
		return activity.lastPlayedAt ? `Last ${formatDate(activity.lastPlayedAt)}` : "Never played";
	}

	function totalSeconds(activity: GameActivity): number {
		const active = activity.activeSince ? Math.max(0, Math.floor((now - activity.activeSince) / 1000)) : 0;
		return activity.totalPlaytimeSeconds + active;
	}
</script>

{#snippet row(activity: GameActivity, key: ActivityTab, compact: boolean)}
	<div class="row" class:compact style="--row-rgb:{tints[activity.gamePath] || '255,255,255'}">
		<div class="row-icon">
			{#if icons[activity.gamePath]}
				<img src={icons[activity.gamePath]} alt="" />
			{:else}
				<Icon name="sports_esports" size={18} class="row-icon-glyph" />
			{/if}
		</div>
		<div class="row-main">
			<strong>{activity.gameName}</strong>
			<span>{subtitleFor(activity, key)}</span>
		</div>
		<div class="row-meta">
			<Icon name="schedule" size={16} />
			{formatDuration(totalSeconds(activity), "short")}
		</div>
	</div>
{/snippet}

<Section title={sectionTitle} help={sectionHelp}>
	{#if view === "tabs"}
		{#if listOf(tab).length > 0}
			<div class="list">
				{#each listOf(tab) as activity (activity.gamePath)}
					{@render row(activity, tab, false)}
				{/each}
			</div>
		{:else}
			<EmptyState
				icon={tab === "stale" ? "history_toggle_off" : "history"}
				title={`No ${TAB_TITLES[tab].toLowerCase()} games`}
				hint={tab === "stale" ? "All library games were played recently." : "Play some games to build history."}
				framed
			/>
		{/if}
	{:else}
		<div class="scroll-sections">
			{#each SCROLL_SECTIONS as section (section.key)}
				{@const items = listOf(section.key)}
				<div class="scroll-section">
					<div class="section-title">
						<span>{section.label}</span>
						<span class="count">{items.length}</span>
					</div>
					{#if items.length > 0}
						<div class="section-list">
							{#each items as activity (activity.gamePath)}
								{@render row(activity, section.key, true)}
							{/each}
						</div>
					{:else}
						<div class="section-empty">Nothing here yet</div>
					{/if}
				</div>
			{/each}
		</div>
	{/if}
</Section>

<style lang="scss">
	.list,
	.section-list {
		display: flex;
		flex-direction: column;
		gap: 8px;
		max-height: min(62vh, 620px);
		overflow-y: auto;
		padding-right: 4px;
	}

	.scroll-sections {
		display: flex;
		flex-direction: column;
		gap: 16px;
	}

	.scroll-section {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.section-title {
		display: flex;
		align-items: center;
		justify-content: space-between;
		font-size: 0.72rem;
		text-transform: uppercase;
		letter-spacing: 1px;
		font-weight: 800;
		color: var(--text-dim);

		.count {
			background: var(--bg-elevated);
			border: 1px solid var(--glass-border);
			border-radius: 999px;
			padding: 1px 8px;
			font-size: 0.66rem;
			color: var(--text-muted);
		}
	}

	.section-list {
		max-height: 220px;
		gap: 6px;
	}

	.section-empty {
		font-size: 0.75rem;
		color: var(--text-dim);
		border: 1px dashed var(--glass-border);
		border-radius: var(--radius-md);
		padding: 14px;
		text-align: center;
	}

	.row {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 12px 14px;
		background: var(--bg-elevated);
		border: 1px solid rgba(var(--row-rgb), 0);
		border-radius: var(--radius-md);
		transition:
			border-color var(--transition-fast),
			transform var(--transition-fast);

		&:hover {
			border-color: rgba(var(--row-rgb), 0.22);
			transform: translateY(-1px);
		}

		&.compact {
			padding: 8px 12px;
			gap: 10px;
		}
	}

	.row-icon {
		width: 40px;
		height: 40px;
		border-radius: 10px;
		overflow: hidden;
		background: var(--bg-surface);
		border: 1px solid rgba(255, 255, 255, 0.06);
		display: grid;
		place-items: center;
		flex-shrink: 0;

		.compact & {
			width: 32px;
			height: 32px;
			border-radius: 8px;
		}

		img {
			width: 100%;
			height: 100%;
			object-fit: cover;
		}

		:global(.row-icon-glyph) {
			color: var(--text-dim);
		}
	}

	.row-main {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;

		strong {
			font-size: 0.88rem;
			color: var(--text-main);
			white-space: nowrap;
			overflow: hidden;
			text-overflow: ellipsis;
		}

		span {
			font-size: 0.74rem;
			color: var(--text-muted);
			white-space: nowrap;
			overflow: hidden;
			text-overflow: ellipsis;
		}
	}

	.row-meta {
		display: flex;
		align-items: center;
		gap: 6px;
		font-weight: 800;
		font-size: 0.8rem;
		color: var(--text-muted);
		white-space: nowrap;
	}
</style>
