import type { Transfer, TransferState } from "../../lib/features/transfer";
import { formatBytes } from "../../lib/features/format";
import { splitPath } from "@lib/paths";
import type { DownloadAction, DownloadItem, DownloadStatus, Game } from "../../lib/features/types";
import type { TooltipOptions } from "@components/shared/tooltip";
import { DOWNLOAD_COPY } from "@lib/constants";
import {
	CANCEL_TEXT,
	FAILED_TEXT,
	PAUSED_TEXT,
	PAUSE_TEXT,
	QUEUED_TEXT,
	RESUME_TEXT
} from "@shared/constants";
import type { TransferRow } from "./downloadGroups";

export interface RowAction {
	action: DownloadAction;
	icon: string;
	label: string;
}

export interface FinishedActions {
	/** The row shows its finished-download buttons. */
	shown: boolean;
	/** Install is offered only while the archive is still on disk. */
	install: boolean;
}

export interface RowBadge {
	tone: "neutral" | "warning" | "danger";
	label: string;
}

export interface RowMeta {
	speed?: number;
	eta?: number | null;
	done: number;
	total?: number;
}

const PAUSE: RowAction = { action: "pause", icon: "pause", label: PAUSE_TEXT };
const RESUME: RowAction = { action: "resume", icon: "play_arrow", label: RESUME_TEXT };
const CANCEL: RowAction = { action: "cancel", icon: "close", label: CANCEL_TEXT };
const RETRY: RowAction = { action: "retry", icon: "refresh", label: "Retry" };
const REMOVE: RowAction = { action: "remove", icon: "delete", label: DOWNLOAD_COPY.remove };

const LIVE_STATUSES: DownloadStatus[] = ["downloading", "paused", "queued"];
const ARCHIVE_EXTENSIONS = [".zip", ".7z", ".rar", ".tar", ".gz", ".xz"];
const INSTALLER_EXTENSIONS = [".exe", ".msi", ".apk"];
const DETAIL_SEPARATOR = " · ";
const FILE_TOOLTIP_MAX_WIDTH = "480px";

/** The buttons a row offers. A row that is installing offers none. */
export function rowActions(row: TransferRow): RowAction[] {
	const status = row.item.status;
	const actions: RowAction[] = [];
	if (status === "downloading") actions.push(PAUSE);
	if (status === "paused" || status === "queued") actions.push(RESUME);
	if (status === "error" || status === "canceled") actions.push(RETRY);
	if (LIVE_STATUSES.includes(status)) actions.push(CANCEL);
	if (row.group === "finished" || row.group === "failed") actions.push(REMOVE);
	return actions;
}

/** The word for each transfer state. Shared by the row badges and the game card. */
export const STATE_WORDS: Partial<Record<TransferState, string>> = {
	queued: QUEUED_TEXT,
	paused: PAUSED_TEXT,
	failed: FAILED_TEXT
};

const BADGE_TONES: Partial<Record<TransferState, RowBadge["tone"]>> = {
	paused: "warning",
	queued: "neutral",
	failed: "danger"
};

export function rowBadge(transfer: Transfer): RowBadge | null {
	const label = STATE_WORDS[transfer.state];
	const tone = BADGE_TONES[transfer.state];
	if (!label || !tone) return null;
	return { tone, label };
}

/** Speed and time left only show while a file is moving. */
export function rowMeta(transfer: Transfer): RowMeta {
	const moving = transfer.state === "active" && transfer.stage === "download";
	return {
		speed: moving ? transfer.speed : undefined,
		eta: moving ? transfer.eta : undefined,
		done: transfer.done,
		total: transfer.total > 0 ? transfer.total : undefined
	};
}

/** 0 to 1 for the bar. An unknown total is a sliding bar only while the row is active. */
export function progressValue(transfer: Transfer): number | null {
	if (transfer.state === "done") return 1;
	if (transfer.percent === null) return transfer.state === "active" ? null : 0;
	return transfer.percent / 100;
}

export function progressTone(state: TransferState): "accent" | "success" | "danger" | "muted" {
	if (state === "done") return "success";
	if (state === "failed") return "danger";
	if (state === "paused" || state === "queued") return "muted";
	return "accent";
}

export function fileIcon(filename: string): string {
	const name = filename.toLowerCase();
	if (ARCHIVE_EXTENSIONS.some((extension) => name.endsWith(extension))) return "folder_zip";
	if (INSTALLER_EXTENSIONS.some((extension) => name.endsWith(extension))) return "install_desktop";
	return "draft";
}

/** A finished download that was unpacked into a game folder. */
export function isInstalled(item: DownloadItem): boolean {
	return item.status === "done" && item.installDir !== null;
}

const NO_FINISHED_ACTIONS: FinishedActions = { shown: false, install: false };

/**
 * The buttons under a finished download that is not unpacked. Install needs the archive still on disk.
 * A failed install can be tried again. A row with an install running or unpacked shows none.
 */
export function finishedActions(row: TransferRow): FinishedActions {
	if (row.item.status !== "done" || row.item.installDir !== null) return NO_FINISHED_ACTIONS;
	const installIdle = row.install === null || row.install.state === "error";
	if (!installIdle) return NO_FINISHED_ACTIONS;
	return { shown: true, install: row.item.archiveExists };
}

/** The folder that holds the downloaded file. */
export function archiveFolder(item: DownloadItem): string {
	return splitPath(item.archivePath).folder;
}

/** A game that has its folder, so the library can launch it. */
export function isLinkedGame(game: Game | null): boolean {
	return game !== null && game.installDir !== null;
}

/** An install that no game with a folder points at. The person must pick the game. */
export function isUnlinkedInstall(item: DownloadItem, game: Game | null): boolean {
	return isInstalled(item) && !isLinkedGame(game);
}

/** Play needs a linked game with a launch file. */
export function canPlay(game: Game | null): boolean {
	if (game === null) return false;
	return isLinkedGame(game) && game.exePath !== null;
}

/** The status on the right of a finished row. */
export function finishedStatus(item: DownloadItem): string {
	return isInstalled(item) ? DOWNLOAD_COPY.installed : DOWNLOAD_COPY.downloaded;
}

/** The line under the title: the file name (only under a game title) and the size. */
export function rowSubline(item: DownloadItem, game: Game | null): string {
	const parts: string[] = [];
	if (game) parts.push(item.filename);
	if (item.size > 0) parts.push(formatBytes(item.size));
	return parts.join(DETAIL_SEPARATOR);
}

/** The full file name on hover. A long name breaks anywhere so it stays inside the bubble. */
export function fileTooltip(filename: string): TooltipOptions {
	return { text: filename, maxWidth: FILE_TOOLTIP_MAX_WIDTH, wordBreak: "break-all" };
}
