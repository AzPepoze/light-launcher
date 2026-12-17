/** A group with more choices than this gets a search field, even when the group is not searchable. */
export const CHOICE_SEARCH_THRESHOLD = 8;

export interface FilterableChoice {
	value: string;
	label: string;
}

export interface ChoiceFilter<T> {
	/** The selected choices and the choices that match the query, in their original order. */
	choices: T[];
	/** True when a query is typed and no unselected choice matches it. */
	noMatches: boolean;
}

/** Whether a choice group shows its search field. */
export function showsChoiceSearch(optionCount: number, searchable: boolean): boolean {
	return searchable || optionCount > CHOICE_SEARCH_THRESHOLD;
}

/**
 * Filters loaded choices by label, ignoring case and spaces at the ends of the query.
 * Selected choices stay in the list even when they do not match, in their original order.
 */
export function filterChoices<T extends FilterableChoice>(
	choices: T[],
	query: string,
	isSelected: (value: string) => boolean
): ChoiceFilter<T> {
	const needle = query.trim().toLowerCase();
	const kept = choices.filter(
		(choice) => isSelected(choice.value) || labelMatches(choice.label, needle)
	);
	const unselectedMatches = choices.filter(
		(choice) => !isSelected(choice.value) && labelMatches(choice.label, needle)
	);
	return {
		choices: kept,
		noMatches: needle !== "" && unselectedMatches.length === 0
	};
}

function labelMatches(label: string, needle: string): boolean {
	return needle === "" || label.toLowerCase().includes(needle);
}
