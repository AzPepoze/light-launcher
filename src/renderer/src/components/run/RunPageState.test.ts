import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { RunPageState as RunPageStateType } from "./RunPageState.svelte";

// The Svelte flush is replaced by a runner: every tick re-runs the registered effects until they settle.
const effects = vi.hoisted(() => [] as Array<() => void>);
const DLL = "/games/Lossless.dll";
const detectDll = vi.hoisted(() => vi.fn(async () => DLL));

vi.mock("svelte", () => ({
	tick: async () => {
		for (let pass = 0; pass < 3; pass++) for (const effect of effects) effect();
	}
}));
vi.mock("@lib/api", () => ({
	PickFile: vi.fn(),
	PickFolder: vi.fn(),
	SaveGameConfig: vi.fn(),
	LoadPrefixConfig: vi.fn(async () => null),
	DetectLosslessDll: detectDll
}));
vi.mock("@lib/runService", () => ({
	initializeRunPage: vi.fn(async () => ({
		baseDir: "/base",
		gpuList: [],
		protonVersions: [],
		protonOptions: [],
		availablePrefixes: ["Default"],
		systemStatus: { hasGamescope: false, hasMangoHud: false, hasGameMode: false, hasVulkanInfo: false },
		launcherIcon: "",
		gameIcon: "",
		mainExePath: ""
	}))
}));
vi.mock("@lib/runConfig", () => ({ loadConfigForGame: vi.fn(), loadConfigForPrefix: vi.fn() }));
vi.mock("@lib/formService", () => ({
	createLaunchOptions: () => ({
		Name: "Default",
		ProtonPath: "",
		PrefixPath: "",
		LauncherPath: "",
		GamePath: "",
		UseCustomProton: false,
		UseGamePath: false,
		Extras: { Lsfg: { DllPath: "" } }
	})
}));
vi.mock("@lib/logger", () => ({
	createLogger: () => ({ debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() })
}));
vi.mock("@lib/plainMessage", () => ({ plainMessage: (value: unknown) => String(value) }));
vi.mock("@stores/notificationStore", () => ({ notifications: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@stores/runState", () => ({ runState: { set: vi.fn(), get: vi.fn() } }));
vi.mock("@stores/platformStore", () => ({
	currentFeatures: () => ({ proton: false, prefix: false, lsfg: true, gamescope: false, mangoHud: false, gameMode: false })
}));

let RunPageState: typeof RunPageStateType;

beforeAll(async () => {
	vi.stubGlobal("$state", <T>(value: T): T => value);
	vi.stubGlobal("$effect", (fn: () => void) => {
		effects.push(fn);
	});
	const module = await import("./RunPageState.svelte");
	RunPageState = module.RunPageState;
});

beforeEach(() => {
	effects.length = 0;
	detectDll.mockClear();
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 60));

describe("RunPageState Lossless.dll default", () => {
	it("stays clean when the form fills in the detected dll after load", async () => {
		const state = new RunPageState();
		await state.initialize();
		await settle();
		if (!state.options.Extras.Lsfg.DllPath) state.options.Extras.Lsfg.DllPath = DLL;
		for (const effect of effects) effect();

		expect(state.options.Extras.Lsfg.DllPath).toBe(DLL);
		expect(state.isDirty).toBe(false);
	});

	it("keeps a dll the profile already has", async () => {
		const state = new RunPageState();
		state.options.Extras.Lsfg.DllPath = "/custom/Lossless.dll";
		await state.initialize();

		expect(state.options.Extras.Lsfg.DllPath).toBe("/custom/Lossless.dll");
		expect(detectDll).not.toHaveBeenCalled();
	});
});
