import type {
	Game,
	LibraryListPage,
	LibraryPageRequest,
	LibraryQuery
} from "../../lib/features/types";
import { PageCache } from "./pageCache";

export const MAX_CACHED_PAGES = 20;
/** Games per list page. Keep in step with the page size the library asks for. */
export const PAGE_SIZE = 60;
const PREFETCH_PAGES = 1;

export type ListPage = (query: LibraryQuery, page: LibraryPageRequest) => Promise<LibraryListPage>;

export interface PagerSnapshot {
	/** Games that match the query, or null until the first page arrives. */
	total: number | null;
	/** Changes on every reset. Requests from an older generation are ignored. */
	generation: number;
	/** The last page error, or null when the last load worked. */
	error: unknown;
	/** True while a query change loads the first page again. The old pages stay on screen until then. */
	reloading: boolean;
}

export interface PagerOptions {
	query: LibraryQuery;
	listPage: ListPage;
	onChange: (snapshot: PagerSnapshot) => void;
}

function sameQuery(a: LibraryQuery, b: LibraryQuery): boolean {
	return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Loads list pages on demand for one query and keeps the recent ones.
 * A reset drops every page. A query change keeps the old pages until the new first page arrives.
 * Answers to older requests are ignored.
 */
export class LibraryPager {
	readonly pages = new PageCache<Game[]>(MAX_CACHED_PAGES);
	private query: LibraryQuery;
	private generation = 0;
	private total: number | null = null;
	private error: unknown = null;
	private reloading = false;
	private readonly inflight = new Set<number>();
	private readonly listPage: ListPage;
	private readonly onChange: (snapshot: PagerSnapshot) => void;

	constructor(options: PagerOptions) {
		this.query = options.query;
		this.listPage = options.listPage;
		this.onChange = options.onChange;
	}

	/** Switches to another query. Does nothing when the query is the same. Old pages stay until page 0 arrives. */
	setQuery(query: LibraryQuery): void {
		if (sameQuery(this.query, query)) return;
		this.query = query;
		this.generation++;
		this.inflight.clear();
		this.reloading = true;
		this.notify();
		this.load(0);
	}

	/** Drops every page and loads the first one, which carries the total the grid needs to appear. */
	reset(): void {
		this.generation++;
		this.pages.clear();
		this.inflight.clear();
		this.total = null;
		this.error = null;
		this.reloading = false;
		this.notify();
		this.load(0);
	}

	/** Loads the pages that are not in the cache yet, and marks the cached ones as used. */
	requestPages(pages: number[], generation: number): void {
		if (generation !== this.generation) return;
		for (const page of pages) {
			if (this.pages.has(page) && !this.reloading) {
				this.pages.touch(page);
			} else if (!this.inflight.has(page)) {
				this.load(page);
			}
		}
	}

	gameAt(index: number): Game | undefined {
		return this.pages.get(Math.floor(index / PAGE_SIZE))?.[index % PAGE_SIZE];
	}

	/** Replaces a game in every cached page that holds it. */
	replaceGame(game: Game): void {
		for (const [page, items] of this.pages.entries()) {
			if (items.some((item) => item.id === game.id)) {
				this.pages.set(
					page,
					items.map((item) => (item.id === game.id ? game : item))
				);
			}
		}
	}

	hasGame(id: number): boolean {
		return this.pages.entries().some(([, items]) => items.some((item) => item.id === id));
	}

	private load(page: number): void {
		const generation = this.generation;
		this.inflight.add(page);
		this.listPage(this.query, {
			offset: page * PAGE_SIZE,
			limit: PAGE_SIZE,
			wantTotal: page === 0
		})
			.then((result) => this.store(page, generation, result))
			.catch((err: unknown) => this.fail(generation, err))
			.finally(() => {
				if (generation === this.generation) this.inflight.delete(page);
			});
	}

	private store(page: number, generation: number, result: LibraryListPage): void {
		if (generation !== this.generation) return;
		if (page === 0) this.replaceWithFirstPage(result);
		this.error = null;
		this.pages.set(page, result.items);
		this.notify();
	}

	/** Drops the pages of the old query once the new first page is here, and takes its total. */
	private replaceWithFirstPage(result: LibraryListPage): void {
		this.pages.clear();
		this.total = result.total ?? result.items.length;
		this.reloading = false;
	}

	private fail(generation: number, err: unknown): void {
		if (generation !== this.generation) return;
		this.error = err;
		this.reloading = false;
		this.notify();
	}

	private notify(): void {
		this.onChange({
			total: this.total,
			generation: this.generation,
			error: this.error,
			reloading: this.reloading
		});
	}
}

/**
 * The page numbers to load for a window: the pages it touches, plus the pages after it.
 * Pages past the end of the list are left out.
 */
export function pagesToLoad(
	window: { start: number; end: number },
	total: number,
	pageSize = PAGE_SIZE,
	prefetch = PREFETCH_PAGES
): number[] {
	if (window.end <= window.start || total <= 0) return [];
	const first = Math.floor(window.start / pageSize);
	const lastPage = Math.floor((total - 1) / pageSize);
	const last = Math.min(Math.floor((window.end - 1) / pageSize) + prefetch, lastPage);
	return Array.from({ length: Math.max(0, last - first + 1) }, (_, index) => first + index);
}
