/**
 * Collects values by key and hands them to publish once per animation frame.
 * set() resolves after that frame has published, so a caller can read the result right away.
 */
export interface FrameBatch<V> {
	set(key: string, value: V): Promise<void>;
}

export function createFrameBatch<V>(publish: (batch: Map<string, V>) => void): FrameBatch<V> {
	const pending = new Map<string, V>();
	let frame: Promise<void> | null = null;

	function flush(): void {
		if (pending.size === 0) return;
		const batch = new Map(pending);
		pending.clear();
		publish(batch);
	}

	return {
		set(key, value) {
			pending.set(key, value);
			frame ??= new Promise<void>((resolve) => {
				requestAnimationFrame(() => {
					frame = null;
					flush();
					resolve();
				});
			});
			return frame;
		}
	};
}
