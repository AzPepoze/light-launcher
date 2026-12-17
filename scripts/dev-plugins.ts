import { existsSync, readdirSync, readFileSync, watch, type FSWatcher } from "node:fs";
import { basename, join, resolve } from "node:path";
import { createLogger, type Logger } from "@light-launcher/plugin-sdk/logger";

// ============================
// Config
// ============================

const LAUNCHER_ROOT = resolve(import.meta.dir, "..");
const SUITE_ROOT = resolve(LAUNCHER_ROOT, "..");
const PLUGIN_PREFIX = "light-launcher-plugin-";
const DEBOUNCE_MS = 300;
const WATCH_FLAG = "--watch";
const LOG_CATEGORY = "dev";
const LINKED_LINE = /linked for development \S+ \(version ([^)]+)\)/;

// ============================
// Types
// ============================

type PlatformConfig = { buildScript: string; launcher: string };
type Plugin = { id: string; dir: string; log: Logger };

// ============================
// State
// ============================

const PLATFORMS: Record<string, PlatformConfig> = {
	linux: { buildScript: "build:linux", launcher: "bin/light-launcher" },
	win32: { buildScript: "build:windows", launcher: "bin/light-launcher.exe" }
};

const devLog = createLogger(LOG_CATEGORY);
const activeProcesses = new Set<Bun.Subprocess>();

// ============================
// Helpers
// ============================

function formatSeconds(ms: number): string {
	return `${(ms / 1000).toFixed(1)}s`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readManifest(dir: string): Record<string, unknown> | null {
	try {
		const parsed: unknown = JSON.parse(readFileSync(join(dir, "plugin.json"), "utf8"));
		return isRecord(parsed) ? parsed : null;
	} catch {
		return null;
	}
}

function pluginIdFor(dir: string, manifest: Record<string, unknown>): string {
	if (typeof manifest.id === "string") {
		return manifest.id;
	}
	return basename(dir).slice(PLUGIN_PREFIX.length);
}

function parseLinkedVersion(output: string): string | null {
	const match = LINKED_LINE.exec(output);
	return match ? match[1] : null;
}

async function runCommand(
	cmd: string[],
	cwd: string
): Promise<{ exitCode: number; output: string }> {
	const proc = Bun.spawn(cmd, { cwd, stdout: "pipe", stderr: "pipe" });
	activeProcesses.add(proc);
	const stdout = await new Response(proc.stdout).text();
	const stderr = await new Response(proc.stderr).text();
	const exitCode = await proc.exited;
	activeProcesses.delete(proc);
	return { exitCode, output: stdout + stderr };
}

function stopAll(watchers: FSWatcher[]): void {
	for (const watcher of watchers) {
		watcher.close();
	}
	for (const proc of activeProcesses) {
		proc.kill();
	}
	process.exit(0);
}

// ============================
// Main logic
// ============================

function findPlugins(): Plugin[] {
	const plugins: Plugin[] = [];
	for (const entry of readdirSync(SUITE_ROOT, { withFileTypes: true })) {
		if (!entry.isDirectory() || !entry.name.startsWith(PLUGIN_PREFIX)) {
			continue;
		}
		const dir = join(SUITE_ROOT, entry.name);
		const manifest = readManifest(dir);
		if (manifest && isRecord(manifest.entry)) {
			const id = pluginIdFor(dir, manifest);
			plugins.push({ id, dir, log: createLogger(id) });
		}
	}
	return plugins;
}

async function buildPlugin(plugin: Plugin, platform: PlatformConfig): Promise<boolean> {
	const startedAt = performance.now();
	plugin.log.info(`build started: ${platform.buildScript}`);
	const result = await runCommand([process.execPath, "run", platform.buildScript], plugin.dir);
	const duration = formatSeconds(performance.now() - startedAt);
	if (result.exitCode === 0) {
		plugin.log.info(`build finished in ${duration}`);
		return true;
	}
	plugin.log.error(`build failed with exit code ${result.exitCode} after ${duration}`);
	process.stderr.write(result.output);
	return false;
}

async function linkPlugin(plugin: Plugin, platform: PlatformConfig): Promise<boolean> {
	const launcherPath = join(LAUNCHER_ROOT, platform.launcher);
	const result = await runCommand([launcherPath, "plugin", "dev", plugin.dir], LAUNCHER_ROOT);
	if (result.exitCode !== 0) {
		plugin.log.error(`link failed with exit code ${result.exitCode}`);
		process.stderr.write(result.output);
		return false;
	}
	const version = parseLinkedVersion(result.output);
	plugin.log.info(version ? `linked (version ${version})` : "linked");
	return true;
}

function launcherExists(platform: PlatformConfig): boolean {
	const launcherPath = join(LAUNCHER_ROOT, platform.launcher);
	if (existsSync(launcherPath)) {
		return true;
	}
	devLog.error(`launcher not found at ${launcherPath}, run bun run build:launcher:dev first`);
	return false;
}

async function buildAndLinkAll(platform: PlatformConfig, plugins: Plugin[]): Promise<boolean> {
	const startedAt = performance.now();
	const builds = await Promise.all(plugins.map((plugin) => buildPlugin(plugin, platform)));
	if (builds.includes(false)) {
		return false;
	}
	for (const plugin of plugins) {
		if (!(await linkPlugin(plugin, platform))) {
			return false;
		}
	}
	devLog.info(`all plugins built and linked in ${formatSeconds(performance.now() - startedAt)}`);
	return true;
}

function createBuildQueue(plugin: Plugin, platform: PlatformConfig) {
	let running = false;
	let again = false;

	async function request(): Promise<void> {
		if (running) {
			again = true;
			return;
		}
		running = true;
		do {
			again = false;
			await buildPlugin(plugin, platform);
		} while (again);
		running = false;
	}

	return { request };
}

function watchPlugin(plugin: Plugin, platform: PlatformConfig): FSWatcher | null {
	const srcDir = join(plugin.dir, "src");
	if (!existsSync(srcDir)) {
		plugin.log.warn("no src folder, not watched");
		return null;
	}
	const queue = createBuildQueue(plugin, platform);
	let timer: ReturnType<typeof setTimeout> | undefined;
	return watch(srcDir, { recursive: true }, () => {
		clearTimeout(timer);
		timer = setTimeout(() => void queue.request(), DEBOUNCE_MS);
	});
}

function watchAll(platform: PlatformConfig, plugins: Plugin[]): void {
	const watchers = plugins
		.map((plugin) => watchPlugin(plugin, platform))
		.filter((watcher): watcher is FSWatcher => watcher !== null);
	devLog.info(`watching ${watchers.length} plugin(s), press Ctrl+C to stop`);
	process.once("SIGINT", () => stopAll(watchers));
	process.once("SIGTERM", () => stopAll(watchers));
}

// ============================
// Entry point
// ============================

async function main(): Promise<void> {
	const platform = PLATFORMS[process.platform];
	if (!platform) {
		devLog.info(`platform ${process.platform} is not supported, skipping plugin dev`);
		return;
	}
	const plugins = findPlugins();
	if (plugins.length === 0) {
		devLog.warn("no plugins with an entry found next to light-launcher");
		return;
	}
	if (process.argv.includes(WATCH_FLAG)) {
		watchAll(platform, plugins);
		return;
	}
	if (!launcherExists(platform) || !(await buildAndLinkAll(platform, plugins))) {
		process.exit(1);
	}
}

void main();
