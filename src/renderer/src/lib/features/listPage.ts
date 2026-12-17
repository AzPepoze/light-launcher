import type { GroupChoices, ListFilterValue } from "../../components/shared/listview/listTypes";
import type { ListView, ListViewFilters } from "../../components/shared/listview/listViewState.svelte";

/** A page's groups are all static, so it has no remote choices to load or search. */
export const STATIC_CHOICES: GroupChoices = {
	choicesLoaded: () => true,
	choicesLoading: () => false,
	choicesFailed: () => false,
	refreshChoices: () => {},
	searchChoices: () => {},
	choiceQuery: () => ""
};

/** Writes some of the list view's fields and keeps the rest as they are. */
export function patchListView(view: ListView, patch: Partial<ListViewFilters>): void {
	view.update({
		search: view.search,
		sort: view.sort,
		order: view.order,
		values: view.values,
		...patch
	});
}

/** Writes one group's value into the list view. */
export function patchListValue(view: ListView, key: string, value: ListFilterValue): void {
	patchListView(view, { values: { ...view.values, [key]: value } });
}
