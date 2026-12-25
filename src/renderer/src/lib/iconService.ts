import { GetExeIcon, GetImageBase64 } from "@lib/api";
import { createLogger } from "./logger";

const log = createLogger("iconService");

export type IconPriority = "high" | "low";

// ============================
// Config
// ============================

const CONCURRENCY_LIMIT = 12;
const LOW_CONCURRENCY_LIMIT = 2;
/** How long a failed ("") exe icon is kept before it is extracted again. */
const FAILED_ICON_RETRY_MS = 60_000;

// ============================
// Types
// ============================

interface QueueItem {
	filePath: string;
	resolve: (value: string) => void;
	priority: IconPriority;
}

// ============================
// State
// ============================

const iconPromises = new Map<string, Promise<string>>();
const failedAt = new Map<string, number>();
/** Items still waiting for a slot, by path. */
const waiting = new Map<string, QueueItem>();
/** Visible cards and tiles that want each path. A high item is demoted only when none remain. */
const visibleCount = new Map<string, number>();
/** Waiting items in arrival order. The newest high item is served first. */
const queue: QueueItem[] = [];
let active = 0;
let activeLow = 0;

// ============================
// Helpers
// ============================

function indexOfPriority(priority: IconPriority): number {
	if (priority === "low") return queue.findIndex((item) => item.priority === "low");
	for (let index = queue.length - 1; index >= 0; index--) {
		if (queue[index].priority === "high") return index;
	}
	return -1;
}

function takeNext(priority: IconPriority): QueueItem | undefined {
	const index = indexOfPriority(priority);
	if (index === -1) return undefined;
	const [item] = queue.splice(index, 1);
	return item;
}

function moveToNewest(item: QueueItem): void {
	const index = queue.indexOf(item);
	if (index !== -1) queue.splice(index, 1);
	queue.push(item);
}

function isExpiredFailure(filePath: string): boolean {
	const at = failedAt.get(filePath);
	return at !== undefined && Date.now() - at >= FAILED_ICON_RETRY_MS;
}

async function extract(filePath: string): Promise<string> {
	try {
		return (await GetExeIcon(filePath)) || "";
	} catch (err) {
		log.error("Failed to load exe icon", err);
		return "";
	}
}

function start(item: QueueItem) {
	active++;
	if (item.priority === "low") activeLow++;
	waiting.delete(item.filePath);
	void extract(item.filePath)
		.then((icon) => {
			if (icon) failedAt.delete(item.filePath);
			else failedAt.set(item.filePath, Date.now());
			item.resolve(icon);
		})
		.finally(() => {
			active--;
			if (item.priority === "low") activeLow--;
			processQueue();
		});
}

function processQueue() {
	while (active < CONCURRENCY_LIMIT) {
		const item =
			takeNext("high") ?? (activeLow < LOW_CONCURRENCY_LIMIT ? takeNext("low") : undefined);
		if (!item) break;
		start(item);
	}
}

function enqueue(filePath: string, priority: IconPriority): Promise<string> {
	const promise = new Promise<string>((resolve) => {
		const item: QueueItem = { filePath, resolve, priority };
		queue.push(item);
		waiting.set(filePath, item);
		processQueue();
	});
	iconPromises.set(filePath, promise);
	return promise;
}

// ============================
// Main logic
// ============================

/**
 * Loads an exe icon through the concurrency-limited queue, reusing in-flight promises.
 * A request with "high" lifts a still-queued "low" item, and the newest high request is served first.
 */
export function loadExeIcon(filePath: string, priority: IconPriority = "high"): Promise<string> {
	if (!filePath) return Promise.resolve("");

	if (isExpiredFailure(filePath)) {
		iconPromises.delete(filePath);
		failedAt.delete(filePath);
	}

	const promise = iconPromises.get(filePath);
	if (!promise) return enqueue(filePath, priority);

	const item = waiting.get(filePath);
	if (item && priority === "high" && item.priority === "low") {
		item.priority = "high";
		moveToNewest(item);
		processQueue();
	}
	return promise;
}

/** Counts one visible requester of a path. Each call needs a matching deprioritizeExeIcon. */
export function watchExeIcon(filePath: string): void {
	visibleCount.set(filePath, (visibleCount.get(filePath) ?? 0) + 1);
}

/** Drops one visible requester. A still-queued high item goes back to low only when none remain. */
export function deprioritizeExeIcon(filePath: string): void {
	const remaining = (visibleCount.get(filePath) ?? 0) - 1;
	if (remaining > 0) {
		visibleCount.set(filePath, remaining);
		return;
	}
	visibleCount.delete(filePath);
	const item = waiting.get(filePath);
	if (!item || item.priority === "low") return;
	item.priority = "low";
	moveToNewest(item);
	processQueue();
}

export interface GameIconResult {
	icon: string;
	source: "custom" | "exe" | null;
}

/** The cover fields a library or scanned game may carry. */
export interface CoverFields {
	cover?: string | null;
	coverLocal?: string | null;
}

/** True when the game has a cover image, remote or cached. */
export function hasLibraryCover(game: CoverFields): boolean {
	return Boolean(game.cover || game.coverLocal);
}

/** Exe icon extraction is only needed for games without a cover. */
export function needsExeIcon(game: CoverFields): boolean {
	return !hasLibraryCover(game);
}

/**
 * Loads a custom icon when configured, then the executable icon.
 * With hasCover, the exe icon is never extracted: the card shows the cover instead.
 */
export async function loadGameIcon(
	gamePath: string,
	customIconPath: string | null = null,
	priority: IconPriority = "high",
	hasCover = false
): Promise<GameIconResult> {
	if (customIconPath) {
		try {
			const customIcon = (await GetImageBase64(customIconPath)) || "";
			if (customIcon) return { icon: customIcon, source: "custom" };
		} catch (error) {
			log.warn("Custom game icon unavailable", error);
		}
	}

	if (hasCover) return { icon: "", source: null };

	const icon = (await loadExeIcon(gamePath, priority)) || "";
	return { icon, source: icon ? "exe" : null };
}
