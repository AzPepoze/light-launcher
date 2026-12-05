import type { FolderScanStatus, HomeStatus } from "./homeLoadingStatus";

// ============================
// Types
// ============================

export interface HomeSubtitleInput {
	/** Games in the library, profiles and scanned games together. */
	count: number;
	isLoading: boolean;
	folderScan: FolderScanStatus | null;
	status: HomeStatus | null;
}

// ============================
// Helpers
// ============================

function countLabel(count: number): string {
	if (count === 0) return "No games";
	return count === 1 ? "1 game" : `${count} games`;
}

function scanLabel(scan: FolderScanStatus): string {
	const base = `Scanning ${scan.folderName}`;
	if (scan.percent === null) return base;
	return `${base} · ${Math.round(scan.percent * 100)}%`;
}

// ============================
// Main logic
// ============================

/** The Home header line: the game count, then the live scan of the folder being read. */
export function homeSubtitle(input: HomeSubtitleInput): string {
	if (input.isLoading) return "Loading games";
	const parts = [countLabel(input.count)];
	if (input.folderScan) parts.push(scanLabel(input.folderScan));
	else if (input.status) parts.push(input.status.text);
	return parts.join(" · ");
}
