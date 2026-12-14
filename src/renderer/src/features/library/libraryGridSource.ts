import type { GridSource } from "../../components/games/gridSource";
import { indexesIn } from "../../components/games/gridWindow";
import type { Game } from "../../lib/features/types";
import { preloadCover } from "../../lib/features/useMedia.svelte";
import { PAGE_SIZE } from "./libraryPager";
import type { LibraryState } from "./libraryState.svelte";

/** The grid's view of one library source: its games, loaded page by page, with covers preloaded ahead. */
export function libraryGridSource(library: LibraryState, source: string): GridSource<Game> {
	return {
		get total() {
			return library.listOf(source).total ?? PAGE_SIZE;
		},
		itemAt: (index) => library.gameAt(source, index) ?? null,
		requestRange: (start, end) => library.requestRange(source, start, end),
		prefetch: (start, end) => {
			for (const index of indexesIn({ start, end })) {
				const game = library.gameAt(source, index);
				if (game) preloadCover(game);
			}
		}
	};
}
