import type { Game } from "@lib/features/types";
import { getGamePath } from "@lib/gameUtils";

function normalizePath(path: string): string {
	return path.replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase();
}

function isSamePath(path: string | null, gamePath: string): boolean {
	return !!path && normalizePath(path) === normalizePath(gamePath);
}

function isInsideDir(dir: string | null, gamePath: string): boolean {
	return !!dir && normalizePath(gamePath).startsWith(`${normalizePath(dir)}/`);
}

function longestInstallDir(games: Game[], gamePath: string): Game | null {
	const inside = games.filter((game) => isInsideDir(game.installDir, gamePath));
	const byLength = (a: Game, b: Game) => (b.installDir?.length ?? 0) - (a.installDir?.length ?? 0);
	return inside.sort(byLength)[0] ?? null;
}

/** The library game an activity row belongs to: its path, then its exe, then the folder it sits in. */
export function findLibraryGame(games: Game[], gamePath: string): Game | null {
	if (!gamePath) return null;
	const byPath = games.find((game) => isSamePath(getGamePath(game), gamePath));
	if (byPath) return byPath;
	const byExe = games.find((game) => isSamePath(game.exePath, gamePath));
	if (byExe) return byExe;
	return longestInstallDir(games, gamePath);
}
