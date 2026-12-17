<script lang="ts">
	import { onMount } from "svelte";
	import Badge from "@components/shared/Badge.svelte";
	import Button from "@components/shared/Button.svelte";
	import EmptyState from "@components/shared/EmptyState.svelte";
	import Icon from "@components/shared/Icon.svelte";
	import IconButton from "@components/shared/IconButton.svelte";
	import PageHeader from "@components/shared/PageHeader.svelte";
	import { tooltip } from "@components/shared/tooltip";
	import ActiveFilterChips from "@components/shared/listview/ActiveFilterChips.svelte";
	import FilterPanel from "@components/shared/listview/FilterPanel.svelte";
	import ListToolbar from "@components/shared/listview/ListToolbar.svelte";
	import { activeValueCount, applyListView } from "@components/shared/listview/listQuery";
	import type { ListFilterValue } from "@components/shared/listview/listTypes";
	import { createListView } from "@components/shared/listview/listViewState.svelte";
	import { NOTIFICATIONS_LIST_TEXT } from "@lib/constants";
	import { STATIC_CHOICES, withOrder, withSort, withValue, withoutValues } from "@lib/listViewHelpers";
	import {
		groupByDay,
		notifications,
		relativeTime,
		type DayGroup,
		type NotificationType
	} from "@stores/notificationStore";
	import {
		NOTIFICATIONS_LIST_DEFAULTS,
		NOTIFICATIONS_PAGE_ID,
		NOTIFICATIONS_SORTS,
		notificationGroups,
		notificationsListSpec
	} from "./notificationsListSpec";

	const READ_DELAY_MS = 1_000;
	const CLOCK_REFRESH_MS = 30_000;

	const TYPE_ICONS: Record<NotificationType, string> = {
		error: "error",
		warning: "warning",
		success: "check_circle",
		info: "info"
	};

	const DAY_LABELS: Record<DayGroup, string> = {
		today: "Today",
		yesterday: "Yesterday",
		earlier: "Earlier"
	};

	const history = notifications.history;
	const unreadCount = notifications.unreadCount;
	const view = createListView(NOTIFICATIONS_PAGE_ID, NOTIFICATIONS_LIST_DEFAULTS);

	let now = $state(Date.now());

	const subtitle = $derived(pageSubtitle($history.length, $unreadCount));
	const groups = $derived(notificationGroups($history));
	const entries = $derived(applyListView($history, notificationsListSpec, view));
	const dayGroups = $derived(groupByDay(entries, now));
	const activeCount = $derived(activeValueCount(view.values));

	onMount(() => {
		const readTimer = setTimeout(() => notifications.markAllRead(), READ_DELAY_MS);
		const clockTimer = setInterval(() => (now = Date.now()), CLOCK_REFRESH_MS);
		return () => {
			clearTimeout(readTimer);
			clearInterval(clockTimer);
		};
	});

	function noticeWord(total: number): string {
		return total === 1 ? "notice" : "notices";
	}

	function pageSubtitle(total: number, unread: number): string {
		if (total === 0) return "No notifications yet";
		if (unread === 0) return `${total} ${noticeWord(total)}, all read`;
		return `${total} ${noticeWord(total)}, ${unread} unread`;
	}

	function setValue(key: string, value: ListFilterValue) {
		view.update(withValue(view, key, value));
	}

	function clearValues() {
		view.update(withoutValues(view));
	}

	function fullTime(time: number): string {
		return new Date(time).toLocaleString();
	}
</script>

<div class="notifications">
	<PageHeader title="Notifications" {subtitle} icon="notifications" />

	<ListToolbar
		search={view.search}
		searchPlaceholder={NOTIFICATIONS_LIST_TEXT.searchPlaceholder}
		onSearch={(text) => view.setSearch(text)}
		sorts={NOTIFICATIONS_SORTS}
		sort={view.sort}
		order={view.order}
		onSort={(sort) => view.update(withSort(view, sort))}
		onOrder={(order) => view.update(withOrder(view, order))}
		{activeCount}
		panelOpen={view.panelOpen}
		onTogglePanel={() => view.setPanelOpen(!view.panelOpen)}
	>
		{#snippet actions()}
			<Button
				size="sm"
				icon="done_all"
				disabled={$unreadCount === 0}
				onclick={() => notifications.markAllRead()}
			>
				Mark all read
			</Button>
			<Button
				size="sm"
				icon="delete_sweep"
				disabled={$history.length === 0}
				onclick={() => notifications.clearHistory()}
			>
				Clear all
			</Button>
		{/snippet}
	</ListToolbar>

	<ActiveFilterChips groups={groups} values={view.values} onValue={setValue} onClear={clearValues} />

	<div class="layout">
		<div class="main">
			{#if $history.length === 0}
				<EmptyState
					icon="notifications_off"
					title={NOTIFICATIONS_LIST_TEXT.emptyTitle}
					hint={NOTIFICATIONS_LIST_TEXT.emptyHint}
				/>
			{:else if entries.length === 0}
				<EmptyState
					icon="search_off"
					title={NOTIFICATIONS_LIST_TEXT.noMatchTitle}
					hint={NOTIFICATIONS_LIST_TEXT.noMatchHint}
				/>
			{:else}
				<div class="groups">
					{#each dayGroups as group (group.day)}
						<section class="group" aria-labelledby={`day-${group.day}`}>
							<h2 class="day" id={`day-${group.day}`}>{DAY_LABELS[group.day]}</h2>
							<ul>
								{#each group.entries as entry (entry.id)}
									<li class="row {entry.type}">
										<span class="type-icon">
											<Icon name={TYPE_ICONS[entry.type]} size={20} />
										</span>
										<div class="body">
											<p class="message">
												{entry.message}
												{#if entry.count > 1}<span class="count">x{entry.count}</span>{/if}
											</p>
											<div class="meta">
												<Badge>{entry.source ?? NOTIFICATIONS_LIST_TEXT.defaultCategory}</Badge>
												<span class="time" use:tooltip={fullTime(entry.time)}>
													{relativeTime(entry.time, now)}
												</span>
											</div>
											{#if entry.action}
												<div class="item-action">
													<Button size="sm" onclick={() => entry.action?.run()}>
														{entry.action.label}
													</Button>
												</div>
											{/if}
										</div>
										{#if !entry.read}
											<span class="unread-dot" role="img" aria-label="Unread"></span>
										{/if}
										<IconButton
											icon="close"
											label="Remove notification"
											size={32}
											tone="danger"
											onclick={() => notifications.remove(entry.id)}
										/>
									</li>
								{/each}
							</ul>
						</section>
					{/each}
				</div>
			{/if}
		</div>

		{#if view.panelOpen}
			<FilterPanel
				groups={groups}
				values={view.values}
				choices={STATIC_CHOICES}
				onValue={setValue}
				onClear={clearValues}
				onClose={() => view.setPanelOpen(false)}
			/>
		{/if}
	</div>
</div>

<style lang="scss">
	.notifications {
		max-width: 900px;
	}

	.layout {
		display: flex;
		align-items: flex-start;
		gap: 24px;
		margin-top: 20px;
	}

	.main {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 16px;
	}

	.groups {
		display: flex;
		flex-direction: column;
		gap: 24px;
	}

	.group {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.day {
		margin: 0;
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--text-muted);
		text-transform: uppercase;
		letter-spacing: 0.5px;
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.row {
		display: flex;
		align-items: flex-start;
		gap: 12px;
		padding: 12px 14px;
		border: 1px solid var(--glass-border);
		border-radius: var(--radius-md);
		background: var(--bg-surface);
		transition: border-color var(--transition-fast);

		&:hover {
			border-color: var(--glass-border-bright);
		}

		&.error .type-icon {
			color: var(--danger);
		}

		&.warning .type-icon {
			color: var(--warning);
		}

		&.success .type-icon {
			color: var(--success);
		}

		&.info .type-icon {
			color: var(--accent-primary);
		}
	}

	.type-icon {
		display: flex;
		padding-top: 1px;
	}

	.body {
		flex: 1;
		min-width: 0;
	}

	.message {
		margin: 0;
		color: var(--text-main);
		font-size: 0.9rem;
		line-height: 1.45;
		overflow-wrap: anywhere;
	}

	.count {
		margin-left: 6px;
		color: var(--text-muted);
		font-size: 0.8rem;
		font-weight: 700;
	}

	.meta {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 8px;
		margin-top: 6px;
	}

	.time {
		color: var(--text-muted);
		font-size: 0.75rem;
	}

	.item-action {
		margin-top: 10px;
	}

	.unread-dot {
		width: 8px;
		height: 8px;
		margin-top: 6px;
		border-radius: 50%;
		background: var(--accent-primary);
		flex-shrink: 0;
	}

	@media (prefers-reduced-motion: reduce) {
		.row {
			transition: none;
		}
	}
</style>
