import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GetExeIcon, GetImageBase64 } from "@lib/api";
import {
	deprioritizeExeIcon,
	hasLibraryCover,
	loadExeIcon,
	loadGameIcon,
	needsExeIcon,
	watchExeIcon
} from "./iconService";

vi.mock("@lib/api", () => ({
	GetExeIcon: vi.fn(),
	GetImageBase64: vi.fn()
}));

const exePath = "C:/Games/game.exe";

const CONCURRENCY = 12;
const FAILED_RETRY_MS = 60_000;

interface Pending {
	path: string;
	finish: (icon: string) => void;
}

let pending: Pending[] = [];
let started: string[] = [];

/** Every extraction stays open until a test finishes it, so the queue order is visible. */
function holdExtractions() {
	vi.mocked(GetExeIcon).mockImplementation(
		(path: string) =>
			new Promise<string>((resolve) => {
				started.push(path);
				pending.push({ path, finish: resolve });
			})
	);
}

async function flush() {
	await new Promise((resolve) => setTimeout(resolve, 0));
}

/** Finishes the oldest open extraction and lets the queue start the next one. */
async function finishOldest(icon = "data:image/png;base64,ok") {
	const next = pending.shift();
	next?.finish(icon);
	await flush();
}

/** Fills every extraction slot with high requests so later requests wait in the queue. */
async function saturate(prefix: string) {
	for (let index = 0; index < CONCURRENCY; index++) {
		void loadExeIcon(`C:/${prefix}/busy-${index}.exe`, "high");
	}
	await flush();
}

async function drainQueue() {
	while (pending.length > 0) {
		pending.forEach((item) => item.finish(""));
		pending = [];
		await flush();
	}
}

describe("needsExeIcon", () => {
	it("is false when the game has a remote or cached cover", () => {
		expect(needsExeIcon({ cover: "https://example.test/cover.jpg" })).toBe(false);
		expect(needsExeIcon({ coverLocal: "covers/1.jpg" })).toBe(false);
	});

	it("is true when the game has no cover", () => {
		expect(needsExeIcon({ cover: null, coverLocal: null })).toBe(true);
		expect(needsExeIcon({})).toBe(true);
	});
});

describe("hasLibraryCover", () => {
	it("reads both cover fields", () => {
		expect(hasLibraryCover({ cover: "https://example.test/cover.jpg" })).toBe(true);
		expect(hasLibraryCover({ coverLocal: "covers/1.jpg" })).toBe(true);
		expect(hasLibraryCover({ cover: "", coverLocal: null })).toBe(false);
	});
});

describe("loadGameIcon", () => {
	beforeEach(() => {
		vi.mocked(GetExeIcon).mockReset();
		vi.mocked(GetImageBase64).mockReset();
	});

	it("never calls GetExeIcon for a game with a cover", async () => {
		vi.mocked(GetExeIcon).mockResolvedValue("data:image/png;base64,exe");

		const result = await loadGameIcon(exePath, null, "low", true);

		expect(GetExeIcon).not.toHaveBeenCalled();
		expect(result).toEqual({ icon: "", source: null });
	});

	it("does not fall back to GetExeIcon when the custom icon fails for a game with a cover", async () => {
		vi.mocked(GetImageBase64).mockRejectedValue(new Error("missing"));
		vi.mocked(GetExeIcon).mockResolvedValue("data:image/png;base64,exe");

		const result = await loadGameIcon(exePath, "C:/icons/custom.png", "high", true);

		expect(GetExeIcon).not.toHaveBeenCalled();
		expect(result.source).toBeNull();
	});

	it("uses the custom icon first when it loads", async () => {
		vi.mocked(GetImageBase64).mockResolvedValue("data:image/png;base64,custom");
		vi.mocked(GetExeIcon).mockResolvedValue("data:image/png;base64,exe");

		const result = await loadGameIcon(exePath, "C:/icons/custom.png", "high", true);

		expect(result).toEqual({ icon: "data:image/png;base64,custom", source: "custom" });
		expect(GetExeIcon).not.toHaveBeenCalled();
	});

	it("extracts the exe icon for a game without a cover", async () => {
		vi.mocked(GetExeIcon).mockResolvedValue("data:image/png;base64,exe");

		const result = await loadGameIcon(exePath, null, "high", false);

		expect(GetExeIcon).toHaveBeenCalledWith(exePath);
		expect(result).toEqual({ icon: "data:image/png;base64,exe", source: "exe" });
	});
});

describe("exe icon queue", () => {
	beforeEach(() => {
		vi.mocked(GetExeIcon).mockReset();
		started = [];
		pending = [];
		holdExtractions();
	});

	afterEach(async () => {
		await drainQueue();
		vi.restoreAllMocks();
	});

	it("serves the newest high request first", async () => {
		await saturate("lifo");
		void loadExeIcon("C:/lifo/first.exe", "high");
		void loadExeIcon("C:/lifo/second.exe", "high");
		void loadExeIcon("C:/lifo/third.exe", "high");

		await finishOldest();

		expect(started.at(-1)).toBe("C:/lifo/third.exe");
	});

	it("lifts a queued low item when a high request asks for it", async () => {
		await saturate("promote");
		void loadExeIcon("C:/promote/low.exe", "low");
		void loadExeIcon("C:/promote/other-high.exe", "high");

		void loadExeIcon("C:/promote/low.exe", "high");
		await finishOldest();

		expect(started.at(-1)).toBe("C:/promote/low.exe");
	});

	it("leaves a queued low item alone when a low request asks again", async () => {
		await saturate("stay-low");
		void loadExeIcon("C:/stay-low/a.exe", "low");
		void loadExeIcon("C:/stay-low/b.exe", "high");

		void loadExeIcon("C:/stay-low/a.exe", "low");
		await finishOldest();

		expect(started.at(-1)).toBe("C:/stay-low/b.exe");
	});

	it("drops a queued high item back to low so another high item goes first", async () => {
		await saturate("deprio");
		void loadExeIcon("C:/deprio/left.exe", "high");
		void loadExeIcon("C:/deprio/on-screen.exe", "high");

		deprioritizeExeIcon("C:/deprio/left.exe");
		await finishOldest();

		expect(started.at(-1)).toBe("C:/deprio/on-screen.exe");
		expect(started).not.toContain("C:/deprio/left.exe");
	});

	it("keeps a high item while another visible requester still holds it", async () => {
		await saturate("holds");
		void loadExeIcon("C:/holds/other.exe", "high");
		void loadExeIcon("C:/holds/shared.exe", "high");
		watchExeIcon("C:/holds/shared.exe");
		watchExeIcon("C:/holds/shared.exe");

		deprioritizeExeIcon("C:/holds/shared.exe");
		await finishOldest();

		expect(started.at(-1)).toBe("C:/holds/shared.exe");
	});

	it("demotes a queued item once its last visible requester leaves", async () => {
		await saturate("released");
		void loadExeIcon("C:/released/other.exe", "high");
		void loadExeIcon("C:/released/shared.exe", "high");
		watchExeIcon("C:/released/shared.exe");
		watchExeIcon("C:/released/shared.exe");

		deprioritizeExeIcon("C:/released/shared.exe");
		deprioritizeExeIcon("C:/released/shared.exe");
		await finishOldest();

		expect(started.at(-1)).toBe("C:/released/other.exe");
	});

	it("ignores deprioritize for an item that is not queued", () => {
		expect(() => deprioritizeExeIcon("C:/deprio/never-requested.exe")).not.toThrow();
	});

	it("retries a failed extraction after the retry delay", async () => {
		const now = vi.spyOn(Date, "now").mockReturnValue(1_000);
		vi.mocked(GetExeIcon).mockImplementation(async () => "");
		expect(await loadExeIcon("C:/retry/broken.exe")).toBe("");

		vi.mocked(GetExeIcon).mockImplementation(async () => "data:image/png;base64,fixed");
		expect(await loadExeIcon("C:/retry/broken.exe")).toBe("");
		expect(GetExeIcon).toHaveBeenCalledTimes(1);

		now.mockReturnValue(1_000 + FAILED_RETRY_MS);
		expect(await loadExeIcon("C:/retry/broken.exe")).toBe("data:image/png;base64,fixed");
		expect(GetExeIcon).toHaveBeenCalledTimes(2);
	});
});
