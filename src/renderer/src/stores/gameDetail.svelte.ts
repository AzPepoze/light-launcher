import type { Game } from "@lib/features/types";

let selectedGame = $state<Game | null>(null);
let version = $state(0);

/** The open game detail drawer. Read these from components; change them through the functions below. */
export const gameDetail = {
	get selectedGame(): Game | null {
		return selectedGame;
	},
	get version(): number {
		return version;
	}
};

export function openGameDetail(game: Game) {
	selectedGame = game;
}

export function closeGameDetail() {
	selectedGame = null;
}

/** Swaps in a changed copy of the open game. Does nothing when another game is open. */
export function replaceSelectedGame(game: Game) {
	if (selectedGame?.id === game.id) selectedGame = game;
}

/** Swaps in a reloaded copy of the open game and tells the drawer to read its files again. */
export function refreshSelectedGame(game: Game) {
	if (selectedGame?.id !== game.id) return;
	selectedGame = game;
	version += 1;
}
