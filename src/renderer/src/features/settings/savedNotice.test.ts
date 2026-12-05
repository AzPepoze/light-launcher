import { describe, expect, it } from "vitest";
import { SAVED_NOTICE_GAP_MS, savedNoticeDue } from "./savedNotice";

describe("savedNoticeDue", () => {
	it("is due when no notice was shown yet", () => {
		expect(savedNoticeDue(Number.NEGATIVE_INFINITY, 1_000)).toBe(true);
	});

	it("waits out the gap after the last notice", () => {
		expect(savedNoticeDue(1_000, 1_000 + SAVED_NOTICE_GAP_MS - 1)).toBe(false);
		expect(savedNoticeDue(1_000, 1_000 + SAVED_NOTICE_GAP_MS)).toBe(true);
	});
});
