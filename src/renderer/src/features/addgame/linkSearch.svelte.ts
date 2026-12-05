import { notifications } from "@stores/notificationStore";
import { libraryApi } from "@lib/features/libraryApi";
import type { Game, GamePreview, SearchHit } from "@lib/features/types";
import { libraryErrorMessage } from "../library/libraryError";
import { isLink } from "./link";

// ============================
// Main logic
// ============================

/** The search-or-link tab: a name search, or a link previewed and added to the library. */
export class LinkSearch {
	query = $state("");
	hits = $state<SearchHit[]>([]);
	searchErrors = $state<string[]>([]);
	preview = $state<GamePreview | null>(null);
	busy = $state(false);
	message = $state("");

	constructor(initialUrl: string) {
		this.query = initialUrl;
	}

	async search() {
		const text = this.query.trim();
		if (!text) return;
		await this.run(async () => {
			this.preview = null;
			this.searchErrors = [];
			if (isLink(text)) {
				this.preview = await libraryApi.preview(text);
				return;
			}
			const result = await libraryApi.search(text);
			this.hits = result.hits;
			this.searchErrors = result.errors;
			if (this.hits.length === 0) this.message = "No matches. Try another name or paste a link.";
		});
	}

	choose(hit: SearchHit) {
		void this.run(async () => {
			this.preview = await libraryApi.preview(hit.url);
		});
	}

	add(onAdded: (game: Game) => void) {
		const preview = this.preview;
		if (!preview) return;
		void this.run(async () => {
			onAdded(await libraryApi.addFromUrl(preview.url));
		});
	}

	private async run(action: () => Promise<void>) {
		this.busy = true;
		this.message = "";
		try {
			await action();
		} catch (err) {
			notifications.error(libraryErrorMessage(err));
		} finally {
			this.busy = false;
		}
	}
}
