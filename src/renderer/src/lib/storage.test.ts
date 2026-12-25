import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { UiStorage, type UiStateBackend } from "./storage";

function fakeBackend(saved: Record<string, string> = {}) {
	return {
		load: vi.fn<UiStateBackend["load"]>(async () => saved),
		save: vi.fn<UiStateBackend["save"]>(async () => {})
	};
}

describe("UiStorage", () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.spyOn(console, "error").mockImplementation(() => {});
	});
	afterEach(() => {
		vi.useRealTimers();
		vi.restoreAllMocks();
	});

	it("reads saved values after load", async () => {
		const storage = new UiStorage(fakeBackend({ theme: "light" }));
		await storage.load();
		expect(storage.getItem("theme")).toBe("light");
		expect(storage.getItem("other")).toBeNull();
	});

	it("sends a burst of changes as one batch with only the changed keys", async () => {
		const backend = fakeBackend({ theme: "dark", size: "1" });
		const storage = new UiStorage(backend);
		await storage.load();
		storage.setItem("theme", "dark");
		storage.setItem("size", "2");
		storage.setItem("size", "3");
		await vi.runAllTimersAsync();
		expect(backend.save.mock.calls).toEqual([[{ size: "3" }, false]]);
	});

	it("sends a change made during a save afterwards", async () => {
		const backend = fakeBackend();
		let finish = () => {};
		backend.save.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
		const storage = new UiStorage(backend);
		await storage.load();
		storage.setItem("a", "1");
		await vi.runAllTimersAsync();
		storage.setItem("a", "2");
		await vi.runAllTimersAsync();
		expect(backend.save).toHaveBeenCalledTimes(1);
		finish();
		await vi.runAllTimersAsync();
		expect(backend.save.mock.calls[1]).toEqual([{ a: "2" }, false]);
	});

	it("never saves over stored values when loading failed", async () => {
		const backend = fakeBackend();
		backend.load.mockRejectedValue(new Error("down"));
		const storage = new UiStorage(backend);
		await storage.load();
		storage.setItem("theme", "dark");
		storage.close();
		await vi.runAllTimersAsync();
		expect(storage.getItem("theme")).toBe("dark");
		expect(backend.save).not.toHaveBeenCalled();
	});

	it("keeps a failed batch for the next change", async () => {
		const backend = fakeBackend();
		backend.save.mockRejectedValueOnce(new Error("down"));
		const storage = new UiStorage(backend);
		await storage.load();
		storage.setItem("a", "1");
		await vi.runAllTimersAsync();
		storage.setItem("b", "2");
		await vi.runAllTimersAsync();
		expect(backend.save.mock.calls[1]).toEqual([{ a: "1", b: "2" }, false]);
	});

	it("sends at once when the page closes", async () => {
		const backend = fakeBackend();
		const storage = new UiStorage(backend);
		await storage.load();
		storage.setItem("a", "1");
		storage.close();
		storage.setItem("b", "2");
		expect(backend.save.mock.calls).toEqual([
			[{ a: "1" }, true],
			[{ b: "2" }, true]
		]);
	});
});
