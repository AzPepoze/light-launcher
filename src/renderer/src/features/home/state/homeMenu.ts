import { getGamePath } from "@lib/gameUtils";
import type { GameInfo } from "@shared";
import type { ContextMenuEntry } from "@components/shared/contextMenu";
import type { ConfirmAction } from "@components/shared/ConfirmDialog.svelte";

// ============================
// Helpers
// ============================

/** The entries of a game's right-click menu. Running games show Stop instead of Launch. */
/** The library id of a game that is in the library. Zero for a game that is only found in a folder. */
export function libraryIdOf(game: GameInfo): number {
	const id: unknown = (game as GameInfo & { id?: unknown }).id;
	return typeof id === "number" ? id : 0;
}

export function menuEntriesFor(game: GameInfo, running: boolean): ContextMenuEntry[] {
	const entries: ContextMenuEntry[] = [];
	if (running) {
		entries.push({ id: "stop", label: "Stop Game", icon: "stop_circle", tone: "danger-soft" });
	} else {
		entries.push({ id: "launch", label: "Launch Game", icon: "play_arrow" });
		entries.push({ id: "launch-logs", label: "Run with Logs", icon: "terminal" });
	}
	entries.push({ id: "configure", label: "Configure Profile", icon: "settings" });
	entries.push({ id: "location", label: "Open File Location", icon: "folder_open" });
	if (!game.isAutoScanned) {
		entries.push("divider");
		entries.push({
			id: "set-icon",
			label: game.config?.CustomIconPath ? "Replace Custom Icon" : "Set Custom Icon",
			icon: "image"
		});
		if (game.config?.CustomIconPath) {
			entries.push({ id: "clear-icon", label: "Use Executable Icon", icon: "hide_image" });
		}
	}
	entries.push("divider");
	if (game.isAutoScanned) {
		entries.push({ id: "remove", label: "Hide / Blacklist", icon: "block", tone: "danger" });
	} else {
		entries.push({ id: "remove", label: "Remove Profile", icon: "delete", tone: "danger" });
	}
	return entries;
}

export function removeMessage(game: GameInfo | null): string {
	if (!game) return "";
	const keep = game.isAutoScanned
		? "Hiding keeps its files and stops folder scans from adding it again."
		: "Removing the profile keeps its files on disk.";
	return libraryIdOf(game) > 0 && game.folder
		? `${keep} Deleting also erases the game folder and everything inside it.`
		: keep;
}

export function removeActionList(game: GameInfo | null): ConfirmAction[] {
	if (!game) return [];
	const actions: ConfirmAction[] = [
		{ id: "keep", label: game.isAutoScanned ? "Hide game" : "Remove profile", variant: "secondary" }
	];
	if (libraryIdOf(game) > 0 && game.folder) actions.push({ id: "delete", label: "Delete folder", variant: "danger" });
	return actions;
}

export function gamePathOf(game: GameInfo): string {
	return game.path || game.config?.LauncherPath || getGamePath(game);
}

export function gameFolderOf(game: GameInfo): string {
	return game.folder || game.config?.GamePath || getGamePath(game);
}
