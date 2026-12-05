import { describe, expect, it } from "vitest";
import { isSaveShortcut, type SaveKeyEvent } from "./saveShortcut";

function key(overrides: Partial<SaveKeyEvent>): SaveKeyEvent {
	return { key: "s", ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...overrides };
}

describe("isSaveShortcut", () => {
	it("matches Ctrl+S and Cmd+S in either letter case", () => {
		expect(isSaveShortcut(key({ ctrlKey: true }))).toBe(true);
		expect(isSaveShortcut(key({ metaKey: true }))).toBe(true);
		expect(isSaveShortcut(key({ ctrlKey: true, key: "S" }))).toBe(true);
	});

	it("ignores a plain S key", () => {
		expect(isSaveShortcut(key({}))).toBe(false);
	});

	it("ignores S with Alt or Shift added", () => {
		expect(isSaveShortcut(key({ ctrlKey: true, altKey: true }))).toBe(false);
		expect(isSaveShortcut(key({ ctrlKey: true, shiftKey: true }))).toBe(false);
	});

	it("ignores other keys with Ctrl", () => {
		expect(isSaveShortcut(key({ ctrlKey: true, key: "k" }))).toBe(false);
	});
});
