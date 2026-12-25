export interface KeyValueStorage {
	getItem(key: string): string | null;
	setItem(key: string, value: string): void;
}

const NO_STORAGE: KeyValueStorage = {
	getItem: () => null,
	setItem: () => {}
};

/** The page's localStorage, or a store that remembers nothing when the page blocks it. */
export function browserStorage(): KeyValueStorage {
	try {
		return window.localStorage;
	} catch {
		return NO_STORAGE;
	}
}
