import { clamp } from "../math";

const UNITS = ["B", "KB", "MB", "GB", "TB"];

export function bytes(value: number): string {
	if (!Number.isFinite(value) || value <= 0) return "0 B";
	const unit = Math.min(Math.floor(Math.log(value) / Math.log(1024)), UNITS.length - 1);
	const scaled = value / 1024 ** unit;
	const digits = unit === 0 || scaled >= 10 ? 0 : 1;
	return `${scaled.toFixed(digits)} ${UNITS[unit]}`;
}

export function speed(bytesPerSecond: number): string {
	return `${bytes(bytesPerSecond)}/s`;
}

/* Always one decimal for KB and above; a missing value renders as a dash. */
export function formatBytes(value: number | null | undefined): string {
	if (value == null) return "--";
	if (value < 1024) return `${value} B`;
	if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
	if (value < 1024 * 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(1)} MB`;
	return `${(value / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

export function percent(done: number, total: number): number {
	if (total <= 0) return 0;
	return clamp(Math.round((done / total) * 100), 0, 100);
}

/** A whole-number percent label such as "42%", or a dash when unknown. */
export function percentLabel(value: number | null): string {
	if (value == null) return "--";
	return `${Math.round(value)}%`;
}

/** Done of total in sizes, such as "1.5 MB / 4.0 MB". A missing side is left out. */
export function sizeRange(done?: number | null, total?: number | null): string {
	if (total == null) return done == null ? "" : formatBytes(done);
	if (done == null) return formatBytes(total);
	return `${formatBytes(done)} / ${formatBytes(total)}`;
}

export function eta(seconds: number | null): string {
	if (seconds === null || !Number.isFinite(seconds) || seconds < 0) return "--";
	if (seconds < 60) return `${Math.round(seconds)}s`;
	const minutes = Math.floor(seconds / 60);
	if (minutes < 60) return `${minutes}m ${String(Math.round(seconds % 60)).padStart(2, "0")}s`;
	const hours = Math.floor(minutes / 60);
	return `${hours}h ${String(minutes % 60).padStart(2, "0")}m`;
}

export function playtime(seconds: number): string {
	if (seconds < 60) return "0 min";
	const minutes = Math.floor(seconds / 60);
	if (minutes < 60) return `${minutes} min`;
	const hours = Math.floor(minutes / 60);
	return `${hours}h ${minutes % 60}m`;
}

export type DurationStyle = "short" | "precise" | "elapsed";

export function formatDuration(seconds: number, style: DurationStyle): string {
	const total = Math.max(0, Math.floor(seconds));
	if (style === "elapsed") return elapsedLabel(total);
	const hours = Math.floor(total / 3600);
	const minutes = Math.floor((total % 3600) / 60);
	if (hours > 0) return `${hours}h ${minutes}m`;
	if (minutes > 0) return style === "short" ? `${minutes}m` : `${minutes}m ${total % 60}s`;
	return `${total}s`;
}

function elapsedLabel(total: number): string {
	const minutes = Math.floor(total / 60);
	const seconds = String(total % 60).padStart(2, "0");
	return minutes > 0 ? `${minutes}m ${seconds}s` : `${seconds}s`;
}

export function ago(iso: string | null, now: number = Date.now()): string {
	if (!iso) return "never";
	const time = Date.parse(iso);
	if (Number.isNaN(time)) return "never";
	const minutes = Math.floor((now - time) / 60_000);
	if (minutes < 1) return "just now";
	if (minutes < 60) return `${minutes}m ago`;
	const hours = Math.floor(minutes / 60);
	if (hours < 24) return `${hours}h ago`;
	return `${Math.floor(hours / 24)}d ago`;
}

/* Keeps the first two and last two folders when the path has more than maxSegments parts. */
export function shortenPath(path: string, maxSegments: number): string {
	const parts = path.split("/");
	if (parts.length <= maxSegments) return path;
	return [...parts.slice(0, 2), "…", ...parts.slice(-2)].join("/");
}
