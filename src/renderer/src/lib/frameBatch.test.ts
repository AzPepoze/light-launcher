import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFrameBatch } from "./frameBatch";

let frames: Array<() => void> = [];

function runFrame() {
	const callbacks = frames;
	frames = [];
	callbacks.forEach((callback) => callback());
}

describe("createFrameBatch", () => {
	beforeEach(() => {
		frames = [];
		vi.stubGlobal("requestAnimationFrame", (callback: () => void) => {
			frames.push(callback);
			return frames.length;
		});
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("publishes many values in one call on the next frame", async () => {
		const publish = vi.fn();
		const batch = createFrameBatch<string>(publish);

		const sets = Array.from({ length: 50 }, (_, index) => batch.set(`key-${index}`, `v${index}`));
		expect(frames).toHaveLength(1);
		expect(publish).not.toHaveBeenCalled();

		runFrame();
		await Promise.all(sets);

		expect(publish).toHaveBeenCalledTimes(1);
		const published = publish.mock.calls[0][0] as Map<string, string>;
		expect(published.size).toBe(50);
		expect(published.get("key-7")).toBe("v7");
	});

	it("resolves each set only after its frame has published", async () => {
		const publish = vi.fn();
		const batch = createFrameBatch<string>(publish);
		let done = false;
		const set = batch.set("one", "1").then(() => {
			done = true;
		});

		expect(done).toBe(false);
		runFrame();
		await set;

		expect(done).toBe(true);
		expect(publish).toHaveBeenCalledTimes(1);
	});

	it("keeps the last value for a key set twice in one frame", async () => {
		const publish = vi.fn();
		const batch = createFrameBatch<string>(publish);
		void batch.set("same", "first");
		const second = batch.set("same", "second");

		runFrame();
		await second;

		const published = publish.mock.calls[0][0] as Map<string, string>;
		expect(published.get("same")).toBe("second");
	});

	it("starts a new frame for values set after a flush", async () => {
		const publish = vi.fn();
		const batch = createFrameBatch<string>(publish);
		const first = batch.set("a", "1");
		runFrame();
		await first;

		const second = batch.set("b", "2");
		expect(frames).toHaveLength(1);
		runFrame();
		await second;

		expect(publish).toHaveBeenCalledTimes(2);
	});
});
