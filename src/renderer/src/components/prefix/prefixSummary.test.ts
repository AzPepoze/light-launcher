import { describe, expect, it } from "vitest";
import { formatGamesLinked, formatPrefixCount, runtimeLabel } from "./prefixSummary";

describe("formatPrefixCount", () => {
	it("uses the singular for one prefix", () => {
		expect(formatPrefixCount(0)).toBe("0 prefixes");
		expect(formatPrefixCount(1)).toBe("1 prefix");
		expect(formatPrefixCount(3)).toBe("3 prefixes");
	});
});

describe("formatGamesLinked", () => {
	it("words the count for zero, one and many games", () => {
		expect(formatGamesLinked(0)).toBe("0 games");
		expect(formatGamesLinked(1)).toBe("1 game linked");
		expect(formatGamesLinked(4)).toBe("4 games linked");
	});
});

describe("runtimeLabel", () => {
	it("shows the Proton name only when it is installed", () => {
		expect(runtimeLabel("GE-Proton9", true)).toBe("GE-Proton9");
		expect(runtimeLabel("GE-Proton9", false)).toBe("Saved runtime not installed");
		expect(runtimeLabel("", false)).toBe("No runtime selected");
	});
});
