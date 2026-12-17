import type { GroupChoices, ListFilterValue, ListOrder, ListValues } from "@components/shared/listview/listTypes";
import type { ListViewFilters } from "@components/shared/listview/listViewState.svelte";
import type { SidebarGroup, SidebarGroupType, SidebarOption } from "./features/types";

export interface ChoiceOption {
	value: string;
	label: string;
}

/** Copies the four list fields, so a helper result never shares an object with the live view. */
export function filtersOf(state: ListViewFilters): ListViewFilters {
	return { search: state.search, sort: state.sort, order: state.order, values: { ...state.values } };
}

export function withValue(state: ListViewFilters, key: string, value: ListFilterValue): ListViewFilters {
	const current = filtersOf(state);
	const values: ListValues = { ...current.values, [key]: value };
	return { ...current, values };
}

export function withoutValues(state: ListViewFilters): ListViewFilters {
	return { ...filtersOf(state), values: {} };
}

export function withSort(state: ListViewFilters, sort: string): ListViewFilters {
	return { ...filtersOf(state), sort };
}

export function withOrder(state: ListViewFilters, order: ListOrder): ListViewFilters {
	return { ...filtersOf(state), order };
}

function optionOf(option: ChoiceOption): SidebarOption {
	return { value: option.value, label: option.label, icon: null, count: null };
}

/** A filter group whose options are known up front, not loaded from a source. */
export function staticGroup(
	type: SidebarGroupType,
	id: string,
	label: string,
	options: ChoiceOption[]
): SidebarGroup {
	return {
		type,
		id,
		label,
		placeholder: "",
		options: options.map(optionOf),
		dynamic: false,
		searchable: false,
		orderable: false,
		default: null
	};
}

/** Static groups never load choices, so every answer says there is nothing to wait for. */
export const STATIC_CHOICES: GroupChoices = {
	choicesLoaded: () => true,
	choicesLoading: () => false,
	choicesFailed: () => false,
	refreshChoices: () => undefined,
	searchChoices: () => undefined,
	choiceQuery: () => ""
};
