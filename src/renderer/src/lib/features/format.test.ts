import { describe, expect, it } from "vitest";
import { ago, bytes, eta, formatBytes, formatDuration, percent, percentLabel, playtime, shortenPath, sizeRange, speed } from "./format";

describe("percentLabel", () => {
	it("rounds to a whole percent and shows a dash when unknown", () => {
		expect(percentLabel(null)).toBe("--");
		expect(percentLabel(0)).toBe("0%");
		expect(percentLabel(41.6)).toBe("42%");
	});
});

describe("sizeRange", () => {
	it("joins done and total and leaves out missing sides", () => {
		expect(sizeRange(1536, 4 * 1024 ** 2)).toBe("1.5 KB / 4.0 MB");
		expect(sizeRange(undefined, 2 * 1024 ** 3)).toBe("2.0 GB");
		expect(sizeRange(1024, null)).toBe("1.0 KB");
		expect(sizeRange(undefined, undefined)).toBe("");
	});
});

describe("bytes", () => {
	it("formats sizes with the right unit", () => {
		expect(bytes(0)).toBe("0 B");
		expect(bytes(512)).toBe("512 B");
		expect(bytes(1536)).toBe("1.5 KB");
		expect(bytes(5 * 1024 ** 2)).toBe("5.0 MB");
		expect(bytes(12 * 1024 ** 3)).toBe("12 GB");
	});

	it("treats invalid numbers as zero", () => {
		expect(bytes(Number.NaN)).toBe("0 B");
		expect(bytes(-4)).toBe("0 B");
	});
});

describe("formatBytes", () => {
	it("keeps one decimal for prefix sizes", () => {
		expect(formatBytes(null)).toBe("--");
		expect(formatBytes(512)).toBe("512 B");
		expect(formatBytes(1536)).toBe("1.5 KB");
		expect(formatBytes(10 * 1024)).toBe("10.0 KB");
		expect(formatBytes(5 * 1024 ** 2)).toBe("5.0 MB");
		expect(formatBytes(2 * 1024 ** 3)).toBe("2.0 GB");
	});
});

describe("speed", () => {
	it("adds a per second suffix", () => {
		expect(speed(2 * 1024 ** 2)).toBe("2.0 MB/s");
	});
});

describe("percent", () => {
	it("clamps to 0..100 and handles empty totals", () => {
		expect(percent(50, 200)).toBe(25);
		expect(percent(300, 200)).toBe(100);
		expect(percent(10, 0)).toBe(0);
	});
});

describe("eta", () => {
	it("shows seconds, minutes and hours", () => {
		expect(eta(null)).toBe("--");
		expect(eta(42)).toBe("42s");
		expect(eta(125)).toBe("2m 05s");
		expect(eta(3900)).toBe("1h 05m");
	});
});

describe("playtime", () => {
	it("shows minutes and hours", () => {
		expect(playtime(30)).toBe("0 min");
		expect(playtime(45 * 60)).toBe("45 min");
		expect(playtime(3 * 3600 + 5 * 60)).toBe("3h 5m");
	});
});

describe("ago", () => {
	const now = Date.parse("2026-05-01T12:00:00Z");

	it("describes elapsed time", () => {
		expect(ago(null, now)).toBe("never");
		expect(ago("not a date", now)).toBe("never");
		expect(ago("2026-05-01T11:59:40Z", now)).toBe("just now");
		expect(ago("2026-05-01T11:30:00Z", now)).toBe("30m ago");
		expect(ago("2026-05-01T09:00:00Z", now)).toBe("3h ago");
		expect(ago("2026-04-28T12:00:00Z", now)).toBe("3d ago");
	});
});

const DURATION_SECONDS = [0, 5, 59, 60, 61, 3599, 3600, 3661, 90061];

describe("formatDuration short", () => {
	it("shows one unit and drops seconds once there are minutes", () => {
		const expected = ["0s", "5s", "59s", "1m", "1m", "59m", "1h 0m", "1h 1m", "25h 1m"];
		expect(DURATION_SECONDS.map((seconds) => formatDuration(seconds, "short"))).toEqual(expected);
	});

	it("floors fractions and clamps negative input to zero", () => {
		expect(formatDuration(61.9, "short")).toBe("1m");
		expect(formatDuration(-5, "short")).toBe("0s");
	});
});

describe("formatDuration precise", () => {
	it("keeps seconds next to minutes and drops them next to hours", () => {
		const expected = ["0s", "5s", "59s", "1m 0s", "1m 1s", "59m 59s", "1h 0m", "1h 1m", "25h 1m"];
		expect(DURATION_SECONDS.map((seconds) => formatDuration(seconds, "precise"))).toEqual(expected);
	});

	it("floors fractions and clamps negative input to zero", () => {
		expect(formatDuration(61.9, "precise")).toBe("1m 1s");
		expect(formatDuration(-5, "precise")).toBe("0s");
	});
});

describe("formatDuration elapsed", () => {
	it("pads seconds and never shows hours", () => {
		const expected = ["00s", "05s", "59s", "1m 00s", "1m 01s", "59m 59s", "60m 00s", "61m 01s", "1501m 01s"];
		expect(DURATION_SECONDS.map((seconds) => formatDuration(seconds, "elapsed"))).toEqual(expected);
	});

	it("floors fractions and clamps negative input to zero", () => {
		expect(formatDuration(61.9, "elapsed")).toBe("1m 01s");
		expect(formatDuration(-5, "elapsed")).toBe("00s");
	});
});

describe("shortenPath", () => {
	it("keeps short paths whole and shortens long ones around an ellipsis", () => {
		expect(shortenPath("/home/u/a", 5)).toBe("/home/u/a");
		expect(shortenPath("/mnt/d/Games/Prefixes/Witcher/pfx", 5)).toBe("/mnt/…/Witcher/pfx");
	});
});
