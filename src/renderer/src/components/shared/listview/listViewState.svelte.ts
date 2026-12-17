import { browserStorage, type KeyValueStorage } from "../../../lib/storage";
import { type ListOrder, type ListValues } from "./listTypes";
import { readListView, writeListView, type ListViewSnapshot } from "./listViewMemory";

export interface ListViewFilters {
	search: string;
	sort: string;
	order: ListOrder;
	values: ListValues;
}

/**
 * The state of one list page. Sort, direction, filter values and the panel stay after a restart.
 * The search text is kept only while the app runs, so every start opens with an empty search box.
 */
export class ListView {
	search = $state("");
	sort = $state("");
	order = $state<ListOrder>("asc");
	values = $state<ListValues>({});
	panelOpen = $state(false);

	private readonly pageId: string;
	private readonly storage: KeyValueStorage;

	constructor(pageId: string, defaults: ListViewSnapshot, storage: KeyValueStorage) {
		this.pageId = pageId;
		this.storage = storage;
		const saved = readListView(storage, pageId, defaults);
		this.sort = saved.sort;
		this.order = saved.order;
		this.values = saved.values;
		this.panelOpen = saved.panelOpen;
	}

	setSearch(text: string): void {
		this.search = text;
	}

	/** Replaces the search, sort, direction and values at once, and saves them. */
	update(next: ListViewFilters): void {
		this.search = next.search;
		this.sort = next.sort;
		this.order = next.order;
		this.values = next.values;
		this.save();
	}

	setPanelOpen(open: boolean): void {
		this.panelOpen = open;
		this.save();
	}

	private save(): void {
		writeListView(this.storage, this.pageId, {
			sort: this.sort,
			order: this.order,
			values: this.values,
			panelOpen: this.panelOpen
		});
	}
}

export function createListView(
	pageId: string,
	defaults: ListViewSnapshot,
	storage: KeyValueStorage = browserStorage()
): ListView {
	return new ListView(pageId, defaults, storage);
}
