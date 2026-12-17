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
	import { ACTIVITY_LIST_TEXT } from "@lib/constants";
	import { FIXED_CHOICES } from "@lib/listChoices";
	import ListToolbar from "@components/shared/listview/ListToolbar.svelte";
	import FilterPanel from "@components/shared/listview/FilterPanel.svelte";
	import ActiveFilterChips from "@components/shared/listview/ActiveFilterChips.svelte";
	import { createListView, type ListViewFilters } from "@components/shared/listview/listViewState.svelte";
	import { activeValueCount, applyListView } from "@components/shared/listview/listQuery";
	import type { ListFilterValue } from "@components/shared/listview/listTypes";
	import {
		ACTIVITY_ENGINE_GROUP,
		ACTIVITY_VIEW_DEFAULTS,
		activityGroups,
		activitySortOptions,
		activitySpec,
		defaultActivityOrder,
		engineNamesOf,
		totalSecondsOf,
		withSortText,
		type ActivityEntry
	} from "./activityListSpec";

	export let recent: GameActivity[] = [];
	export let mostPlayed: GameActivity[] = [];
	export let stale: GameActivity[] = [];
	export let now: number = Date.now();
	export let trackingEnabled: boolean = true;
	export let games: Game[] = [];

	let mode: "tabs" | "scroll" = "tabs";
	let tab: "recent" | "played" | "stale" = "recent";

	/** The search, sort, direction, engine values and panel of the Activity lists. Shared by the tabs. */
	const view = createListView("activity", ACTIVITY_VIEW_DEFAULTS);

	function gameOf(activity: GameActivity): Game | null {
		return findLibraryGame(games, activity.gamePath);
	}
	function engineOf(activity: GameActivity): string {
		return gameOf(activity)?.engine ?? "";
	}
	function entriesOf(list: GameActivity[]): ActivityEntry[] {
		return list.map((activity) => ({ activity, engine: engineOf(activity) }));
	}
	function visibleOf(list: GameActivity[]): ActivityEntry[] {
		return applyListView(entriesOf(list), activitySpec(now), view);
	}
	function engineNames(): string[] {
		return engineNamesOf(entriesOf(all));
	}
	const hasFilters = $derived(engineNames().length > 0);
	function formatDate(ts:number){
		return new Intl.DateTimeFormat(undefined,{month:"short",day:"numeric",hour:"2-digit",minute:"2-digit"}).format(new Date(ts));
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

	function subtitleOf(key: ActivityKey): string {
		switch (key) {
			case "recent":
				return trackingEnabled ? withSortText("Last 7 days", view.sort) : "Tracking disabled";
			case "played":
				return withSortText("By total playtime", view.sort);
			case "stale":
				return withSortText("Not played in 30+ days or never launched", view.sort);
		}
	}

	function listFilters(): ListViewFilters {
		return { search: view.search, sort: view.sort, order: view.order, values: view.values };
	}

	function setSearch(text: string) {
		view.setSearch(text);
	}

	function setSort(sort: string) {
		view.update({ ...listFilters(), sort, order: defaultActivityOrder(sort) });
	}

	function setOrder(order: "asc" | "desc") {
		view.update({ ...listFilters(), order });
	}

	function setValue(key: string, value: ListFilterValue) {
		view.update({ ...listFilters(), values: { ...view.values, [key]: value } });
	}

	function clearFilters() {
		view.update({ ...listFilters(), search: "", values: {} });
	}

	function togglePanel() {
		view.setPanelOpen(!view.panelOpen);
	}

	function selectTab(id: string) {
		tab = id as ActivityKey;
	}

	const SORT_OPTIONS = activitySortOptions();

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
				<p>{subtitleOf(tab)}</p>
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

	<ListToolbar
		search={view.search}
		searchPlaceholder={ACTIVITY_LIST_TEXT.searchPlaceholder}
		onSearch={setSearch}
		sorts={SORT_OPTIONS}
		sort={view.sort}
		order={view.order}
		onSort={setSort}
		onOrder={setOrder}
		activeCount={activeValueCount(view.values)}
		showFilters={hasFilters}
		panelOpen={view.panelOpen}
		onTogglePanel={togglePanel}
	/>
	{#if hasFilters}
		<ActiveFilterChips groups={activityGroups(engineNames())} values={view.values} onValue={setValue} onClear={clearFilters} />
	{/if}

	<div class="panel-body">
		<div class="panel-main">
			{#if mode==="tabs"}
				<TabPanel key={tab} direction={slide.direction}>
				{#if visibleOf(list).length>0}
					<div class="list">
						{#each visibleOf(list) as entry (entry.activity.gamePath)}
							<ActivityRow
								activity={entry.activity}
								game={gameOf(entry.activity)}
								icon={iconMap[entry.activity.gamePath]}
								rgb={colorMap[entry.activity.gamePath] || "255,255,255"}
								subtitle={subtitleFor(entry.activity, tab)}
								durationText={formatDuration(totalSecondsOf(entry.activity, now), "short")}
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
						<div class="scroll-section">
							<div class="section-title">
								<span>{section.label}</span>
								<span class="count">{visibleOf(sectionLists[section.key]).length}</span>
							</div>
							{#if visibleOf(sectionLists[section.key]).length>0}
								<div class="section-list">
									{#each visibleOf(sectionLists[section.key]) as entry (entry.activity.gamePath)}
										<ActivityRow
											activity={entry.activity}
											game={gameOf(entry.activity)}
											icon={iconMap[entry.activity.gamePath]}
											rgb={colorMap[entry.activity.gamePath] || "255,255,255"}
											subtitle={subtitleFor(entry.activity, section.key)}
											durationText={formatDuration(totalSecondsOf(entry.activity, now), "short")}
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
		</div>

		{#if hasFilters && view.panelOpen}
			<FilterPanel
				groups={activityGroups(engineNames())}
				values={view.values}
				choices={FIXED_CHOICES}
				emptyTexts={{ [ACTIVITY_ENGINE_GROUP]: ACTIVITY_LIST_TEXT.noEngines }}
				onValue={setValue}
				onClear={clearFilters}
				onClose={togglePanel}
			/>
		{/if}
	</div>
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

	.panel-body{ display:flex; gap:0; flex:1; min-height:0; }
	.panel-main{ display:flex; flex-direction:column; flex:1; min-width:0; min-height:0; }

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
