import { describe, expect, it } from "vitest";
import { createLatest } from "./latest";

function deferred<T>() {
	let resolve!: (value: T) => void;
	let reject!: (err: unknown) => void;
	const promise = new Promise<T>((res, rej) => {
		resolve = res;
		reject = rej;
	});
	return { promise, resolve, reject };
}

describe("createLatest", () => {
	it("marks the only request as current", async () => {
		const latest = createLatest<string>();

		await expect(latest(Promise.resolve("one"))).resolves.toEqual({ current: true, value: "one" });
	});

	it("drops an older reply that arrives after a newer one", async () => {
		const latest = createLatest<string>();
		const older = deferred<string>();
		const newer = deferred<string>();

		const first = latest(older.promise);
		const second = latest(newer.promise);
		newer.resolve("new");
		older.resolve("old");

		await expect(first).resolves.toEqual({ current: false });
		await expect(second).resolves.toEqual({ current: true, value: "new" });
	});

	it("drops an older reply that arrives before a newer one", async () => {
		const latest = createLatest<string>();
		const older = deferred<string>();
		const newer = deferred<string>();

		const first = latest(older.promise);
		const second = latest(newer.promise);
		older.resolve("old");
		await expect(first).resolves.toEqual({ current: false });
		newer.resolve("new");

		await expect(second).resolves.toEqual({ current: true, value: "new" });
	});

	it("swallows an error from an older request", async () => {
		const latest = createLatest<string>();
		const older = deferred<string>();

		const first = latest(older.promise);
		const second = latest(Promise.resolve("new"));
		older.reject(new Error("stale"));

		await expect(first).resolves.toEqual({ current: false });
		await expect(second).resolves.toEqual({ current: true, value: "new" });
	});

	it("rethrows an error from the newest request", async () => {
		const latest = createLatest<string>();

		await expect(latest(Promise.reject(new Error("down")))).rejects.toThrow("down");
	});

	it("keeps separate sequences for separate wrappers", async () => {
		const first = createLatest<string>();
		const second = createLatest<string>();
		const pending = deferred<string>();

		const a = first(pending.promise);
		await expect(second(Promise.resolve("b"))).resolves.toEqual({ current: true, value: "b" });
		pending.resolve("a");

		await expect(a).resolves.toEqual({ current: true, value: "a" });
	});
});
