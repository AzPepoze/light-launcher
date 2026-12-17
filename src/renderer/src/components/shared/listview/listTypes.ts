export type ListOrder = "asc" | "desc";

export type ListFilterValue = string | string[] | boolean;

export type ListValues = Record<string, ListFilterValue>;

/** The answers a filter group needs for plugin choices. Library and other pages implement them. */
export interface GroupChoices {
	choicesLoaded(groupId: string): boolean;
	choicesLoading(groupId: string): boolean;
	choicesFailed(groupId: string): boolean;
	refreshChoices(group: { id: string }): void;
	searchChoices(group: { id: string }, text: string): void;
	choiceQuery(groupId: string): string;
}
