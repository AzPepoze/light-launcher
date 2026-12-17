import { sizePercent } from "./transfer";
import type { DownloadItem, InstallProgress } from "./types";
import type { GameTransferKind } from "./gameTransfer";

// ============================
// Types
// ============================

/** The transfer running for a game, and how far along it is. */
export interface TransferActivity {
	kind: GameTransferKind;
	/** 0 to 100, or null while the total is unknown. */
	percent: number | null;
}

// ============================
// Main logic
// ============================

/** The transfer running for each game id. An install of a game wins over its download. */
export function transferActivities(
	items: DownloadItem[],
	installs: InstallProgress[]
): Map<number, TransferActivity> {
	const activities = new Map<number, TransferActivity>();
	for (const item of items) {
		if (item.gameId !== null && item.status === "downloading") {
			activities.set(item.gameId, {
				kind: "downloading",
				percent: sizePercent(item.bytesDone, item.size)
			});
		}
	}
	for (const install of installs) {
		if (install.state === "active") {
			activities.set(install.gameId, { kind: "installing", percent: install.progress });
		}
	}
	return activities;
}
