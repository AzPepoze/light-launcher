import type { LaunchOptions } from "@shared";
import { DEFAULT_LAUNCH_OPTIONS } from "@lib/constants";
import type { Game } from "@lib/features/types";

/** The options the Run page opens with: the saved config, else defaults with the game's exe. */
export function launchOptionsForGame(
	game: Pick<Game, "title" | "exePath" | "localConfig">
): LaunchOptions {
	if (game.localConfig) return game.localConfig;
	const exePath = game.exePath ?? "";
	return {
		...structuredClone(DEFAULT_LAUNCH_OPTIONS),
		Name: game.title,
		LauncherPath: exePath,
		GamePath: exePath
	};
}
