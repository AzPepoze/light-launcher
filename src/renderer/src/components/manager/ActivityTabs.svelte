<script lang="ts">
	import { getDominantColor } from "@lib/dominantColor";
	import { GetImageBase64, GetExeIcon } from "@lib/api";
	import type { GameActivity } from "@shared";
	import type { Game } from "@lib/features/types";
	import ActivityRow from "./ActivityRow.svelte";
	import { findLibraryGame } from "../../features/library/activityMatch";
	import { openGameDetail } from "@stores/gameDetail.svelte";
	import Icon from "@components/shared/Icon.svelte";
	import Tabs from "@components/shared/Tabs.svelte";
	import TabPanel from "@components/shared/TabPanel.svelte";
	import { trackSlideDirection } from "@components/shared/slideDirection.svelte";
	import { tooltip } from "@components/shared/tooltip";
	import { formatDuration } from "@lib/features/format";
	import { STALE_HINT_TEXT } from "@shared/constants";

	export let recent: GameActivity[] = [];
	export let mostPlayed: GameActivity[] = [];
	export let stale: GameActivity[] = [];
	export let now: number = Date.now();
	export let trackingEnabled: boolean = true;
	export let games: Game[] = [];

	let mode: "tabs" | "scroll" = "tabs";
	let tab: "recent" | "played" | "stale" = "recent";

	function gameOf(activity: GameActivity): Game | null {
		return findLibraryGame(games, activity.gamePath);
	}
	function formatDate(ts:number){
		return new Intl.DateTimeFormat(undefined,{month:"short",day:"numeric",hour:"2-digit",minute:"2-digit"}).format(new Date(ts));
	}
	function totalSeconds(activity: GameActivity){
		const active = activity.activeSince ? Math.max(0, Math.floor((now - activity.activeSince)/1000)) : 0;
		return activity.totalPlaytimeSeconds + active;
	}
	function subtitleFor(activity: GameActivity, which:string){
		if(which==="stale"){
			return activity.lastPlayedAt ? `Last ${formatDate(activity.lastPlayedAt)}` : "Never played";
		}
		return formatDate(activity.lastPlayedAt);
	}

	let iconMap: Record<string,string> = {};
	let colorMap: Record<string,string> = {};

	$: all = [...recent, ...mostPlayed, ...stale];
	$: {
		for(const activity of all){
			const key=activity.gamePath;
			if(iconMap[key]!==undefined) continue;
			iconMap[key]="";
			loadIcon(activity);
		}
	}
	async function loadIcon(activity: GameActivity){
		try{
			let b64="";
			if(activity.customIconPath){ try{ b64=await GetImageBase64(activity.customIconPath);}catch{}}
			if(!b64){ try{ b64=await GetExeIcon(activity.gamePath);}catch{}}
			if(!b64) return;
			iconMap[activity.gamePath]=b64; iconMap={...iconMap};
			const rgb=await getDominantColor(b64);
			if(rgb){ colorMap[activity.gamePath]=`${rgb[0]},${rgb[1]},${rgb[2]}`; colorMap={...colorMap}; }
		}catch{}
	}

	type ActivityKey = "recent" | "played" | "stale";

	const ACTIVITY_KEYS: ActivityKey[] = ["recent", "played", "stale"];
	const ACTIVITY_LABELS: Record<ActivityKey, string> = {
		recent: "Recent",
		played: "Interest",
		stale: "Stale"
	};
	const ACTIVITY_HINTS: Partial<Record<ActivityKey, string>> = {
		stale: STALE_HINT_TEXT
	};

	const sections = ACTIVITY_KEYS.map((key) => ({ key, label: ACTIVITY_LABELS[key] }));

	$: sectionLists = { recent, played: mostPlayed, stale } as Record<ActivityKey, GameActivity[]>;
	$: list = sectionLists[tab];
	$: title = ACTIVITY_LABELS[tab];
	$: sub = subtitleOf(tab);

	function subtitleOf(key: ActivityKey): string {
		switch (key) {
			case "recent":
				return trackingEnabled ? "Last 7 days · sorted by last played" : "Tracking disabled";
			case "played":
				return "By total playtime";
			case "stale":
				return "Not played in 30+ days or never launched";
		}
	}

	function selectTab(id: string) {
		tab = id as ActivityKey;
	}

	$: activityTabs = ACTIVITY_KEYS.map((key) => ({
		id: key,
		label: ACTIVITY_LABELS[key],
		hint: ACTIVITY_HINTS[key],
		badge: key === "stale" ? stale.length : undefined
	}));
	const slide = trackSlideDirection(
		() => [...ACTIVITY_KEYS],
		() => tab
	);
</script>

<section class="panel">
	<div class="panel-head">
		<div>
			{#if mode==="tabs"}
				<h2>{title}</h2>
				<p>{sub}</p>
			{:else}
				<h2>Library Activity</h2>
				<p>{trackingEnabled ? "Recent · Interest · Stale" : "Tracking disabled"}</p>
			{/if}
		</div>
		<div class="head-controls">
			{#if mode==="tabs"}
				<Tabs tabs={activityTabs} value={tab} onChange={selectTab} aria-label="Activity sections" showZeroBadges />
			{/if}
			<div class="mode-switch" role="group" aria-label="View mode">
				<button class:active={mode==="tabs"} on:click={()=>mode="tabs"} use:tooltip={"Tabs view"} aria-label="Tabs view">
					<Icon name="tab" size={16} />
				</button>
				<button class:active={mode==="scroll"} on:click={()=>mode="scroll"} use:tooltip={"Scroll view"} aria-label="Scroll view">
					<Icon name="view_headline" size={16} />
				</button>
			</div>
		</div>
	</div>

	{#if mode==="tabs"}
		<TabPanel key={tab} direction={slide.direction}>
		{#if list.length>0}
			<div class="list">
				{#each list as activity (activity.gamePath)}
					<ActivityRow
						{activity}
						game={gameOf(activity)}
						icon={iconMap[activity.gamePath]}
						rgb={colorMap[activity.gamePath] || "255,255,255"}
						subtitle={subtitleFor(activity, tab)}
						durationText={formatDuration(totalSeconds(activity), "short")}
						onOpen={openGameDetail}
					/>
				{/each}
			</div>
		{:else}
			<div class="empty">
				<Icon name={tab==="stale" ? "history_toggle_off" : "history"} size={26} class="empty-icon" />
				<div><strong>No {title.toLowerCase()} games</strong><p>{tab==="stale" ? "All library games were played recently." : "Play some games to build history."}</p></div>
			</div>
		{/if}
		</TabPanel>
	{:else}
		<div class="scroll-sections">
			{#each sections as section}
				{@const items = sectionLists[section.key]}
				<div class="scroll-section">
					<div class="section-title">
						<span>{section.label}</span>
						<span class="count">{items.length}</span>
					</div>
					{#if items.length>0}
						<div class="section-list">
							{#each items as activity (activity.gamePath)}
								<ActivityRow
									{activity}
									game={gameOf(activity)}
									icon={iconMap[activity.gamePath]}
									rgb={colorMap[activity.gamePath] || "255,255,255"}
									subtitle={subtitleFor(activity, section.key)}
									durationText={formatDuration(totalSeconds(activity), "short")}
									compact
									onOpen={openGameDetail}
								/>
							{/each}
						</div>
					{:else}
						<div class="section-empty">Nothing here yet</div>
					{/if}
				</div>
			{/each}
		</div>
	{/if}
</section>

<style lang="scss">
	.panel{ display:flex; flex-direction:column; gap:16px; flex:1; min-height:0; }
	.panel-head{
		display:flex; align-items:flex-start; justify-content:space-between; gap:12px; flex-wrap:wrap; flex-shrink:0;
		h2{ margin:0; font-size:0.95rem; text-transform:uppercase; letter-spacing:0.8px; }
		p{ margin:4px 0 0; color:var(--text-muted); font-size:0.8rem; }
	}
	.head-controls{ display:flex; align-items:center; gap:10px; flex-wrap:wrap; }
	.mode-switch{
		display:flex; gap:2px; background:var(--bg-elevated); border:1px solid var(--glass-border); border-radius:var(--radius-md); padding:3px;
		button{
			border:0; background:transparent; color:var(--text-dim); cursor:pointer;
			padding:4px 8px; border-radius:var(--radius-sm); display:grid; place-items:center;
			&.active{ background:var(--accent-primary); color:var(--bg-base); }
		}
	}

	.list{ display:flex; flex-direction:column; gap:8px; flex:1; min-height:0; overflow-y:auto; padding-right:4px; }

	.scroll-sections{ display:flex; flex-direction:column; gap:16px; flex:1; min-height:0; overflow-y:auto; padding-right:4px; }
	.scroll-section{
		display:flex; flex-direction:column; gap:8px;
		.section-title{
			display:flex; align-items:center; justify-content:space-between;
			font-size:0.72rem; text-transform:uppercase; letter-spacing:1px; font-weight:800; color:var(--text-dim);
			.count{ background:var(--bg-elevated); border:1px solid var(--glass-border); border-radius:999px; padding:1px 8px; font-size:0.66rem; color:var(--text-muted); }
		}
		.section-list{
			display:flex; flex-direction:column; gap:6px;
			max-height: 220px; overflow-y: auto;
			padding-right: 4px;
		}
		.section-empty{
			font-size:0.75rem; color:var(--text-dim); border:1px dashed var(--glass-border); border-radius:var(--radius-md);
			padding:14px; text-align:center;
		}
	}

	.empty{
		display:flex; align-items:center; justify-content:center; gap:12px; min-height:120px;
		border:1px dashed var(--glass-border); border-radius:var(--radius-md); color:var(--text-muted); padding:16px;
		:global(.empty-icon){ color:var(--text-dim); } strong{ color:var(--text-main);} p{ margin:4px 0 0; font-size:0.8rem; }
	}
</style>
