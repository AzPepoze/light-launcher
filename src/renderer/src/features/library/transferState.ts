import type { DownloadItem, InstallProgress } from "../../lib/features/types";
import type { GameTransferKind } from "../../lib/features/gameTransfer";

/** The transfer running for each game id. An install of a game wins over its download. */
export function transferKinds(
	items: DownloadItem[],
	installs: InstallProgress[]
): Map<number, GameTransferKind> {
	const kinds = new Map<number, GameTransferKind>();
	for (const item of items) {
		if (item.gameId !== null && item.status === "downloading") {
			kinds.set(item.gameId, "downloading");
		}
	}
	for (const install of installs) {
		if (install.state === "active") kinds.set(install.gameId, "installing");
	}
	return kinds;
}
