import { PickFile, PickFolder, ListPrefixes, GetPrefixBaseDir, GetAllGames, AddScanFolder, BlacklistGame } from "@lib/api";
import { notifications } from "@stores/notificationStore";
import { plainMessage } from "@lib/plainMessage";
import { DefaultExcludeNames } from "@shared";
import { loadExeIcon } from "@lib/iconService";
import { getDefaultPrefixName } from "@lib/prefixService";
import { createLogger } from "@lib/logger";
import * as service from "@lib/gameService";
import { isInLibrary } from "./pathKey";

// ============================
// Config
// ============================

const log = createLogger("AddGame");
const DEFAULT_DEPTH = "2";

// ============================
// Types
// ============================

/** The steps of the folder tab: pick a folder, set how to search it, then review what was found. */
export type FolderStep = "choose" | "config" | "review";

// ============================
// Helpers
// ============================

function splitExcludes(text: string): string[] {
	return text
		.split(",")
		.map((name) => name.trim())
		.filter(Boolean);
}

// ============================
// Main logic
// ============================

/** The file and folder tabs: the prefix, one executable, or a folder scanned and reviewed before adding. */
export class AddGameState {
	folderStep = $state<FolderStep>("choose");
	searchDepth = $state(DEFAULT_DEPTH);
	excludeNames = $state(DefaultExcludeNames.join(", "));
	selectedFolder = $state("");
	foundExecutables = $state<service.ScannedExecutable[]>([]);
	discardedExecutables = $state(new Set<string>());
	isSearching = $state(false);

	prefixes = $state<string[]>([]);
	selectedPrefix = $state("default");
	prefixBaseDir = $state("");

	async initialize() {
		try {
			this.prefixes = (await ListPrefixes()) || [];
			this.prefixBaseDir = await GetPrefixBaseDir();
			this.selectedPrefix = getDefaultPrefixName(this.prefixes);
		} catch (err) {
			log.error("Failed to load prefixes", err);
		}
	}

	/** Adds one executable. Returns true when the game was added. */
	async addFile(): Promise<boolean> {
		try {
			const path = await PickFile();
			if (!path) return false;
			const existing = (await GetAllGames()) || [];
			if (isInLibrary(path, existing.map((game) => game.path))) {
				notifications.add("This game is already in your library", "info");
				return false;
			}
			const name = path.split("/").pop()?.replace(".exe", "") || "Game";
			await service.registerGame(path, `${this.prefixBaseDir}/${this.selectedPrefix}`);
			notifications.add(`Added ${name}`, "success");
			return true;
		} catch (err) {
			notifications.add(`Failed to add game: ${plainMessage(err)}`, "error");
			return false;
		}
	}

	async pickFolder() {
		try {
			const folder = await PickFolder();
			if (folder) {
				this.selectedFolder = folder;
				this.folderStep = "config";
			}
		} catch (err) {
			notifications.add(`Failed to select folder: ${plainMessage(err)}`, "error");
		}
	}

	async startFolderScan() {
		if (!this.selectedFolder) return;
		this.isSearching = true;
		try {
			const depth = parseInt(this.searchDepth) || Number(DEFAULT_DEPTH);
			const results = await service.scanFolderForExecutables(this.selectedFolder, depth, splitExcludes(this.excludeNames));
			if (results.length === 0) {
				notifications.add("No executables found in folder", "info");
				return;
			}
			const existing = (await GetAllGames()) || [];
			const libraryPaths = existing.map((game) => game.path);
			const discarded = new Set<string>();
			this.foundExecutables = results.map((item) => {
				const alreadyExists = isInLibrary(item.path, libraryPaths);
				if (alreadyExists) discarded.add(item.path);
				return { ...item, alreadyExists };
			});
			this.discardedExecutables = discarded;
			this.folderStep = "review";
			this.loadIcons();
		} finally {
			this.isSearching = false;
		}
	}

	private loadIcons() {
		this.foundExecutables.forEach((item, index) => {
			loadExeIcon(item.path).then((icon) => {
				if (!icon) return;
				this.foundExecutables[index].icon = icon;
				this.foundExecutables = [...this.foundExecutables];
			});
		});
	}

	toggleDiscard(path: string) {
		const next = new Set(this.discardedExecutables);
		if (next.has(path)) next.delete(path);
		else next.add(path);
		this.discardedExecutables = next;
	}

	/** Watches the folder and blacklists the discarded executables. Returns true on success. */
	async confirmAddFolder(): Promise<boolean> {
		try {
			await AddScanFolder(this.selectedFolder);
			for (const path of this.discardedExecutables) {
				await BlacklistGame(path);
			}
			notifications.add("Successfully added folder to watched library", "success");
			return true;
		} catch (err) {
			notifications.add(`Failed to add folder: ${plainMessage(err)}`, "error");
			return false;
		}
	}
}
