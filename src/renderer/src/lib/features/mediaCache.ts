import { createLogger } from "../logger";

const log = createLogger("Media");

/** The game fields that decide which cover to show. */
export interface CoverSource {
	id: number;
	cover: string | null;
	coverLocal: string | null;
}

/** Downloads a file and turns it into a URL the page can show, then releases that URL. */
export interface BlobLoader {
	fetchBlob(path: string): Promise<Blob>;
	createUrl(blob: Blob): string;
	revokeUrl(url: string): void;
}

/**
 * Keeps blob URLs for cached images. A URL that no scope wants any more stays cached
 * until it is the least recently used one and the cache is full.
 */
export interface MediaCache {
	/** Takes a reference for scope and resolves to a blob URL, or null when there is none or it fails. */
	load(scope: string, key: string | null, route: string): Promise<string | null>;
	/** The cached URL for a key, synchronously. Null when it is not cached. */
	peek(key: string): string | null;
	/** Drops the reference of a scope. The URL stays cached until it is evicted. */
	release(scope: string): void;
	/** Revokes every URL. */
	dispose(): void;
}

// ============================
// Config
// ============================

const MEDIA_CACHE_LIMIT = 200;

/** The server route that serves the cached cover of a game. */
export function coverRoute(id: number): string {
	return `/api/media/cover/${id}`;
}

/** The server route that serves one cached screenshot of a game. */
export function screenshotRoute(id: number, index: number): string {
	return `/api/media/screenshot/${id}/${index}`;
}

/** Identifies one cached cover file. Null when the game has no local cover. */
export function coverKey(game: CoverSource): string | null {
	return game.coverLocal ? `cover:${game.id}:${game.coverLocal}` : null;
}

/** Identifies one cached screenshot file. Null when the screenshot has no local copy. */
export function screenshotKey(gameId: number, index: number, local: string | null): string | null {
	return local ? `screenshot:${gameId}:${index}:${local}` : null;
}

// ============================
// Types
// ============================

interface CachedImage {
	url: string;
	lastUsed: number;
}

// ============================
// Main logic
// ============================

export function createMediaCache(loader: BlobLoader, limit = MEDIA_CACHE_LIMIT): MediaCache {
	const cached = new Map<string, CachedImage>();
	/** The file each mounted scope shows. */
	const wanted = new Map<string, string>();
	const wantedCount = new Map<string, number>();
	const downloads = new Map<string, Promise<string | null>>();
	let clock = 0;

	function isWanted(key: string): boolean {
		return (wantedCount.get(key) ?? 0) > 0;
	}

	function touch(key: string, image: CachedImage): void {
		image.lastUsed = ++clock;
		cached.set(key, image);
	}

	function leastRecentlyUsedUnwanted(): string | null {
		let oldestKey: string | null = null;
		let oldest = Infinity;
		for (const [key, image] of cached) {
			if (isWanted(key) || image.lastUsed >= oldest) continue;
			oldest = image.lastUsed;
			oldestKey = key;
		}
		return oldestKey;
	}

	function forget(key: string): void {
		const image = cached.get(key);
		if (!image) return;
		loader.revokeUrl(image.url);
		cached.delete(key);
	}

	function evict(): void {
		while (cached.size > limit) {
			const key = leastRecentlyUsedUnwanted();
			if (key === null) return;
			forget(key);
		}
	}

	function releaseKey(key: string): void {
		const count = (wantedCount.get(key) ?? 1) - 1;
		if (count > 0) {
			wantedCount.set(key, count);
			return;
		}
		wantedCount.delete(key);
		evict();
	}

	function setWanted(scope: string, key: string | null): void {
		const previous = wanted.get(scope);
		if (previous === key) return;
		if (previous !== undefined) releaseKey(previous);
		if (key === null) {
			wanted.delete(scope);
			return;
		}
		wanted.set(scope, key);
		wantedCount.set(key, (wantedCount.get(key) ?? 0) + 1);
	}

	function download(key: string, route: string): Promise<string | null> {
		const running = downloads.get(key);
		if (running) return running;

		const next = loader
			.fetchBlob(route)
			.then((blob) => {
				const url = loader.createUrl(blob);
				const current = cached.get(key);
				const image = current ?? { url, lastUsed: 0 };
				if (current) loader.revokeUrl(url);
				touch(key, image);
				evict();
				return isWanted(key) ? image.url : null;
			})
			.catch((error: unknown) => {
				log.warn("Image could not be loaded", error);
				return null;
			})
			.finally(() => downloads.delete(key));
		downloads.set(key, next);
		return next;
	}

	async function load(scope: string, key: string | null, route: string): Promise<string | null> {
		setWanted(scope, key);
		if (key === null) return null;
		const image = cached.get(key);
		if (image) {
			touch(key, image);
			return image.url;
		}
		return download(key, route);
	}

	function peek(key: string): string | null {
		return cached.get(key)?.url ?? null;
	}

	function release(scope: string): void {
		const key = wanted.get(scope);
		if (key === undefined) return;
		wanted.delete(scope);
		releaseKey(key);
	}

	function dispose(): void {
		for (const image of cached.values()) {
			loader.revokeUrl(image.url);
		}
		cached.clear();
		wanted.clear();
		wantedCount.clear();
		downloads.clear();
	}

	return { load, peek, release, dispose };
}
