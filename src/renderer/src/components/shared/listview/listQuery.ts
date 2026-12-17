import { type ListFilterValue, type ListOrder, type ListValues } from "./listTypes";

export interface ListSort<T> {
	value: string;
	compare: (a: T, b: T) => number;
}

export type GroupPredicate<T> = (item: T, selected: ListFilterValue) => boolean;

export interface ListSpec<T> {
	searchFields: (item: T) => string[];
	sorts: ListSort<T>[];
	groups: Record<string, GroupPredicate<T>>;
}

export interface ListQueryState {
	search: string;
	sort: string;
	order: ListOrder;
	values: ListValues;
}

/** True when a filter value narrows the list: a toggle on, a choice picked, or some values. */
export function isPicked(value: ListFilterValue | undefined): boolean {
	if (value === true) return true;
	if (typeof value === "string") return value !== "";
	return Array.isArray(value) && value.length > 0;
}

function pickedCountOf(value: ListFilterValue): number {
	if (Array.isArray(value)) return value.length;
	return isPicked(value) ? 1 : 0;
}

/** How many values are picked across every group. Each value in a multi-choice group counts once. */
export function activeValueCount(values: ListValues): number {
	return Object.values(values).reduce((count, value) => count + pickedCountOf(value), 0);
}

function matchesSearch<T>(item: T, search: string, fields: (item: T) => string[]): boolean {
	const needle = search.trim().toLowerCase();
	if (needle === "") return true;
	return fields(item).some((field) => field.toLowerCase().includes(needle));
}

function matchesGroups<T>(
	item: T,
	values: ListValues,
	groups: Record<string, GroupPredicate<T>>
): boolean {
	return Object.entries(groups).every(([id, predicate]) => {
		const value = values[id];
		if (value === undefined || !isPicked(value)) return true;
		return predicate(item, value);
	});
}

/** Sorts a copy. Ties keep their input order in both directions, because the sort is stable. */
function sortItems<T>(items: T[], sorts: ListSort<T>[], sortValue: string, order: ListOrder): T[] {
	const sort = sorts.find((candidate) => candidate.value === sortValue);
	if (!sort) return items;
	const direction = order === "desc" ? -1 : 1;
	return [...items].sort((a, b) => direction * sort.compare(a, b));
}

/** The items that match the search and every picked group, in the chosen order. */
export function applyListView<T>(items: T[], spec: ListSpec<T>, state: ListQueryState): T[] {
	const matched = items.filter(
		(item) =>
			matchesSearch(item, state.search, spec.searchFields) &&
			matchesGroups(item, state.values, spec.groups)
	);
	return sortItems(matched, spec.sorts, state.sort, state.order);
}
