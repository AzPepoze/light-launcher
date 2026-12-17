import type { Game, LibrarySource, SourceAction } from "../../lib/features/types";

/** Escape closes the game panel, unless another dialog is open on top of it. */
export function closesDetailOn(key: string, panelOpen: boolean, dialogOpen: boolean): boolean {
	return key === "Escape" && panelOpen && !dialogOpen;
}

/** The game-scope actions the game's source declares. Empty when the source is unknown. */
export function gameActionsOf(sources: LibrarySource[], game: Game | null): SourceAction[] {
	if (!game) return [];
	const source = sources.find((item) => item.source === game.source);
	return (source?.actions ?? []).filter((action) => action.scope === "game");
}
