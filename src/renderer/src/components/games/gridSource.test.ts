import { describe, expect, it } from "vitest";
import { arraySource } from "./gridSource";

describe("arraySource", () => {
	it("reports the array length as the total", () => {
		expect(arraySource(["a", "b", "c"]).total).toBe(3);
	});

	it("returns the item at an index, or null past the end", () => {
		const source = arraySource(["a", "b"]);
		expect(source.itemAt(1)).toBe("b");
		expect(source.itemAt(2)).toBeNull();
		expect(source.itemAt(-1)).toBeNull();
	});

	it("is empty for an empty array", () => {
		const source = arraySource([]);
		expect(source.total).toBe(0);
		expect(source.itemAt(0)).toBeNull();
	});
});
