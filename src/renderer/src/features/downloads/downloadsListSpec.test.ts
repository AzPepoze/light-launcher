import { describe, expect, it } from "vitest";
import type { DownloadItem } from "../../lib/features/types";
import { fromDownload } from "../../lib/features/transfer";
import type { RowGroup, TransferRow } from "./downloadGroups";
import {
	DOWNLOADS_LIST_SPEC,
	STATE_GROUP,
	SORT_ADDED,
	SORT_NAME,
	SORT_SIZE,
	downloadRowsOf
} from "./downloadsListSpec";

function sampleItem(overrides: Partial<DownloadItem>): DownloadItem {
	return {
		id: 1,
		gameId: null,
		url: "https://example.invalid/file.zip",
		filename: "file.zip",
		size: 100,
		bytesDone: 0,
		status: "queued",
		error: null,
		speed: 0,
		eta: null,
		connections: 0,
		rateLimited: false,
		createdAt: "2026-01-01T00:00:00Z",
		finishedAt: null,
		activeConnections: 0,
		connectionLimit: 0,
		host: "example.invalid",
		install: false,
		installDir: null,
		archiveExists: false,
		archivePath: "",
		startedAt: null,
		runReceived: 0,
		runStartedAt: null,
		segments: [],
		...overrides
	};
}

function sampleRow(
	overrides: Partial<DownloadItem>,
	group: RowGroup,
	gameTitle: string | null = null
): TransferRow {
	const item = sampleItem(overrides);
	return { item, install: null, transfer: fromDownload(item), gameTitle, group };
}

const ROWS: TransferRow[] = [
	sampleRow({ id: 1, filename: "b.zip", size: 300, createdAt: "2026-01-01T00:00:00Z" }, "queued"),
	sampleRow(
		{ id: 2, filename: "a.zip", size: 900, createdAt: "2026-01-03T00:00:00Z" },
		"finished",
		"Zeta Game"
	),
	sampleRow(
		{ id: 3, filename: "c.zip", size: 100, createdAt: "2026-01-02T00:00:00Z" },
		"failed",
		"Alpha Game"
	)
];

function stateWith(
	values: Record<string, string[]>,
	sort = SORT_ADDED,
	order: "asc" | "desc" = "desc"
) {
	return { search: "", sort, order, values };
}

function idsOf(rows: TransferRow[]): number[] {
	return rows.map((row) => row.item.id);
}

describe("downloadRowsOf", () => {
	it("sorts by added date, newest first by default", () => {
		expect(idsOf(downloadRowsOf(ROWS, stateWith({})))).toEqual([2, 3, 1]);
	});

	it("sorts by the shown name: the game title, or the file name without one", () => {
		expect(idsOf(downloadRowsOf(ROWS, stateWith({}, SORT_NAME, "asc")))).toEqual([3, 1, 2]);
	});

	it("sorts by size, biggest first", () => {
		expect(idsOf(downloadRowsOf(ROWS, stateWith({}, SORT_SIZE, "desc")))).toEqual([2, 1, 3]);
	});

	it("keeps the rows whose state is one of the picked values", () => {
		expect(idsOf(downloadRowsOf(ROWS, stateWith({ [STATE_GROUP]: ["failed", "queued"] })))).toEqual(
			[3, 1]
		);
	});

	it("shows every row when no state is picked", () => {
		expect(downloadRowsOf(ROWS, stateWith({})).length).toBe(ROWS.length);
	});

	it("searches the game title and the file name, ignoring case", () => {
		const byTitle = { ...stateWith({}), search: "zeta" };
		const byFile = { ...stateWith({}), search: "C.ZIP" };
		expect(idsOf(downloadRowsOf(ROWS, byTitle))).toEqual([2]);
		expect(idsOf(downloadRowsOf(ROWS, byFile))).toEqual([3]);
	});
});

describe("DOWNLOADS_LIST_SPEC", () => {
	it("defines the Added, Name and Size sorts", () => {
		expect(DOWNLOADS_LIST_SPEC.sorts.map((sort) => sort.value)).toEqual([
			SORT_ADDED,
			SORT_NAME,
			SORT_SIZE
		]);
	});
});
