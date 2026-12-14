import { describe, expect, it } from "vitest";
import { clamp } from "./math";

describe("clamp", () => {
	it("keeps a value inside the range", () => {
		expect(clamp(5, 0, 10)).toBe(5);
		expect(clamp(0, 0, 10)).toBe(0);
		expect(clamp(10, 0, 10)).toBe(10);
	});

	it("moves a value below or above the range to the nearest edge", () => {
		expect(clamp(-3, 0, 10)).toBe(0);
		expect(clamp(42, 0, 10)).toBe(10);
	});

	it("works with negative ranges and fractions", () => {
		expect(clamp(-50, -20, 20)).toBe(-20);
		expect(clamp(0.25, 0, 1)).toBe(0.25);
		expect(clamp(1.5, 0, 1)).toBe(1);
	});
});
