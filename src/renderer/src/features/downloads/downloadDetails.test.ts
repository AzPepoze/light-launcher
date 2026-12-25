import { describe, expect, it } from "vitest";
import type { DownloadItem } from "../../lib/features/types";
import { downloadDetailParts, pieceTooltip } from "./downloadDetails";

const STARTED_AT = "2026-01-01T10:00:00";
const STARTED_MS = new Date(STARTED_AT).getTime();

function makeItem(overrides: Partial<DownloadItem> = {}): DownloadItem {
	return {
		id: 1,
		gameId: null,
		install: false,
		installDir: null,
		archiveExists: false,
		archivePath: "",
		url: "https://files.example.test/a.zip",
		filename: "a.zip",
		size: 1000,
		bytesDone: 500,
		status: "downloading",
		error: null,
		speed: 100,
		eta: 5,
		connections: 4,
		rateLimited: false,
		createdAt: "2026-01-01T00:00:00Z",
		finishedAt: null,
		activeConnections: 2,
		connectionLimit: 4,
		host: "files.example.test",
		startedAt: STARTED_AT,
		runReceived: 500,
		runStartedAt: STARTED_AT,
		segments: [],
		...overrides
	};
}

describe("downloadDetailParts", () => {
	it("lists connections, host, start time and average speed of a running download", () => {
		const now = STARTED_MS + 10_000;
		expect(downloadDetailParts(makeItem(), now)).toEqual([
			"2 of 4 connections",
			"files.example.test",
			`started ${new Date(STARTED_AT).toTimeString().slice(0, 5)}`,
			"avg 50 B/s"
		]);
	});

	it("says what the host allows when the limit is below the planned connections", () => {
		const item = makeItem({ connectionLimit: 2, activeConnections: 2, connections: 4 });
		expect(downloadDetailParts(item, STARTED_MS + 10_000)[0]).toBe(
			"2 of 2 connections (host allows 2)"
		);
	});

	it("says what the host allows when the limit is below 8 planned connections", () => {
		const item = makeItem({ connectionLimit: 4, activeConnections: 4, connections: 8 });
		expect(downloadDetailParts(item, STARTED_MS + 10_000)[0]).toContain("host allows 4");
	});

	it("averages only the bytes of this run", () => {
		const item = makeItem({ bytesDone: 3000, runReceived: 500 });
		expect(downloadDetailParts(item, STARTED_MS + 10_000)).toContain("avg 50 B/s");
	});

	it("adds speed limited when a total speed limit applies", () => {
		const parts = downloadDetailParts(makeItem({ rateLimited: true }), STARTED_MS + 10_000);
		expect(parts[parts.length - 1]).toBe("speed limited");
	});

	it("skips the average under one second of transfer", () => {
		const parts = downloadDetailParts(makeItem(), STARTED_MS + 500);
		expect(parts.some((part) => part.startsWith("avg"))).toBe(false);
	});

	it("skips the connection part when no limit is known", () => {
		const parts = downloadDetailParts(makeItem({ connectionLimit: 0 }), STARTED_MS + 10_000);
		expect(parts.some((part) => part.includes("connections"))).toBe(false);
	});

	it("skips the start time and average when the start time is missing or broken", () => {
		expect(
			downloadDetailParts(makeItem({ startedAt: null, runStartedAt: null }), STARTED_MS)
		).toEqual(["2 of 4 connections", "files.example.test"]);
		expect(
			downloadDetailParts(
				makeItem({ startedAt: "not a time", runStartedAt: "not a time" }),
				STARTED_MS
			)
		).toEqual(["2 of 4 connections", "files.example.test"]);
	});

	it("names the piece number and its bytes done of its size", () => {
		const MIB = 1024 * 1024;
		const text = pieceTooltip(2, { size: 600 * MIB, done: 420 * MIB });
		expect(text).toBe("Piece 3: 420 MB of 600 MB");
	});

	it("gives nothing for a download that is not running", () => {
		expect(downloadDetailParts(makeItem({ status: "paused" }), STARTED_MS + 10_000)).toEqual([]);
		expect(downloadDetailParts(makeItem({ status: "done" }), STARTED_MS + 10_000)).toEqual([]);
	});
});
