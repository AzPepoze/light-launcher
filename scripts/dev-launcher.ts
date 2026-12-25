import { join, resolve } from "node:path";
import { createLogger } from "@light-launcher/plugin-sdk/logger";
import { waitForUrl } from "./wait-for-url";

// ============================
// Config
// ============================

const LAUNCHER_ROOT = resolve(import.meta.dir, "..");
const VITE_URL = "http://localhost:9245/";
const WAIT_TIMEOUT_MS = 30_000;
const DEV_TOKEN = "dev";
const PORT = "9246";
const UI_DIR = "src/renderer";
const WEB_FLAG = "--web";
const LOG_CATEGORY = "dev";

// ============================
// State
// ============================

const devLog = createLogger(LOG_CATEGORY);

// ============================
// Helpers
// ============================

function launcherBinary(): string {
	const name = process.platform === "win32" ? "light-launcher.exe" : "light-launcher";
	return join(LAUNCHER_ROOT, "bin", name);
}

function launcherEnv(): Record<string, string | undefined> {
	if (process.platform === "win32") {
		return process.env;
	}
	return { ...process.env, FORCE_COLOR: "1" };
}

function launcherArgs(): string[] {
	const args = [];
	if (process.argv.includes(WEB_FLAG)) {
		args.push(WEB_FLAG);
	}
	return [...args, "--dev-token", DEV_TOKEN, "--port", PORT, "--ui", UI_DIR];
}

// ============================
// Main logic
// ============================

async function waitForVite(): Promise<boolean> {
	const ready = await waitForUrl(VITE_URL, WAIT_TIMEOUT_MS);
	if (!ready) {
		devLog.error(`timed out after ${WAIT_TIMEOUT_MS / 1000} seconds waiting for ${VITE_URL}`);
	}
	return ready;
}

async function runLauncher(): Promise<number> {
	const proc = Bun.spawn([launcherBinary(), ...launcherArgs()], {
		cwd: LAUNCHER_ROOT,
		env: launcherEnv(),
		stdin: "inherit",
		stdout: "inherit",
		stderr: "inherit"
	});
	return proc.exited;
}

// ============================
// Entry point
// ============================

async function main(): Promise<void> {
	if (!(await waitForVite())) {
		process.exit(1);
	}
	process.exit(await runLauncher());
}

void main();
