import { describe, expect, it } from "vitest";
import { isInLibrary, pathKey } from "./pathKey";

describe("pathKey", () => {
	it("matches slashes, case and spaces", () => {
		expect(pathKey("  C:\\Games\\Foo.EXE ")).toBe("c:/games/foo.exe");
		expect(pathKey("/mnt/Games/foo.exe")).toBe("/mnt/games/foo.exe");
	});
});

describe("isInLibrary", () => {
	it("finds a path written another way", () => {
		expect(isInLibrary("/MNT/games/Foo.exe", ["/mnt/games/foo.exe"])).toBe(true);
		expect(isInLibrary("/mnt/games/bar.exe", ["/mnt/games/foo.exe"])).toBe(false);
	});
});
