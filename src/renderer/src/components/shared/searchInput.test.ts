import { describe, expect, it } from "vitest";
import { isEscapeClear } from "./searchInput";

describe("isEscapeClear", () => {
	it("clears a non-empty box on Escape", () => {
		expect(isEscapeClear("Escape", "tower")).toBe(true);
	});

	it("leaves an empty box alone so Escape can reach the parent", () => {
		expect(isEscapeClear("Escape", "")).toBe(false);
	});

	it("ignores other keys", () => {
		expect(isEscapeClear("Enter", "tower")).toBe(false);
	});
});
