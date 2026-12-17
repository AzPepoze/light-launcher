import type { GroupChoices } from "@components/shared/listview/listTypes";

/** For filter groups whose options are fixed in the page, so they never ask for choices. */
export const FIXED_CHOICES: GroupChoices = {
	choicesLoaded: () => true,
	choicesLoading: () => false,
	choicesFailed: () => false,
	refreshChoices: () => undefined,
	searchChoices: () => undefined,
	choiceQuery: () => ""
};
