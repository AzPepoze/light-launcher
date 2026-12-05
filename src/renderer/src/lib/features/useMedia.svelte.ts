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
		}
	};
}
