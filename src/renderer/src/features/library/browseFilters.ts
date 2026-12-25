import type { BrowseFilterValue, BrowseQuery, SidebarGroup } from "../../lib/features/types";

/** The host caps a browse page at 100; 60 fills a wide grid without a huge answer. */
const BROWSE_PAGE_SIZE = 60;

export interface BrowseFilters {
	/** The search group's text. */
	query: string;
	/** Values sent under the plugin's filter keys. */
	values: Record<string, BrowseFilterValue>;
	sort: string;
	order: "asc" | "desc";
}

/** The sort a sort group starts with: its declared default, else its first option. */
export function initialSortOf(groups: SidebarGroup[]): Pick<BrowseFilters, "sort" | "order"> {
	const sortGroup = groups.find((group) => group.type === "sort");
	return {
		sort: sortGroup?.default?.value || sortGroup?.options[0]?.value || "",
		order: sortGroup?.default?.order ?? "asc"
	};
}

/** Keeps the sort when the groups offer it. Otherwise it takes the groups' starting sort and order. */
export function fitSort(filters: BrowseFilters, groups: SidebarGroup[]): BrowseFilters {
	const offered = groups.some(
		(group) =>
			group.type === "sort" && group.options.some((option) => option.value === filters.sort)
	);
	return offered ? filters : { ...filters, ...initialSortOf(groups) };
}

/** Starts empty, except a sort group's declared default. Toggle options start off. */
export function initialBrowseFilters(groups: SidebarGroup[]): BrowseFilters {
	const values: Record<string, BrowseFilterValue> = {};
	for (const group of groups) {
		if (group.type === "toggles") {
			for (const option of group.options) values[option.value] = false;
		} else if (group.type === "select" || group.type === "single") {
			values[group.id] = "";
		} else if (group.type === "multi") {
			values[group.id] = [];
		}
	}
	return { query: "", values, ...initialSortOf(groups) };
}

export function setBrowseValue(
	filters: BrowseFilters,
	id: string,
	value: BrowseFilterValue
): BrowseFilters {
	return { ...filters, values: { ...filters.values, [id]: value } };
}

export function setBrowseQuery(filters: BrowseFilters, query: string): BrowseFilters {
	return { ...filters, query };
}

export function setToggle(filters: BrowseFilters, id: string, on: boolean): BrowseFilters {
	return setBrowseValue(filters, id, on);
}

export function setSelect(filters: BrowseFilters, id: string, value: string): BrowseFilters {
	return setBrowseValue(filters, id, value);
}

export function setMulti(filters: BrowseFilters, id: string, values: string[]): BrowseFilters {
	return setBrowseValue(filters, id, [...values]);
}

export function setSort(filters: BrowseFilters, sort: string): BrowseFilters {
	return { ...filters, sort };
}

export function setOrder(filters: BrowseFilters, order: "asc" | "desc"): BrowseFilters {
	return { ...filters, order };
}

/** Sends only the values that narrow the list; empty ones fall back to the source's own default. */
export function browseQuery(source: string, filters: BrowseFilters, cursor = ""): BrowseQuery {
	const active: Record<string, BrowseFilterValue> = {};
	for (const [id, value] of Object.entries(filters.values)) {
		if (value === true) active[id] = true;
		else if (typeof value === "string" && value !== "") active[id] = value;
		else if (Array.isArray(value) && value.length > 0) active[id] = [...value];
	}
	return {
		source,
		query: filters.query.trim(),
		filters: active,
		sort: filters.sort,
		order: filters.sort ? filters.order : "",
		cursor,
		limit: BROWSE_PAGE_SIZE
	};
}

export function hasBrowseFilters(filters: BrowseFilters): boolean {
	if (filters.query.trim() !== "") return true;
	return Object.values(filters.values).some(
		(value) =>
			value === true ||
			(typeof value === "string" && value !== "") ||
			(Array.isArray(value) && value.length > 0)
	);
}
