<script lang="ts">
	import Button from "@components/shared/Button.svelte";
	import ChoiceRow from "@components/shared/ChoiceRow.svelte";
	import Dropdown from "@components/shared/Dropdown.svelte";
	import IconButton from "@components/shared/IconButton.svelte";
	import LoadingState from "@components/shared/LoadingState.svelte";
	import SearchInput from "@components/shared/SearchInput.svelte";
	import { untrack } from "svelte";
	import type { SidebarGroup } from "@lib/features/types";
	import { FILTER_TEXT } from "@lib/constants";
	import { filterChoices, showsChoiceSearch } from "./choiceFilter";
	import type { GroupChoices, ListFilterValue, ListValues } from "./listTypes";

	let {
		group,
		values,
		choices,
		emptyTexts = {},
		onValue
	}: {
		group: SidebarGroup;
		values: ListValues;
		choices: GroupChoices;
		/** Text for a group with no options, by group id. Other groups get the default text. */
		emptyTexts?: Record<string, string>;
		onValue: (key: string, value: ListFilterValue) => void;
	} = $props();

	const ANY_OPTION = { value: "", label: FILTER_TEXT.any };

	/** Text typed into a local group's search. Dynamic groups search remotely instead. */
	let localQuery = $state("");
	const remoteQuery = $derived(choices.choiceQuery(group.id));
	const query = $derived(group.dynamic ? remoteQuery : localQuery);
	const showSearch = $derived(showsChoiceSearch(group.options.length, group.searchable));
	/** Local groups filter the loaded options. Dynamic groups already sent the query to the source. */
	const view = $derived(
		group.dynamic
			? {
					choices: filterChoices(group.options, "", (value) => isChosen(group.id, value)).choices,
					noMatches: remoteQuery.trim() !== "" && group.options.length === 0
				}
			: filterChoices(group.options, localQuery, (value) => isChosen(group.id, value))
	);

	const selectedValue = $derived(selectValue(group.id));
	/** A saved choice whose option is gone. Dynamic groups wait until their choices have loaded. */
	const selectIsGone = $derived(
		group.type === "select" &&
			(!group.dynamic || choices.choicesLoaded(group.id)) &&
			selectedValue !== "" &&
			!group.options.some((option) => option.value === selectedValue)
	);

	$effect(() => {
		if (selectIsGone) untrack(() => onValue(group.id, ""));
	});

	function typed(text: string) {
		if (group.dynamic) choices.searchChoices(group, text);
		else localQuery = text;
	}

	function selectValue(id: string): string {
		const current = values[id];
		return typeof current === "string" ? current : "";
	}

	function isChosen(id: string, value: string): boolean {
		const current = values[id];
		if (Array.isArray(current)) return current.includes(value);
		return current === value && value !== "";
	}

	function isOn(id: string): boolean {
		return values[id] === true;
	}

	function pickSingle(value: string) {
		onValue(group.id, values[group.id] === value ? "" : value);
	}

	function pickMulti(value: string) {
		const current = values[group.id];
		const selected = Array.isArray(current) ? current : [];
		const next = selected.includes(value)
			? selected.filter((item) => item !== value)
			: [...selected, value];
		onValue(group.id, next);
	}

	function pick(value: string) {
		if (group.type === "single") pickSingle(value);
		else pickMulti(value);
	}

	function emptyText(): string {
		return emptyTexts[group.id] ?? (group.dynamic ? FILTER_TEXT.noChoices : FILTER_TEXT.noneDeclared);
	}
</script>

{#snippet heading()}
	<div class="heading">
		<span class="label">{group.label}</span>
		{#if group.dynamic && choices.choicesLoaded(group.id)}
			<IconButton
				icon="refresh"
				size={32}
				label={FILTER_TEXT.refreshChoices}
				disabled={choices.choicesLoading(group.id)}
				onclick={() => choices.refreshChoices(group)}
			/>
		{/if}
	</div>
{/snippet}

{#if group.dynamic && !choices.choicesLoaded(group.id)}
	<div class="group">
		{@render heading()}
		{#if choices.choicesFailed(group.id)}
			<Button size="sm" icon="sync" onclick={() => choices.refreshChoices(group)}>{FILTER_TEXT.retry}</Button>
		{:else}
			<LoadingState label={FILTER_TEXT.loadingChoices} />
		{/if}
	</div>
{:else if group.type === "toggles"}
	<div class="group" role="group" aria-label={group.label}>
		{@render heading()}
		<div class="choices">
			{#each group.options as option (option.value)}
				<ChoiceRow selected={isOn(option.value)} onToggle={() => onValue(option.value, !isOn(option.value))}>
					{option.label}
				</ChoiceRow>
			{/each}
		</div>
	</div>
{:else if group.type === "select"}
	<div class="group">
		{@render heading()}
		<Dropdown
			aria-label={group.label}
			options={[ANY_OPTION, ...group.options]}
			value={selectIsGone ? ANY_OPTION.value : selectedValue}
			placeholder={ANY_OPTION.label}
			searchable={group.searchable}
			onChange={(value) => onValue(group.id, value)}
		/>
	</div>
{:else if group.type === "multi" || group.type === "single"}
	<div class="group" role="group" aria-label={group.label}>
		{@render heading()}
		{#if showSearch}
			<SearchInput
				label="{FILTER_TEXT.searchLabel} {group.label.toLowerCase()}"
				placeholder="{FILTER_TEXT.searchLabel} {group.label.toLowerCase()}"
				value={query}
				oninput={typed}
				size="sm"
			/>
		{/if}
		{#if group.options.length === 0 && query === ""}
			<p class="muted">{emptyText()}</p>
		{:else}
			<div class="choices">
				{#each view.choices as option (option.value)}
					<ChoiceRow
						selected={isChosen(group.id, option.value)}
						onToggle={() => pick(option.value)}
						icon={option.icon}
						count={option.count}
					>
						{option.label}
					</ChoiceRow>
				{/each}
			</div>
			{#if view.noMatches}
				<p class="muted">{FILTER_TEXT.noMatches}</p>
			{/if}
		{/if}
	</div>
{/if}

<style lang="scss">
	/* 8px between each group label and its controls. */
	.group {
		display: flex;
		flex-direction: column;
		gap: 8px;
		margin: 0;
		padding: 0;
		border: none;
		min-width: 0;
	}

	.heading {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}

	.label {
		padding: 0;
		color: var(--text-muted);
		font-size: 0.8125rem;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}

	.choices {
		display: flex;
		flex-direction: column;
		gap: 4px;
		max-height: 240px;
		overflow-y: auto;
		/* Keeps the scrollbar beside the counts instead of on top of them. */
		scrollbar-gutter: stable;
		padding-right: 10px;
	}

	.muted {
		margin: 0;
		color: var(--text-muted);
		font-size: 0.875rem;
	}
</style>
