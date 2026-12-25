import type { LaunchOptions, PlatformFeatures } from "@shared";
import { describe, expect, it } from "vitest";
import { DEFAULT_LAUNCH_OPTIONS } from "@lib/constants";
import { baseName, launchChain } from "./launchChain";

const ALL: PlatformFeatures = {
	proton: true,
	prefix: true,
	lsfg: true,
	gamescope: true,
	mangoHud: true,
	gameMode: true,
	liveTerminalLogs: true
};

const NONE: PlatformFeatures = {
	...ALL,
	proton: false,
	lsfg: false,
	gamescope: false,
	mangoHud: false,
	gameMode: false
};

function withOptions(
	patch: Partial<LaunchOptions>,
	extras: Record<string, unknown> = {}
): LaunchOptions {
	const base = structuredClone(DEFAULT_LAUNCH_OPTIONS) as LaunchOptions;
	return { ...base, ...patch, Extras: { ...base.Extras, ...extras } } as LaunchOptions;
}

describe("baseName", () => {
	it("takes the last part of a POSIX or Windows path", () => {
		expect(baseName("/games/Foo/Launcher.exe")).toBe("Launcher.exe");
		expect(baseName("C:\\Games\\Foo\\Launcher.exe")).toBe("Launcher.exe");
	});

	it("returns an empty string for an empty path", () => {
		expect(baseName("")).toBe("");
	});
});

describe("launchChain", () => {
	it("is only the launcher when no tool is enabled", () => {
		const options = withOptions({
			LauncherPath: "/games/Foo/Launcher.exe",
			ProtonPath: "GE-Proton9-1"
		});
		expect(launchChain(options, NONE)).toEqual(["Launcher.exe"]);
	});

	it("lists the enabled tools in order, then the launcher", () => {
		const options = withOptions(
			{ LauncherPath: "/games/Foo/Launcher.exe", ProtonPath: "/proton/GE-Proton9-1" },
			{
				Gamescope: { Enabled: true, Width: "1920", Height: "1080", RefreshRate: "60" },
				EnableMangoHud: true,
				EnableGamemode: true,
				Lsfg: { ...DEFAULT_LAUNCH_OPTIONS.Extras.Lsfg, Enabled: true }
			}
		);
		expect(launchChain(options, ALL)).toEqual([
			"GE-Proton9-1",
			"Gamescope",
			"MangoHud",
			"GameMode",
			"LSFG-VK",
			"Launcher.exe"
		]);
	});

	it("skips a tool the platform does not support even when its option is on", () => {
		const options = withOptions({ LauncherPath: "/a/b.exe" }, { EnableMangoHud: true });
		expect(launchChain(options, { ...ALL, mangoHud: false })).toEqual(["b.exe"]);
	});

	it("skips the Proton step when the Proton feature is off", () => {
		const options = withOptions({ LauncherPath: "/a/b.exe", ProtonPath: "GE-Proton9-1" });
		expect(launchChain(options, { ...ALL, proton: false })).toEqual(["b.exe"]);
	});

	it("omits the launcher step when no launcher is set", () => {
		const options = withOptions({ LauncherPath: "", ProtonPath: "" }, { EnableGamemode: true });
		expect(launchChain(options, ALL)).toEqual(["GameMode"]);
	});
});
