import { getGameId } from "@lib/gameUtils";
import type { GameInfo } from "@shared";
import type { GridSection } from "../../../components/games/gridSource";
import { scanStatusForFolder, type FolderScanStatus } from "./homeLoadingStatus";
import type { HomeFolderGroup } from "./scanGroups";

// ============================
// Config
// ============================

/** Header of the Custom Profiles title in grid and list views. Its box is 64 px plus a 12 px margin each side. */
export const PROFILES_HEADER_PX = 88;
/** Header of a folder, or of the No Folder group in the sidebar view. */
export const FOLDER_HEADER_PX = 88;
/** Header of the folder being scanned: it also shows the scan line and progress bar. */
export const FOLDER_SCAN_HEADER_PX = 120;
/** Height of a section with no games, which holds its empty state. */
export const EMPTY_SECTION_PX = 200;
/** Space after each section. */
export const SECTION_GAP_PX = 32;
/** Placeholder cards for a folder that is still scanning. */
export const LOADING_FOLDER_CARDS = 12;
/** Placeholder cards while the library loads for the first time. */
export const LOADING_PAGE_CARDS = 24;
export const NO_FOLDER_KEY = "no-folder";

// ============================
// Types
// ============================

export type HomeView = "grid" | "list-grid" | "sidebar-grid";

/** One block of the Home grid: a header and its games. A null item is a card still loading. */
export interface HomeSection extends GridSection {
	kind: "profiles" | "folder" | "loading";
	group: HomeFolderGroup | null;
	/** True while the folder's games are not known yet. */
	loading: boolean;
	/** True while this folder is the one being scanned. */
	scanning: boolean;
	items: (GameInfo | null)[];
}

export interface HomeSectionInput {
	view: HomeView;
	filteredGames: GameInfo[];
	scannedFolderGroups: HomeFolderGroup[];
	selectedGroupKey: string;
	folderScan: FolderScanStatus | null;
}

// ============================
// Helpers
// ============================

/** The same exe can appear twice (for example as two profiles). Keys must stay unique. */
function uniqueGames(games: GameInfo[]): GameInfo[] {
	const seen = new Set<string>();
	return games.filter((game) => {
		const key = getGameId(game);
		if (seen.has(key)) return false;
		seen.add(key);
		return true;
	});
}

function profilesShown(input: HomeSectionInput): boolean {
	return input.view === "sidebar-grid"
		? input.selectedGroupKey === NO_FOLDER_KEY
		: input.filteredGames.length > 0;
}

function profilesSection(input: HomeSectionInput): HomeSection {
	const items: (GameInfo | null)[] = uniqueGames(input.filteredGames);
	let headerPx = 0;
	if (input.view === "sidebar-grid") headerPx = FOLDER_HEADER_PX;
	else if (input.scannedFolderGroups.length > 0) headerPx = PROFILES_HEADER_PX;
	return {
		key: NO_FOLDER_KEY,
		kind: "profiles",
		group: null,
		loading: false,
		scanning: false,
		count: items.length,
		headerPx,
		items
	};
}

function foldersShown(input: HomeSectionInput): HomeFolderGroup[] {
	if (input.view !== "sidebar-grid") return input.scannedFolderGroups;
	return input.scannedFolderGroups.filter((group) => group.folderPath === input.selectedGroupKey);
}

function folderSection(group: HomeFolderGroup, folderScan: FolderScanStatus | null): HomeSection {
	const scanning = scanStatusForFolder(folderScan, group.folderName) !== null;
	const items: (GameInfo | null)[] = group.loading
		? Array.from({ length: LOADING_FOLDER_CARDS }, () => null)
		: uniqueGames(group.games);
	return {
		key: group.folderPath,
		kind: "folder",
		group,
		loading: group.loading,
		scanning,
		count: items.length,
		headerPx: scanning ? FOLDER_SCAN_HEADER_PX : FOLDER_HEADER_PX,
		items
	};
}

// ============================
// Main logic
// ============================

/** The sections of the Home grid, in order: Custom Profiles first, then each scanned folder. */
export function homeSections(input: HomeSectionInput): HomeSection[] {
	const sections: HomeSection[] = [];
	if (profilesShown(input)) sections.push(profilesSection(input));
	for (const group of foldersShown(input)) {
		sections.push(folderSection(group, input.folderScan));
	}
	return sections;
}

/** One block of placeholder cards, shown while the library loads for the first time. */
export function loadingSections(): HomeSection[] {
	return [
		{
			key: "loading",
			kind: "loading",
			group: null,
			loading: true,
			scanning: false,
			count: LOADING_PAGE_CARDS,
			headerPx: 0,
			items: Array.from({ length: LOADING_PAGE_CARDS }, () => null)
		}
	];
}

/** Every game shown in the sections, in order, without the loading placeholders. */
export function sectionGames(sections: HomeSection[]): GameInfo[] {
	return sections.flatMap((section) => section.items.filter((item): item is GameInfo => item !== null));
}
