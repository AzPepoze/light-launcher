<script lang="ts">
	import { onDestroy, onMount } from "svelte";
	import HeatmapCard from "@components/manager/HeatmapCard.svelte";
	import RunningRail from "@components/manager/RunningRail.svelte";
	import ActivityList from "@components/manager/ActivityList.svelte";
	import {
		daySessionsFrom,
		formatClock,
		libraryEntries,
		mostPlayedActivities,
		playedTodaySeconds,
		recentActivities,
		recentOrFallback,
		sessionsStartedToday,
		staleActivities,
		type ActivityTab,
		type ActivityView,
		type DaySessionMap
	} from "@components/manager/activity";
	import PageHeader from "@components/shared/PageHeader.svelte";
	import PageToolbar from "@components/shared/PageToolbar.svelte";
	import Tabs from "@components/shared/Tabs.svelte";
	import Section from "@components/shared/Section.svelte";
	import Button from "@components/shared/Button.svelte";
	import Notice from "@components/shared/Notice.svelte";
	import LoadingState from "@components/shared/LoadingState.svelte";
	import { routeTitle } from "../app/routes";
	import { GetRunningSessions, KillSession, GetAppSettings, GetGameActivity, GetAllGames, GetAutoScannedGames } from "@lib/api";
	import { notifications } from "@stores/notificationStore";
	import { plainMessage } from "@lib/plainMessage";
	import type { AppSettings, GameActivity, RunningSession, GameInfo, ScannedFolderGroup } from "@shared";
	import { createLogger } from "@lib/logger";

	const log = createLogger("GameManager");

	const REFRESH_MS = 3000;
	const CLOCK_MS = 1000;
	const LOAD_ERROR = "Game activity could not be loaded.";

	const ACTIVITY_TABS = [
		{ id: "recent", label: "Recent" },
		{ id: "played", label: "Interest" },
		{ id: "stale", label: "Stale" }
	];
	const VIEW_TABS = [
		{ id: "tabs", label: "Tabs", icon: "tab" },
		{ id: "scroll", label: "Scroll", icon: "view_headline" }
	];

	let sessions = $state<RunningSession[]>([]);
	let activities = $state<GameActivity[]>([]);
	let appSettings = $state<AppSettings | null>(null);
	let games = $state<GameInfo[]>([]);
	let scannedGroups = $state<ScannedFolderGroup[]>([]);
	let loaded = $state(false);
	let loadError = $state("");
	let tab = $state<ActivityTab>("recent");
	let view = $state<ActivityView>("tabs");
	let now = $state(Date.now());

	const daySessions = $derived<DaySessionMap>(daySessionsFrom(activities));
	const trackingEnabled = $derived(appSettings?.TrackPlaytime !== false);
	const runningCount = $derived(sessions.length);
	const todaySeconds = $derived(playedTodaySeconds(daySessions, activities, now));
	const sessionsToday = $derived(sessionsStartedToday(activities, now));
	const recent = $derived(recentActivities(activities, now));
	const recentList = $derived(recentOrFallback(recent, activities));
	const mostPlayed = $derived(mostPlayedActivities(activities));
	const stale = $derived(staleActivities(activities, libraryEntries(games, scannedGroups), now));
	const activityTabs = $derived(
		ACTIVITY_TABS.map((item) => (item.id === "stale" ? { ...item, badge: stale.length } : item))
	);
	const subtitle = $derived(loaded ? `${runningCount} running` : "Loading");

	let refreshTimer: ReturnType<typeof setInterval> | null = null;
	let clockTimer: ReturnType<typeof setInterval> | null = null;

	onMount(() => {
		void refresh();
		refreshTimer = setInterval(() => void refresh(), REFRESH_MS);
		clockTimer = setInterval(() => (now = Date.now()), CLOCK_MS);
	});

	onDestroy(() => {
		if (refreshTimer) clearInterval(refreshTimer);
		if (clockTimer) clearInterval(clockTimer);
	});

	async function refresh() {
		try {
			const [running, history, settings, allGames, groups] = await Promise.all([
				GetRunningSessions(),
				GetGameActivity(),
				GetAppSettings(),
				GetAllGames().catch(() => [] as GameInfo[]),
				GetAutoScannedGames().catch(() => [] as ScannedFolderGroup[])
			]);
			sessions = running || [];
			activities = history || [];
			appSettings = settings;
			games = allGames || [];
			scannedGroups = groups || [];
			loadError = "";
		} catch (err) {
			log.error("Failed to refresh game manager", err);
			loadError = LOAD_ERROR;
		} finally {
			loaded = true;
		}
	}

	async function stopSession(session: RunningSession) {
		try {
			await KillSession(session.pid);
			notifications.add(`Stopping ${session.gameName}...`, "info");
			setTimeout(() => void refresh(), 400);
		} catch (err) {
			notifications.add(`Failed to stop ${session.gameName}: ${plainMessage(err)}`, "error");
		}
	}

	function selectTab(id: string) {
		tab = id as ActivityTab;
	}

	function selectView(id: string) {
		view = id as ActivityView;
	}
</script>

<div class="manager">
	<PageHeader title={routeTitle("manager")} {subtitle} icon="monitor_heart" />

	{#if loadError}
		<Notice tone="error">
			<p>{loadError}</p>
			<Button size="sm" icon="refresh" onclick={() => void refresh()}>Retry</Button>
		</Notice>
	{/if}

	<PageToolbar>
		{#snippet start()}
			<Tabs tabs={activityTabs} value={tab} onChange={selectTab} aria-label="Activity filter" showZeroBadges />
		{/snippet}
		{#snippet end()}
			<Tabs tabs={VIEW_TABS} value={view} onChange={selectView} aria-label="Activity view" />
		{/snippet}
	</PageToolbar>

	{#if !loaded}
		<LoadingState label="Loading game activity..." />
	{:else}
		<div class="grid">
			<div class="column">
				<RunningRail {sessions} {activities} {now} onStop={stopSession} />

				<Section title="Playtime" help="Time played per day">
					<div class="today">
						<span class="today-label">Today</span>
						<span class="today-value">{formatClock(todaySeconds)}</span>
						<span class="today-sub">
							{sessionsToday} {sessionsToday === 1 ? "session" : "sessions"} · {runningCount} running
						</span>
					</div>
					<HeatmapCard {daySessions} {now} />
				</Section>
			</div>

			<div class="column">
				<ActivityList
					{tab}
					{view}
					recent={recentList}
					{mostPlayed}
					{stale}
					{now}
					{trackingEnabled}
				/>
			</div>
		</div>
	{/if}
</div>

<style lang="scss">
	.manager {
		display: flex;
		flex-direction: column;
		gap: 20px;
		min-width: 0;
	}

	.grid {
		display: grid;
		grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
		gap: 22px;
		align-items: start;
	}

	.column {
		display: flex;
		flex-direction: column;
		gap: 22px;
		min-width: 0;
	}

	.today {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	.today-label {
		font-size: 0.7rem;
		letter-spacing: 1px;
		text-transform: uppercase;
		color: var(--text-dim);
		font-weight: 800;
	}

	.today-value {
		font-size: 2rem;
		font-weight: 900;
		letter-spacing: -1px;
		color: var(--text-main);
		line-height: 1;
	}

	.today-sub {
		font-size: 0.8rem;
		color: var(--text-muted);
		font-weight: 600;
	}

	@media (max-width: 980px) {
		.grid {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
