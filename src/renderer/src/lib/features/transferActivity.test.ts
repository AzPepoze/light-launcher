import { describe, expect, it } from "vitest";
import type { DownloadItem, InstallProgress } from "./types";
import { transferActivities } from "./transferActivity";

function download(id: number, gameId: number | null, status: DownloadItem["status"]): DownloadItem {
	return {
		id,
		gameId,
		install: false,
		installDir: null,
		archiveExists: false,
		archivePath: "",
		url: "https://example.test/file",
		filename: "file.zip",
		size: 200,
		bytesDone: 50,
		status,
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
		host: "",
		startedAt: null,
		segments: []
	};
}

function install(
	downloadId: number,
	gameId: number,
	state: InstallProgress["state"]
): InstallProgress {
	return {
		downloadId,
		gameId,
		title: "Game",
		phase: "extracting",
		done: 0,
		total: 0,
		progress: 40,
		speed: 0,
		eta: null,
		engine: null,
		state,
		error: null
	};
}

describe("transferActivities", () => {
	it("marks a game whose download is moving as downloading, with its percent", () => {
		const activities = transferActivities([download(1, 10, "downloading")], []);
		expect(activities.get(10)).toEqual({ kind: "downloading", percent: 25 });
	});

	it("ignores paused, queued and finished downloads", () => {
		const items = [download(1, 10, "paused"), download(2, 11, "queued"), download(3, 12, "done")];
		expect(transferActivities(items, []).size).toBe(0);
	});

	it("ignores a download that is not tied to a game", () => {
		expect(transferActivities([download(1, null, "downloading")], []).size).toBe(0);
	});

	it("marks an active install as installing, and it wins over the download", () => {
		const activities = transferActivities(
			[download(1, 10, "downloading")],
			[install(1, 10, "active")]
		);
		expect(activities.get(10)).toEqual({ kind: "installing", percent: 40 });
	});

	it("ignores installs that are not active", () => {
		const activities = transferActivities([], [install(1, 10, "done"), install(2, 11, "error")]);
		expect(activities.size).toBe(0);
	});
});
