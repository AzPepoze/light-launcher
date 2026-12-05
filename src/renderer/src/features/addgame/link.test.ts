import { describe, expect, it } from "vitest";
import { isLink } from "./link";

describe("isLink", () => {
	it("accepts http and https links, with spaces around them", () => {
		expect(isLink(" https://example.com/game ")).toBe(true);
		expect(isLink("HTTP://example.com")).toBe(true);
	});

	it("reads other text as a name", () => {
		expect(isLink("Portal 2")).toBe(false);
		expect(isLink("example.com")).toBe(false);
	});
});
