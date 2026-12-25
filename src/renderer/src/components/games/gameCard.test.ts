import { describe, expect, it } from "vitest";
import type { GameInfo, RunningSession } from "@shared";
import type { Game } from "../../lib/features/types";
import { cardFromGame, cardFromGameInfo, gameCardKey, type CardBadgeKind } from "./gameCard";
import type { LiveActivity } from "../../stores/gameActivityRules";

const IDLE: LiveActivity = { kind: "idle" };
const DOWNLOADING: LiveActivity = { kind: "downloading", percent: null };
const INSTALLING: LiveActivity = { kind: "installing", percent: null };
const PLAYING: LiveActivity = {
	kind: "playing",
	session: {
		pid: 1,
		gamePath: "/games/example.exe",
		gameName: "Example Game",
		startedAt: 0
	} as RunningSession
};

const GAME: Game = {
	id: 1,
	source: "example",
	url: "https://example.test/games/1",
	title: "Example Game",
	version: "1.2",
	developer: "Sample Studio",
	engine: null,
	tags: [],
	cover: null,
	coverLocal: null,
	screenshots: [],
	screenshotLocals: [],
	description: null,
	favorite: true,
	notes: null,
	installed: false,
	installedVersion: null,
	installDir: null,
	installSize: null,
	exePath: null,
	exeArgs: null,
	playtimeS: 0,
	lastPlayedAt: null,
	addedAt: "2026-01-01T00:00:00Z",
	updateAvailable: true,
	origin: "plugin",
	sourceKind: "plugin",
	folderPath: null,
	scanFolder: null,
	localConfig: null,
	pinned: false,
	filesProblem: null
};

const INSTALLED: Game = { ...GAME, installed: true, updateAvailable: false, favorite: false };

const LOCAL: Game = {
	...GAME,
	source: "manual",
	sourceKind: "local",
	installed: true,
	updateAvailable: false,
	favorite: false,
	exePath: "/games/local/run.exe",
	localConfig: { CustomIconPath: "/games/local/icon.png" } as Game["localConfig"]
};

const INFO: GameInfo = {
	name: "Scanned Game",
	path: "/games/scanned/game.exe",
	icon: "",
	config: { CustomIconPath: null } as unknown as GameInfo["config"],
	isRecent: false,
	isAutoScanned: true,
	folder: "/games/scanned",
	launchers: [],
	launcherCount: 2
};

function kinds(badges: { kind: CardBadgeKind }[]): CardBadgeKind[] {
	return badges.map((badge) => badge.kind);
}

describe("cardFromGame text", () => {
	it("shows the title, version and details when there is no card", () => {
		const model = cardFromGame(GAME, null, IDLE);
		expect(model.key).toBe("1");
		expect(model.title).toBe("Example Game");
		expect(model.subtitle).toBe("1.2");
		expect(model.details).toEqual(["Sample Studio"]);
	});

	it("reads the fields the card names", () => {
		const model = cardFromGame(GAME, { title: "developer", subtitle: "engine" }, IDLE);
		expect(model.title).toBe("Sample Studio");
		expect(model.subtitle).toBe("");
	});

	it("shows nothing for an unknown or non-text title or subtitle field", () => {
		const model = cardFromGame(GAME, { title: "nope", subtitle: "tags" }, IDLE);
		expect(model.title).toBe("");
		expect(model.subtitle).toBe("");
	});

	it("shows a numeric field as text", () => {
		expect(cardFromGame(GAME, { title: "id" }, IDLE).title).toBe("1");
	});

	it("keys the card by the game id", () => {
		expect(gameCardKey(GAME)).toBe("1");
	});

	it("leaves out missing details", () => {
		expect(cardFromGame({ ...GAME, developer: null, engine: null }, null, IDLE).details).toEqual(
			[]
		);
	});
});

describe("cardFromGame cover and icon", () => {
	it("uses the cover and no icon when the game has a remote cover", () => {
		const model = cardFromGame({ ...GAME, cover: "https://example.test/c.jpg" }, null, IDLE);
		expect(model.cover).toEqual({ id: 1, cover: "https://example.test/c.jpg", coverLocal: null });
		expect(model.iconPath).toBeNull();
	});

	it("uses a cached cover", () => {
		expect(cardFromGame({ ...GAME, coverLocal: "covers/1.jpg" }, null, IDLE).cover).toEqual({
			id: 1,
			cover: null,
			coverLocal: "covers/1.jpg"
		});
	});

	it("reads the executable icon for a local game with no cover", () => {
		const model = cardFromGame(LOCAL, null, IDLE);
		expect(model.cover).toBeNull();
		expect(model.iconPath).toBe("/games/local/run.exe");
		expect(model.customIconPath).toBe("/games/local/icon.png");
	});

	it("reads no icon for a plugin game with no cover", () => {
		const model = cardFromGame({ ...GAME, exePath: "/games/x.exe" }, null, IDLE);
		expect(model.cover).toBeNull();
		expect(model.iconPath).toBeNull();
	});

	it("reads no icon for a local game that has a cover", () => {
		const model = cardFromGame({ ...LOCAL, cover: "https://example.test/c.jpg" }, null, IDLE);
		expect(model.iconPath).toBeNull();
	});

	it("reads no icon for a local game without a known exe", () => {
		expect(cardFromGame({ ...LOCAL, exePath: null }, null, IDLE).iconPath).toBeNull();
	});
});

describe("cardFromGame badges", () => {
	it("shows update and favorite by default, with not installed for a library game", () => {
		expect(kinds(cardFromGame(GAME, null, IDLE).badges)).toEqual([
			"updateAvailable",
			"notInstalled",
			"favorite"
		]);
	});

	it("shows no badge for a normal installed game", () => {
		expect(cardFromGame(INSTALLED, null, IDLE).badges).toEqual([]);
	});

	it("never shows installed, even when a card asks for it", () => {
		expect(cardFromGame(INSTALLED, { badges: ["installed"] }, IDLE).badges).toEqual([]);
	});

	it("turns favorite and update off when the card does not name them", () => {
		expect(kinds(cardFromGame(GAME, { badges: [] }, IDLE).badges)).toEqual(["notInstalled"]);
	});

	it("shows the transfer in place of not installed", () => {
		expect(kinds(cardFromGame(GAME, null, DOWNLOADING).badges)).toEqual([
			"updateAvailable",
			"downloading",
			"favorite"
		]);
		expect(kinds(cardFromGame(GAME, null, INSTALLING).badges)).toContain("installing");
	});

	it("gives a browse result no not-installed badge", () => {
		expect(kinds(cardFromGame({ ...GAME, id: 0 }, null, IDLE).badges)).toEqual([
			"updateAvailable",
			"favorite"
		]);
	});

	it("puts favorite in the start corner and every other badge in the end corner", () => {
		const badges = cardFromGame(GAME, null, INSTALLING).badges;
		expect(badges.find((badge) => badge.kind === "favorite")?.corner).toBe("start");
		expect(
			badges.filter((badge) => badge.kind !== "favorite").every((badge) => badge.corner === "end")
		).toBe(true);
	});

	it("gives every badge its label, icon and tone", () => {
		const badges = cardFromGame(GAME, null, DOWNLOADING).badges;
		expect(badges).toEqual([
			{
				kind: "updateAvailable",
				label: "Update",
				icon: "system_update_alt",
				tone: "warning",
				corner: "end"
			},
			{
				kind: "downloading",
				label: "Downloading",
				icon: "downloading",
				tone: "warning",
				corner: "end"
			},
			{ kind: "favorite", label: "Favorite", icon: "favorite", tone: "danger", corner: "start" }
		]);
		const installing = cardFromGame(GAME, null, INSTALLING).badges.find(
			(badge) => badge.kind === "installing"
		);
		expect(installing).toEqual({
			kind: "installing",
			label: "Installing",
			icon: "progress_activity",
			tone: "warning",
			corner: "end"
		});
		const notInstalled = cardFromGame(
			{ ...GAME, favorite: false, updateAvailable: false },
			null,
			IDLE
		).badges;
		expect(notInstalled).toEqual([
			{
				kind: "notInstalled",
				label: "Not installed",
				icon: "download",
				tone: "success",
				corner: "end"
			}
		]);
	});

	it("shows playing as the running flag and a playing badge", () => {
		const model = cardFromGame(GAME, null, PLAYING);
		expect(model.running).toBe(true);
		expect(model.badges.map((badge) => badge.kind)).toContain("playing");
		expect(cardFromGame(GAME, null, IDLE).running).toBe(false);
	});
});

describe("cardFromGameInfo", () => {
	it("uses the game path as key and subtitle, with the exe icon and no badges", () => {
		const model = cardFromGameInfo(INFO, IDLE);
		expect(model).toEqual({
			key: "/games/scanned/game.exe",
			title: "Scanned Game",
			subtitle: "/games/scanned/game.exe",
			details: [],
			cover: null,
			iconPath: "/games/scanned/game.exe",
			customIconPath: null,
			running: false,
			badges: [],
			launcherCount: 2
		});
	});

	it("passes the custom icon and the running flag", () => {
		const info = {
			...INFO,
			config: { CustomIconPath: "/icons/a.png" } as unknown as GameInfo["config"]
		};
		const model = cardFromGameInfo(info, PLAYING);
		expect(model.customIconPath).toBe("/icons/a.png");
		expect(model.running).toBe(true);
	});

	it("has no icon path for a game with no path", () => {
		expect(cardFromGameInfo({ ...INFO, path: "" }, IDLE).iconPath).toBeNull();
	});
});
