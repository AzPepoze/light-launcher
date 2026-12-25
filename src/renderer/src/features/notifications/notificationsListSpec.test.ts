import { describe, expect, it } from "vitest";
import { applyListView, type ListQueryState } from "../../components/shared/listview/listQuery";
import type { NotificationEntry } from "@stores/notificationStore";
import { categoryOf, notificationGroups, notificationsListSpec } from "./notificationsListSpec";

function entry(overrides: Partial<NotificationEntry>): NotificationEntry {
	return {
		id: 1,
		message: "Saved",
		type: "info",
		time: 1_000,
		count: 1,
		read: false,
		...overrides
	};
}

const HISTORY: NotificationEntry[] = [
	entry({
		id: 1,
		message: "Download failed",
		type: "error",
		time: 3_000,
		read: false,
		source: "Downloads"
	}),
	entry({ id: 2, message: "Plugin ready", type: "info", time: 2_000, read: true }),
	entry({
		id: 3,
		message: "Update failed",
		type: "error",
		time: 1_000,
		read: true,
		source: "Updates"
	}),
	entry({ id: 4, message: "Saved download", type: "success", time: 4_000, read: false })
];

const NONE: ListQueryState = { search: "", sort: "date", order: "desc", values: {} };

function ids(state: Partial<ListQueryState>): number[] {
	return applyListView(HISTORY, notificationsListSpec, { ...NONE, ...state }).map(
		(item) => item.id
	);
}

describe("notifications search", () => {
	it("matches the message text without case", () => {
		expect(ids({ search: "DOWNLOAD" })).toEqual([4, 1]);
	});

	it("ignores spaces at the ends of the query", () => {
		expect(ids({ search: "  plugin  " })).toEqual([2]);
	});
});

describe("notifications date sort", () => {
	it("puts the newest first by default", () => {
		expect(ids({})).toEqual([4, 1, 2, 3]);
	});

	it("puts the oldest first when the direction is asc", () => {
		expect(ids({ order: "asc" })).toEqual([3, 2, 1, 4]);
	});
});

describe("notifications read group", () => {
	it("shows every notice for All", () => {
		expect(ids({ values: { read: "all" } })).toEqual([4, 1, 2, 3]);
	});

	it("shows only unread notices for Unread", () => {
		expect(ids({ values: { read: "unread" } })).toEqual([4, 1]);
	});
});

describe("notifications level group", () => {
	it("keeps a notice whose level is any of the picked levels", () => {
		expect(ids({ values: { level: ["error", "success"] } })).toEqual([4, 1, 3]);
	});
});

describe("notifications category group", () => {
	it("uses the launcher when a notice has no source", () => {
		expect(categoryOf(entry({ source: undefined }))).toBe("Launcher");
	});

	it("keeps the notices of the picked categories", () => {
		expect(ids({ values: { category: ["Updates"] } })).toEqual([3]);
	});

	it("lists each category once, with the launcher for notices without a source", () => {
		const groups = notificationGroups(HISTORY);
		const category = groups.find((group) => group.id === "category");
		expect(category?.options.map((option) => option.value)).toEqual([
			"Downloads",
			"Launcher",
			"Updates"
		]);
	});
});

describe("notifications groups combine", () => {
	it("applies the read and level groups together", () => {
		expect(ids({ values: { read: "unread", level: ["error"] } })).toEqual([1]);
	});
});
