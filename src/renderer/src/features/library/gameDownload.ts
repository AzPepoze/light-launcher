import type { TransferRow } from "../downloads/downloadGroups";
import { rowActions, STATE_WORDS } from "../downloads/rowView";
import type { Transfer, TransferState } from "../../lib/features/transfer";
import type { DownloadAction, DownloadItem, GameFile } from "../../lib/features/types";
import { percentLabel } from "../../lib/features/format";
import {
	CANCEL_TEXT,
	DOWNLOADING_TEXT,
	PAUSE_TEXT,
	RESUME_TEXT
} from "@shared/constants";

export interface GameDownloadAction {
	action: DownloadAction;
	icon: string;
	label: string;
}

const LIVE_STATES: TransferState[] = ["active", "queued", "paused"];

const ACTION_LABELS: Partial<Record<DownloadAction, string>> = {
	pause: PAUSE_TEXT,
	resume: RESUME_TEXT,
	cancel: CANCEL_TEXT
};

function isLiveFor(row: TransferRow, gameId: number): boolean {
	return row.item.gameId === gameId && LIVE_STATES.includes(row.transfer.state);
}

function createdTime(row: TransferRow): number {
	return Date.parse(row.item.createdAt);
}

/** The newest row of a game that is queued, downloading, paused or installing. Null when there is none. */
export function activeDownloadOf(rows: TransferRow[], gameId: number): TransferRow | null {
	const live = rows.filter((row) => isLiveFor(row, gameId));
	if (live.length === 0) return null;
	return live.reduce((newest, row) => (createdTime(row) > createdTime(newest) ? row : newest));
}

/** The id of the game file whose link is the download's link, or null when no file matches. */
export function fileIdMatch(download: DownloadItem, files: GameFile[]): number | null {
	const match = files.find((file) => file.url === download.url);
	return match ? match.id : null;
}

/** The state word of a transfer: Downloading, Queued or Paused. */
export function transferWord(transfer: Transfer): string {
	return STATE_WORDS[transfer.state] ?? DOWNLOADING_TEXT;
}

/** The main button label, such as "Downloading 40%". The percent only shows while the transfer moves. */
export function mainButtonLabel(transfer: Transfer): string {
	const word = transferWord(transfer);
	if (transfer.state !== "active" || transfer.percent === null) return word;
	return `${word} ${percentLabel(transfer.percent)}`;
}

/** The pause, resume and cancel buttons of the card. The row's other buttons are left out. */
export function gameDownloadActions(row: TransferRow): GameDownloadAction[] {
	return rowActions(row).flatMap((item) => {
		const label = ACTION_LABELS[item.action];
		return label === undefined ? [] : [{ action: item.action, icon: item.icon, label }];
	});
}
