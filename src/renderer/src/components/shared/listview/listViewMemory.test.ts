import { describe, expect, it } from "vitest";
import { listViewKey, readListView, writeListView, type ListViewSnapshot } from "./listViewMemory";
import type { KeyValueStorage } from "../../../lib/storage";

function fakeStorage(
	initial: Record<string, string> = {}
): KeyValueStorage & { data: Record<string, string> } {
	const data = { ...initial };
	return {
		data,
		getItem: (key) => (key in data ? data[key] : null),
		setItem: (key, value) => {
			data[key] = value;
		}
	};
}

const DEFAULTS: ListViewSnapshot = {
	sort: "added",
	order: "desc",
	values: { installed: false },
	panelOpen: false
};

describe("listViewMemory", () => {
	it("keys each page under its own name", () => {
		expect(listViewKey("library-games")).toBe("listview:library-games");
	});

	it("round trips sort, order, values and the panel", () => {
		const storage = fakeStorage();
		const saved: ListViewSnapshot = {
			sort: "title",
			order: "asc",
			values: { installed: true, tags: ["rpg"] },
			panelOpen: true
		};
		writeListView(storage, "library-games", saved);
		expect(readListView(storage, "library-games", DEFAULTS)).toEqual({
			...saved,
			values: { installed: true, tags: ["rpg"] }
		});
	});

	it("never stores the search text", () => {
		const storage = fakeStorage();
		writeListView(storage, "library-games", { ...DEFAULTS, values: { tags: ["rpg"] } });
		expect(storage.data["listview:library-games"]).not.toContain("search");
	});

	it("returns the defaults when nothing is saved", () => {
		expect(readListView(fakeStorage(), "library-games", DEFAULTS)).toEqual(DEFAULTS);
	});

	it("returns the defaults for broken JSON", () => {
		const storage = fakeStorage({ "listview:library-games": "{not json" });
		expect(readListView(storage, "library-games", DEFAULTS)).toEqual(DEFAULTS);
	});

	it("drops saved fields of the wrong type and keeps the defaults for them", () => {
		const storage = fakeStorage({
			"listview:library-games": JSON.stringify({
				sort: 4,
				order: "up",
				panelOpen: "yes",
				values: { installed: 1, tags: [2] }
			})
		});
		expect(readListView(storage, "library-games", DEFAULTS)).toEqual(DEFAULTS);
	});
});
