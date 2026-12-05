import { describe, expect, it } from "vitest";
import type { GameInfo } from "@shared";
import type { HomeFolderGroup } from "./scanGroups";
import {
	FOLDER_HEADER_PX,
	FOLDER_SCAN_HEADER_PX,
	LOADING_FOLDER_CARDS,
	LOADING_PAGE_CARDS,
	NO_FOLDER_KEY,
	PROFILES_HEADER_PX,
	homeSections,
	loadingSections,
	sectionGames,
	type HomeSectionInput
} from "./homeSections";

function game(name: string, path = `/games/${name}.exe`): GameInfo {
	return { name, path, folder: "/games", launchers: [], launcherCount: 0, config: {} } as unknown as GameInfo;
}

function folder(folderName: string, games: GameInfo[], loading = false): HomeFolderGroup {
	return { folderPath: `/watch/${folderName}`, folderName, games, loading } as unknown as HomeFolderGroup;
}

const BASE: HomeSectionInput = {
	view: "grid",
	filteredGames: [game("alpha"), game("beta")],
	scannedFolderGroups: [folder("Scanned", [game("gamma", "/watch/Scanned/gamma.exe")])],
	selectedGroupKey: NO_FOLDER_KEY,
	folderScan: null
};

describe("homeSections", () => {
	it("shows Custom Profiles and each folder in grid view, with the title header", () => {
		const sections = homeSections(BASE);
		expect(sections.map((section) => section.kind)).toEqual(["profiles", "folder"]);
		expect(sections[0].headerPx).toBe(PROFILES_HEADER_PX);
		expect(sections[0].count).toBe(2);
	});

	it("has no Custom Profiles header when no folder is scanned", () => {
		const sections = homeSections({ ...BASE, scannedFolderGroups: [] });
		expect(sections[0].headerPx).toBe(0);
	});

	it("hides Custom Profiles in grid view when there are no profiles", () => {
		const sections = homeSections({ ...BASE, filteredGames: [] });
		expect(sections.map((section) => section.kind)).toEqual(["folder"]);
	});

	it("shows only the selected folder in the sidebar view", () => {
		const sections = homeSections({
			...BASE,
			view: "sidebar-grid",
			selectedGroupKey: "/watch/Scanned",
			scannedFolderGroups: [folder("Scanned", []), folder("Other", [])]
		});
		expect(sections.map((section) => section.key)).toEqual(["/watch/Scanned"]);
	});

	it("shows Custom Profiles in the sidebar view only when No Folder is selected", () => {
		expect(homeSections({ ...BASE, view: "sidebar-grid", selectedGroupKey: "/watch/Scanned" }).map((s) => s.kind)).toEqual(["folder"]);
		expect(homeSections({ ...BASE, view: "sidebar-grid" }).map((s) => s.kind)).toEqual(["profiles"]);
	});

	it("gives a loading folder placeholder cards and a loading header", () => {
		const sections = homeSections({ ...BASE, scannedFolderGroups: [folder("Scanned", [], true)] });
		const loading = sections.find((section) => section.kind === "folder");
		expect(loading?.loading).toBe(true);
		expect(loading?.items).toHaveLength(LOADING_FOLDER_CARDS);
		expect(loading?.items.every((item) => item === null)).toBe(true);
	});

	it("uses the taller header for the folder being scanned", () => {
		const scanning = homeSections({
			...BASE,
			folderScan: { folderName: "Scanned", text: "Scanning", percent: 40 } as never
		}).find((section) => section.kind === "folder");
		expect(scanning?.scanning).toBe(true);
		expect(scanning?.headerPx).toBe(FOLDER_SCAN_HEADER_PX);
		const idle = homeSections(BASE).find((section) => section.kind === "folder");
		expect(idle?.headerPx).toBe(FOLDER_HEADER_PX);
	});

	it("keeps one card per exe in a section", () => {
		const sections = homeSections({ ...BASE, filteredGames: [game("alpha"), game("alpha")] });
		expect(sections[0].count).toBe(1);
	});

	it("reports an empty folder with no items", () => {
		const sections = homeSections({ ...BASE, scannedFolderGroups: [folder("Empty", [])] });
		expect(sections[1].count).toBe(0);
	});
});

describe("loadingSections", () => {
	it("is one headerless block of placeholder cards", () => {
		const sections = loadingSections();
		expect(sections).toHaveLength(1);
		expect(sections[0].headerPx).toBe(0);
		expect(sections[0].count).toBe(LOADING_PAGE_CARDS);
	});
});

describe("sectionGames", () => {
	it("returns the real games in order, skipping placeholders", () => {
		const sections = homeSections({ ...BASE, scannedFolderGroups: [folder("Loading", [], true)] });
		expect(sectionGames(sections).map((item) => item.name)).toEqual(["alpha", "beta"]);
	});
});
