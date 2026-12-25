import { describe, expect, it } from "vitest";
import type { DownloadItem, DownloadStatus, Game } from "../../lib/features/types";
import { gameOptions } from "./linkGame";
import {
	canPlay,
	fileTooltip,
	finishedStatus,
	isInstalled,
	isLinkedGame,
	isUnlinkedInstall,
	rowSubline
} from "./rowView";

function makeItem(overrides: Partial<DownloadItem> = {}): DownloadItem {
	return {
		id: 1,
		gameId: null,
		install: false,
		installDir: null,
		archiveExists: false,
		archivePath: "",
		url: "https://example.test/example.zip",
		filename: "example.zip",
		size: 2048,
		bytesDone: 2048,
		status: "done" as DownloadStatus,
		error: null,
		speed: 0,
		eta: null,
		connections: 0,
		rateLimited: false,
		createdAt: "2026-01-01T00:00:00Z",
		finishedAt: "2026-01-01T01:00:00Z",
		activeConnections: 0,
		connectionLimit: 0,
		runReceived: 0,
		runStartedAt: null,
		host: "",
		startedAt: null,
		segments: [],
		...overrides
	};
}

function makeGame(overrides: Partial<Game> = {}): Game {
	return {
		id: 5,
		title: "Example Game",
		installDir: "/games/example",
		exePath: "/games/example/run.exe",
		...overrides
	} as Game;
}

describe("isInstalled", () => {
	it("needs a finished download with an install folder", () => {
		expect(isInstalled(makeItem({ installDir: "/games/a" }))).toBe(true);
		expect(isInstalled(makeItem({ installDir: null }))).toBe(false);
		expect(isInstalled(makeItem({ status: "downloading", installDir: "/games/a" }))).toBe(false);
	});
});

describe("isUnlinkedInstall", () => {
	const installed = makeItem({ installDir: "/games/a" });

	it("is true when the install has no game", () => {
		expect(isUnlinkedInstall(installed, null)).toBe(true);
	});

	it("is true when the game has no folder", () => {
		expect(isUnlinkedInstall(installed, makeGame({ installDir: null }))).toBe(true);
	});

	it("is false when the game has a folder", () => {
		expect(isUnlinkedInstall(installed, makeGame())).toBe(false);
	});

	it("is false for a download that was never installed", () => {
		expect(isUnlinkedInstall(makeItem({ installDir: null }), null)).toBe(false);
	});
});

describe("canPlay", () => {
	it("needs a linked game with a launch file", () => {
		expect(canPlay(makeGame())).toBe(true);
		expect(canPlay(makeGame({ exePath: null }))).toBe(false);
		expect(canPlay(makeGame({ installDir: null }))).toBe(false);
		expect(canPlay(null)).toBe(false);
	});
});

describe("isLinkedGame", () => {
	it("is false without a game", () => {
		expect(isLinkedGame(null)).toBe(false);
	});
});

describe("finishedStatus", () => {
	it("says Installed only for an install", () => {
		expect(finishedStatus(makeItem({ installDir: "/games/a" }))).toBe("Installed");
		expect(finishedStatus(makeItem({ installDir: null }))).toBe("Downloaded");
	});
});

describe("rowSubline", () => {
	it("shows the file name and size under a game", () => {
		expect(rowSubline(makeItem(), makeGame())).toBe("example.zip · 2.0 KB");
	});

	it("shows only the size without a game", () => {
		expect(rowSubline(makeItem(), null)).toBe("2.0 KB");
	});
});

describe("fileTooltip", () => {
	it("breaks long file names and allows a wide bubble", () => {
		expect(fileTooltip("a.zip")).toEqual({
			text: "a.zip",
			maxWidth: "480px",
			wordBreak: "break-all"
		});
	});
});

describe("gameOptions", () => {
	it("sorts games by title and keeps the id as the value", () => {
		const options = gameOptions([
			makeGame({ id: 2, title: "Zeta" }),
			makeGame({ id: 1, title: "Alpha" })
		]);
		expect(options).toEqual([
			{ value: "1", label: "Alpha" },
			{ value: "2", label: "Zeta" }
		]);
	});
});
