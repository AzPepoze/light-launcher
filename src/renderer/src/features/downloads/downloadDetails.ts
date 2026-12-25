import { DownloadDetailWords } from "@shared/constants";
import { bytes, speed as formatSpeed } from "../../lib/features/format";
import type { DownloadItem, DownloadSegment } from "../../lib/features/types";

const MIN_AVERAGE_SECONDS = 1;
const MS_PER_SECOND = 1000;
const CLOCK_DIGITS = 2;

/** The facts of a running download, one part each. A fact with no data is left out. */
export function downloadDetailParts(item: DownloadItem, now: number): string[] {
	if (item.status !== "downloading") return [];
	const parts = [
		connectionPart(item),
		hostPart(item),
		startedPart(item),
		averagePart(item, now),
		item.rateLimited ? DownloadDetailWords.speedLimited : null
	];
	return parts.filter(isText);
}

function isText(part: string | null): part is string {
	return part !== null;
}

function connectionPart(item: DownloadItem): string | null {
	if (item.connectionLimit <= 0) return null;
	const count = `${item.activeConnections} of ${item.connectionLimit} ${DownloadDetailWords.connections}`;
	if (item.connectionLimit >= item.connections) return count;
	return `${count} (${DownloadDetailWords.hostAllows} ${item.connectionLimit})`;
}

function hostPart(item: DownloadItem): string | null {
	return item.host || null;
}

function startedPart(item: DownloadItem): string | null {
	if (!item.startedAt) return null;
	const started = new Date(item.startedAt);
	if (Number.isNaN(started.getTime())) return null;
	const hours = clockDigits(started.getHours());
	const minutes = clockDigits(started.getMinutes());
	return `${DownloadDetailWords.started} ${hours}:${minutes}`;
}

function clockDigits(value: number): string {
	return String(value).padStart(CLOCK_DIGITS, "0");
}

function averagePart(item: DownloadItem, now: number): string | null {
	const elapsed = secondsSince(item.runStartedAt, now);
	if (elapsed === null || elapsed < MIN_AVERAGE_SECONDS) return null;
	return `${DownloadDetailWords.avg} ${formatSpeed(item.runReceived / elapsed)}`;
}

/** The hover text of one piece: its number and how far it has got, e.g. "Piece 3: 420 MB of 600 MB". */
export function pieceTooltip(index: number, segment: DownloadSegment): string {
	const pieceNumber = index + 1;
	const done = bytes(segment.done);
	const size = bytes(segment.size);
	return `${DownloadDetailWords.piece} ${pieceNumber}: ${done} ${DownloadDetailWords.of} ${size}`;
}

function secondsSince(iso: string | null, now: number): number | null {
	if (!iso) return null;
	const time = Date.parse(iso);
	if (Number.isNaN(time)) return null;
	return (now - time) / MS_PER_SECOND;
}
