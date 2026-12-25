import type { KeyValueStorage } from "../../../lib/storage";
import { type ListFilterValue, type ListOrder, type ListValues } from "./listTypes";

export interface ListViewSnapshot {
	sort: string;
	order: ListOrder;
	values: ListValues;
	panelOpen: boolean;
}

const ORDERS: readonly ListOrder[] = ["asc", "desc"];

export function listViewKey(pageId: string): string {
	return `listview:${pageId}`;
}

export function readListView(
	storage: KeyValueStorage,
	pageId: string,
	defaults: ListViewSnapshot
): ListViewSnapshot {
	try {
		const raw = storage.getItem(listViewKey(pageId));
		return raw === null ? defaults : parseSnapshot(JSON.parse(raw), defaults);
	} catch {
		return defaults;
	}
}

export function writeListView(
	storage: KeyValueStorage,
	pageId: string,
	snapshot: ListViewSnapshot
): void {
	try {
		storage.setItem(listViewKey(pageId), JSON.stringify(snapshot));
	} catch {
		// Storage can be full or blocked; the view just is not remembered.
	}
}

function parseSnapshot(value: unknown, defaults: ListViewSnapshot): ListViewSnapshot {
	if (typeof value !== "object" || value === null) return defaults;
	const record = value as Record<string, unknown>;
	return {
		sort: typeof record.sort === "string" ? record.sort : defaults.sort,
		order: ORDERS.find((order) => order === record.order) ?? defaults.order,
		values: parseValues(record.values, defaults.values),
		panelOpen: typeof record.panelOpen === "boolean" ? record.panelOpen : defaults.panelOpen
	};
}

/** Keeps the saved values that have a valid shape, over the defaults for the rest. */
function parseValues(value: unknown, defaults: ListValues): ListValues {
	if (typeof value !== "object" || value === null) return { ...defaults };
	const saved = Object.entries(value as Record<string, unknown>).filter(([, item]) =>
		isFilterValue(item)
	);
	return { ...defaults, ...Object.fromEntries(saved) } as ListValues;
}

function isFilterValue(value: unknown): value is ListFilterValue {
	if (typeof value === "boolean" || typeof value === "string") return true;
	return Array.isArray(value) && value.every((item) => typeof item === "string");
}
