import { onDestroy } from "svelte";
import { fetchBlob } from "../transport";
import {
	coverKey,
	coverRoute,
	createMediaCache,
	screenshotKey,
	screenshotRoute,
	type CoverSource
} from "./mediaCache";

const media = createMediaCache({
	fetchBlob,
	createUrl: (blob) => URL.createObjectURL(blob),
	revokeUrl: (url) => URL.revokeObjectURL(url)
});

let nextScope = 0;

interface MediaRequest {
	key: string | null;
	route: string;
	fallback: string | null;
}

export interface ScreenshotSource {
	gameId: number;
	index: number;
	local: string | null;
	remote: string;
}

export interface MediaImage {
	/** The URL to show, or null when there is nothing to show. */
	readonly url: string | null;
	/** True until the URL is decided, so the page can show a placeholder. */
	readonly pending: boolean;
	/** True when the URL was already cached when the image was created, so it can show without a fade. */
	readonly cached: boolean;
}

function localUrl(key: string | null): string | null {
	return key === null ? null : media.peek(key);
}

function useMediaImage(request: () => MediaRequest): MediaImage {
	const scope = `media-${++nextScope}`;
	const first = request();
	const firstLocal = localUrl(first.key);
	const cached = firstLocal !== null;
	let url = $state<string | null>(first.key === null ? first.fallback : firstLocal);
	let pending = $state(first.key !== null && !cached);

	$effect(() => {
		const wanted = request();
		let active = true;
		if (wanted.key === null) {
			media.release(scope);
			url = wanted.fallback;
			pending = false;
			return;
		}
		const local = media.peek(wanted.key);
		url = local;
		pending = local === null;
		void media.load(scope, wanted.key, wanted.route).then((loaded) => {
			if (!active) return;
			url = loaded ?? wanted.fallback;
			pending = false;
		});
		return () => {
			active = false;
		};
	});

	onDestroy(() => media.release(scope));

	return {
		get url() {
			return url;
		},
		get pending() {
			return pending;
		},
		cached
	};
}

/** Starts downloading a game's cover into the cache without showing it. Does nothing when it is cached. */
export function preloadCover(game: CoverSource): void {
	const key = coverKey(game);
	if (key === null || media.peek(key) !== null) return;
	const scope = `preload-${++nextScope}`;
	void media.load(scope, key, coverRoute(game.id)).finally(() => media.release(scope));
}

/**
 * The image URL to show for a game's cover. It is the cached copy when the launcher has one,
 * otherwise the remote cover. Call it during component setup.
 */
export function useCover(getGame: () => CoverSource): MediaImage {
	return useMediaImage(() => {
		const game = getGame();
		return {
			key: coverKey(game),
			route: coverRoute(game.id),
			fallback: game.cover
		};
	});
}

/**
 * The image URL to show for one screenshot. It is the cached copy when the launcher has one,
 * otherwise the remote link. Call it during component setup.
 */
export function useScreenshot(getShot: () => ScreenshotSource): MediaImage {
	return useMediaImage(() => {
		const shot = getShot();
		return {
			key: screenshotKey(shot.gameId, shot.index, shot.local),
			route: screenshotRoute(shot.gameId, shot.index),
			fallback: shot.remote
		};
	});
}

/**
 * The URLs of a list of screenshots, the same ones useScreenshot shows: the cached copy when
 * there is one, otherwise the remote link. Each entry starts as the remote link and switches
 * to the cached copy when it loads. Call it during component setup.
 */
export function useScreenshotUrls(getShots: () => ScreenshotSource[]): { readonly urls: string[] } {
	const scope = `shots-${++nextScope}`;
	let urls = $state<string[]>([]);

	$effect(() => {
		const shots = getShots();
		let active = true;
		urls = shots.map((shot) => shot.remote);
		shots.forEach((shot, position) => {
			const itemScope = `${scope}-${position}`;
			const key = screenshotKey(shot.gameId, shot.index, shot.local);
			const route = screenshotRoute(shot.gameId, shot.index);
			void media.load(itemScope, key, route).then((local) => {
				if (active && local) urls[position] = local;
			});
		});
		return () => {
			active = false;
			shots.forEach((_, position) => media.release(`${scope}-${position}`));
		};
	});

	return {
		get urls() {
			return urls;
		}
	};
}
