import { libraryApi } from "../../lib/features/libraryApi";
import { downloadsApi } from "../../lib/features/downloadsApi";
import type { DropdownOption } from "@components/shared/Dropdown.svelte";
import type { Game } from "../../lib/features/types";

/** The games for the link dialog's menu, sorted by title. */
export function gameOptions(games: Game[]): DropdownOption[] {
	return [...games]
		.sort((a, b) => a.title.localeCompare(b.title))
		.map((game) => ({ value: String(game.id), label: game.title }));
}

/** Points the game at the install folder, then keeps the download row linked to it. */
export async function linkInstall(
	downloadId: number,
	folder: string,
	gameId: number
): Promise<void> {
	await libraryApi.linkFolder(gameId, folder);
	await downloadsApi.setGame(downloadId, gameId);
}
