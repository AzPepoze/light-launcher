export type Latest<T> = { current: true; value: T } | { current: false };

export function createLatest<T>(): (request: Promise<T>) => Promise<Latest<T>> {
	let newest = 0;
	return async (request) => {
		const sequence = ++newest;
		try {
			const value = await request;
			return sequence === newest ? { current: true, value } : { current: false };
		} catch (err) {
			if (sequence === newest) throw err;
			return { current: false };
		}
	};
}
