import type { GameActivity, RunningSession } from "@shared";
import { getGamePath, type GamePathSource } from "@lib/gameUtils";
import type { TransferActivity } from "../lib/features/transferActivity";

// ============================
// Types
// ============================

/** Anything that names a game: a library game, a folder scan result or a launch config. */
export type ActivityTarget = GamePathSource & { id?: unknown };

/** What a game is doing right now. Playing wins over installing, which wins over downloading. */
export type LiveActivity =
	| { kind: "playing"; session: RunningSession }
	| { kind: "downloading"; percent: number | null }
	| { kind: "installing"; percent: number | null }
	| { kind: "idle" };

// ============================
// Main logic
// ============================

/** The library id of a game that is in the library. Zero for a game that is only found in a folder. */
export function libraryIdOf(game: ActivityTarget): number {
	return typeof game.id === "number" ? game.id : 0;
}

/** The running session of a game, matched by its path. Null when the game is not running. */
export function sessionOf(game: ActivityTarget, sessions: RunningSession[]): RunningSession | null {
	const path = getGamePath(game);
	return sessions.find((session) => session.gamePath === path) ?? null;
}

/** The last time a game was played, from the saved history. Zero when the game was never played. */
export function lastPlayedAtOf(game: ActivityTarget, history: GameActivity[]): number {
	const path = getGamePath(game).toLowerCase();
	if (path === "") return 0;
	const entry = history.find((activity) => activity.gamePath.toLowerCase() === path);
	return entry?.lastPlayedAt ?? 0;
}

/** Maps each game's path and name to the name of the prefix it runs in. */
export type PrefixOfGame = Record<string, string>;

/** The sessions of the games that run in one prefix. Sessions carry no prefix, so the game list gives it. */
export function sessionsOfPrefix(
	sessions: RunningSession[],
	prefixOfGame: PrefixOfGame,
	prefixName: string
): RunningSession[] {
	return sessions.filter((session) => {
		const byPath = prefixOfGame[session.gamePath];
		const byName = prefixOfGame[session.gameName];
		return (byPath ?? byName) === prefixName;
	});
}

/** The names of the running games in each prefix, for the prefix list. */
export function runningNamesByPrefix(
	sessions: RunningSession[],
	prefixOfGame: PrefixOfGame,
	prefixNames: string[]
): Record<string, string[]> {
	const namesByPrefix: Record<string, string[]> = {};
	for (const prefixName of prefixNames) {
		namesByPrefix[prefixName] = sessionsOfPrefix(sessions, prefixOfGame, prefixName).map(
			sessionLabel
		);
	}
	return namesByPrefix;
}

function sessionLabel(session: RunningSession): string {
	return session.gameName || session.gamePath.split("/").pop() || "Game";
}

/** The one activity a game shows. Playing wins; then the transfer, if any, decides. */
export function pickActivity(
	session: RunningSession | null,
	transfer: TransferActivity | null
): LiveActivity {
	if (session) return { kind: "playing", session };
	if (transfer) return { kind: transfer.kind, percent: transfer.percent };
	return { kind: "idle" };
}
