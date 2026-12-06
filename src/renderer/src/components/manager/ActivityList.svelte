<script lang="ts">
	import { getDominantColor } from "@lib/dominantColor";
	import { GetImageBase64, GetExeIcon } from "@lib/api";
	import type { GameActivity } from "@shared";
	import Icon from "@components/shared/Icon.svelte";
	import EmptyState from "@components/shared/EmptyState.svelte";
	import Section from "@components/shared/Section.svelte";
	import { formatDuration } from "@lib/features/format";
	import type { ActivityTab } from "./activity";

	let {
		tab,
		recent,
		mostPlayed,
		stale,
		now,
		trackingEnabled
	}: {
		tab: ActivityTab;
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

	const listOf = (key: ActivityTab): GameActivity[] =>
		key === "recent" ? recent : key === "played" ? mostPlayed : stale;

	const sectionHelp = $derived(trackingEnabled ? TAB_HELP[tab] : "Tracking disabled");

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

{#snippet row(activity: GameActivity, key: ActivityTab)}
	<div class="row" style="--row-rgb:{tints[activity.gamePath] || '255,255,255'}">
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

<Section title={TAB_TITLES[tab]} help={sectionHelp}>
	{#if listOf(tab).length > 0}
		<div class="list">
			{#each listOf(tab) as activity (activity.gamePath)}
				{@render row(activity, tab)}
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
</Section>

<style lang="scss">
	.list {
		display: flex;
		flex-direction: column;
		gap: 8px;
		max-height: min(62vh, 620px);
		overflow-y: auto;
		padding-right: 4px;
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
