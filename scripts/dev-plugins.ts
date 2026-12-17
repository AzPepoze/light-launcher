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
type CommandResult = { exitCode: number; output: string };
type BuildResult = { ok: boolean };

// ============================
// State
// ============================

const PLATFORMS: Record<string, PlatformConfig> = {
  linux: { buildScript: "build:linux", launcher: "bin/light-launcher" },
  win32: { buildScript: "build:windows", launcher: "bin/light-launcher.exe" },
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

function currentPlatform(): PlatformConfig | undefined {
  return PLATFORMS[process.platform];
}

function readManifest(dir: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(readFileSync(join(dir, "plugin.json"), "utf8"));
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function hasEntry(manifest: Record<string, unknown>): boolean {
  return isRecord(manifest.entry);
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

async function readOutput(proc: Bun.Subprocess): Promise<string> {
  const stdout = await new Response(proc.stdout).text();
  const stderr = await new Response(proc.stderr).text();
  return stdout + stderr;
}

async function runCommand(cmd: string[], cwd: string, capture: boolean): Promise<CommandResult> {
  const stdio = capture ? "pipe" : "inherit";
  const proc = Bun.spawn(cmd, { cwd, stdout: stdio, stderr: stdio });
  activeProcesses.add(proc);
  const output = capture ? await readOutput(proc) : "";
  const exitCode = await proc.exited;
  activeProcesses.delete(proc);
  return { exitCode, output };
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
  const entries = readdirSync(SUITE_ROOT, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory() || !entry.name.startsWith(PLUGIN_PREFIX)) {
      continue;
    }
    const dir = join(SUITE_ROOT, entry.name);
    const manifest = readManifest(dir);
    if (manifest && hasEntry(manifest)) {
      const id = pluginIdFor(dir, manifest);
      plugins.push({ id, dir, log: createLogger(id) });
    }
  }
  return plugins;
}

async function buildPlugin(plugin: Plugin, platform: PlatformConfig): Promise<BuildResult> {
  const startedAt = performance.now();
  plugin.log.info(`build started: ${platform.buildScript}`);
  const result = await runCommand([process.execPath, "run", platform.buildScript], plugin.dir, true);
  const duration = formatSeconds(performance.now() - startedAt);
  if (result.exitCode === 0) {
    plugin.log.info(`build finished in ${duration}`);
    return { ok: true };
  }
  plugin.log.error(`build failed with exit code ${result.exitCode} after ${duration}`);
  process.stderr.write(result.output);
  return { ok: false };
}

async function linkPlugin(plugin: Plugin, platform: PlatformConfig): Promise<boolean> {
  const launcherPath = join(LAUNCHER_ROOT, platform.launcher);
  const result = await runCommand([launcherPath, "plugin", "dev", plugin.dir], LAUNCHER_ROOT, true);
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

async function runDefault(platform: PlatformConfig, plugins: Plugin[]): Promise<boolean> {
  const startedAt = performance.now();
  if (!launcherExists(platform)) {
    return false;
  }
  const buildResults = await Promise.all(plugins.map((plugin) => buildPlugin(plugin, platform)));
  if (buildResults.some((result) => !result.ok)) {
    return false;
  }
  for (const plugin of plugins) {
    const linked = await linkPlugin(plugin, platform);
    if (!linked) {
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

function runWatch(platform: PlatformConfig, plugins: Plugin[]): void {
  const watchers: FSWatcher[] = [];
  for (const plugin of plugins) {
    const watcher = watchPlugin(plugin, platform);
    if (watcher) {
      watchers.push(watcher);
    }
  }
  devLog.info(`watching ${watchers.length} plugin(s), press Ctrl+C to stop`);
  process.once("SIGINT", () => stopAll(watchers));
  process.once("SIGTERM", () => stopAll(watchers));
}

// ============================
// Entry point
// ============================

async function main(): Promise<void> {
  const platform = currentPlatform();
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
    runWatch(platform, plugins);
    return;
  }
  const ok = await runDefault(platform, plugins);
  if (!ok) {
    process.exit(1);
  }
}

main();
