import { describe, expect, it } from "vitest";
import { DEFAULT_LAUNCH_OPTIONS } from "@lib/constants";
import { launchOptionsForGame } from "./launchSettings";

const BASE = { title: "Foo", exePath: "/games/foo/foo.exe", localConfig: null };

describe("launchOptionsForGame", () => {
	it("returns the saved config when the game has one", () => {
		const saved = {
			...structuredClone(DEFAULT_LAUNCH_OPTIONS),
			Name: "Saved",
			LauncherPath: "/x.exe"
		};
		expect(launchOptionsForGame({ ...BASE, localConfig: saved })).toBe(saved);
	});

	it("builds defaults from the game title and exe when there is no saved config", () => {
		const options = launchOptionsForGame(BASE);
		expect(options.Name).toBe("Foo");
		expect(options.LauncherPath).toBe("/games/foo/foo.exe");
		expect(options.GamePath).toBe("/games/foo/foo.exe");
		expect(options.CustomArgs).toBe(DEFAULT_LAUNCH_OPTIONS.CustomArgs);
	});

	it("does not share the Extras object with the defaults", () => {
		const options = launchOptionsForGame(BASE);
		options.Extras.EnableMangoHud = true;
		options.Extras.Lsfg.Enabled = true;
		expect(DEFAULT_LAUNCH_OPTIONS.Extras.EnableMangoHud).toBe(false);
		expect(DEFAULT_LAUNCH_OPTIONS.Extras.Lsfg.Enabled).toBe(false);
	});

	it("uses empty paths when the game has no exe", () => {
		const options = launchOptionsForGame({ ...BASE, exePath: null });
		expect(options.LauncherPath).toBe("");
		expect(options.GamePath).toBe("");
	});
});
