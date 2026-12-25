import type { SidebarGroup, SidebarOption } from "@lib/features/types";
import { type ListFilterValue, type ListValues } from "./listTypes";

export interface FilterChip {
	/** The values key the chip writes to. A toggle's option value, or a group id for the rest. */
	key: string;
	/** The one value the chip stands for. */
	value: string;
	groupLabel: string;
	label: string;
}

function optionLabel(options: SidebarOption[], value: string): string {
	return options.find((option) => option.value === value)?.label ?? value;
}

function chipOf(group: SidebarGroup, key: string, value: string): FilterChip {
	return { key, value, groupLabel: group.label, label: optionLabel(group.options, value) };
}

function pickedStrings(value: ListFilterValue | undefined): string[] {
	if (Array.isArray(value)) return value;
	if (typeof value === "string" && value !== "") return [value];
	return [];
}

function chipsOfGroup(group: SidebarGroup, values: ListValues): FilterChip[] {
	if (group.type === "toggles") {
		return group.options
			.filter((option) => values[option.value] === true)
			.map((option) => chipOf(group, option.value, option.value));
	}
	return pickedStrings(values[group.id]).map((value) => chipOf(group, group.id, value));
}

/** One chip per picked value, in group order. Sort and search are not filters, so they make no chips. */
export function filterChipsOf(groups: SidebarGroup[], values: ListValues): FilterChip[] {
	return groups
		.filter((group) => group.type !== "sort" && group.type !== "search")
		.flatMap((group) => chipsOfGroup(group, values));
}

/** The value a key takes after its chip is removed: the chip's value drops out, a toggle turns off. */
export function clearedChipValue(values: ListValues, chip: FilterChip): ListFilterValue {
	const current = values[chip.key];
	if (Array.isArray(current)) return current.filter((item) => item !== chip.value);
	if (typeof current === "boolean") return false;
	return "";
}
