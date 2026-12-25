import { describe, expect, it } from "vitest";
import { buildRows, type TransferRow } from "../downloads/downloadGroups";
import type { DownloadItem, DownloadStatus, GameFile } from "../../lib/features/types";
import {
	activeDownloadOf,
	fileIdMatch,
	gameDownloadActions,
	mainButtonLabel
} from "./gameDownload";

function makeItem(overrides: Partial<DownloadItem>): DownloadItem {
	return {
		id: 1,
		gameId: 7,
		install: false,
		installDir: null,
		archiveExists: false,
		archivePath: "",
		url: "https://example.test/game.zip",
		filename: "game.zip",
		size: 100,
		bytesDone: 0,
		status: "downloading",
		error: null,
		speed: 0,
		eta: null,
		connections: 1,
		rateLimited: false,
		createdAt: "2026-01-01T00:00:00Z",
		finishedAt: null,
		activeConnections: 0,
		connectionLimit: 0,
		runReceived: 0,
		runStartedAt: null,
		host: "example.test",
		startedAt: null,
		segments: [],
		...overrides
	};
}

function makeFile(overrides: Partial<GameFile>): GameFile {
	return {
		id: 1,
		label: "Game",
		url: "https://example.test/game.zip",
		filename: "game.zip",
		size: 100,
		host: null,
		kind: "direct",
		platform: "windows",
		requiresAuth: false,
		group: "",
		resolvable: false,
		...overrides
	};
}

function rowOf(status: DownloadStatus, overrides: Partial<DownloadItem> = {}): TransferRow {
	return buildRows([makeItem({ status, ...overrides })], [])[0];
}

describe("activeDownloadOf", () => {
	it("returns the live download of the game", () => {
		const row = rowOf("downloading");
		expect(activeDownloadOf([row], 7)).toBe(row);
	});

	it("counts queued and paused downloads as live", () => {
		expect(activeDownloadOf([rowOf("queued")], 7)?.item.status).toBe("queued");
		expect(activeDownloadOf([rowOf("paused")], 7)?.item.status).toBe("paused");
	});

	it("counts a finished download whose install is running", () => {
		const item = makeItem({ id: 3, status: "done" });
		const install = {
			downloadId: 3,
			gameId: 7,
			title: "Sample Game",
			phase: "extracting" as const,
			done: 0,
			total: 100,
			progress: 0.5,
			speed: 0,
			eta: null,
			engine: null,
			state: "active" as const,
			error: null
		};
		const rows = buildRows([item], [install]);
		expect(activeDownloadOf(rows, 7)?.item.id).toBe(3);
	});

	it("ignores finished, failed and canceled downloads", () => {
		const rows = [rowOf("done"), rowOf("error"), rowOf("canceled")];
		expect(activeDownloadOf(rows, 7)).toBeNull();
	});

	it("ignores downloads of other games", () => {
		expect(activeDownloadOf([rowOf("downloading", { gameId: 8 })], 7)).toBeNull();
	});

	it("returns the newest live download when a game has several", () => {
		const older = rowOf("downloading", { id: 1, createdAt: "2026-01-01T00:00:00Z" });
		const newer = rowOf("paused", { id: 2, createdAt: "2026-02-01T00:00:00Z" });
		expect(activeDownloadOf([older, newer], 7)?.item.id).toBe(2);
	});

	it("returns null for an empty list", () => {
		expect(activeDownloadOf([], 7)).toBeNull();
	});
});

describe("fileIdMatch", () => {
	it("returns the id of the file with the same link", () => {
		const files = [makeFile({ id: 4, url: "https://example.test/a.zip" }), makeFile({ id: 5 })];
		expect(fileIdMatch(makeItem({ url: "https://example.test/game.zip" }), files)).toBe(5);
	});

	it("returns null when no file has the link", () => {
		expect(
			fileIdMatch(makeItem({ url: "https://example.test/other.zip" }), [makeFile({})])
		).toBeNull();
	});
});

describe("mainButtonLabel", () => {
	it("shows the percent while downloading", () => {
		const transfer = rowOf("downloading", { size: 100, bytesDone: 40 }).transfer;
		expect(mainButtonLabel(transfer)).toBe("Downloading 40%");
	});

	it("shows only the state word for queued and paused", () => {
		expect(mainButtonLabel(rowOf("queued").transfer)).toBe("Queued");
		expect(mainButtonLabel(rowOf("paused", { size: 100, bytesDone: 40 }).transfer)).toBe("Paused");
	});
});

describe("gameDownloadActions", () => {
	it("offers pause and cancel while downloading", () => {
		const labels = gameDownloadActions(rowOf("downloading")).map((item) => item.label);
		expect(labels).toEqual(["Pause", "Cancel"]);
	});

	it("offers resume and cancel while paused", () => {
		const labels = gameDownloadActions(rowOf("paused")).map((item) => item.label);
		expect(labels).toEqual(["Resume", "Cancel"]);
	});
});
