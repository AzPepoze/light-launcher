import { describe, expect, it } from "vitest";
import { splitPath } from "./paths";

describe("splitPath", () => {
	it("splits a POSIX path into folder and name", () => {
		expect(splitPath("/games/example/run.exe")).toEqual({
			folder: "/games/example",
			name: "run.exe"
		});
	});

	it("splits a Windows path into folder and name", () => {
		expect(splitPath("C:\\Games\\run.exe")).toEqual({ folder: "C:\\Games", name: "run.exe" });
	});

	it("keeps a bare file name with an empty folder", () => {
		expect(splitPath("run.exe")).toEqual({ folder: "", name: "run.exe" });
	});
});
