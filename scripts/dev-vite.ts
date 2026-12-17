import { join, resolve } from "node:path";
import { createLogger as createViteLogger, createServer, type Logger as ViteLogger, type ViteDevServer } from "vite";
import { createLogger } from "@light-launcher/plugin-sdk/logger";

// ============================
// Config
// ============================

const REPO_ROOT = resolve(import.meta.dir, "..");
const RENDERER_ROOT = join(REPO_ROOT, "src/renderer");
const RENDERER_CONFIG = join(RENDERER_ROOT, "vite.config.ts");
const LOG_CATEGORY = "vite";
const ANSI_PATTERN = /\u001b\[[0-9;]*[A-Za-z]/g;
const SHUTDOWN_SIGNALS = ["SIGINT", "SIGTERM"] as const;
const LAUNCHER_DOWN_MARKERS = ["http proxy error", "ECONNREFUSED"] as const;
const LAUNCHER_DOWN_MESSAGE = "launcher not reachable yet, /api calls will fail until it starts";

// ============================
// State
// ============================

const viteLog = createLogger(LOG_CATEGORY);
let launcherDownLogged = false;

// ============================
// Helpers
// ============================

function stripAnsi(message: string): string {
  return message.replace(ANSI_PATTERN, "");
}

function isLauncherDown(message: string): boolean {
  return LAUNCHER_DOWN_MARKERS.every((marker) => message.includes(marker));
}

function warnLauncherDownOnce(): void {
  if (launcherDownLogged) {
    return;
  }
  launcherDownLogged = true;
  viteLog.warn(LAUNCHER_DOWN_MESSAGE);
}

function reportError(message: string): void {
  const clean = stripAnsi(message);
  if (isLauncherDown(clean)) {
    warnLauncherDownOnce();
    return;
  }
  viteLog.error(clean);
}

function toViteLogger(): ViteLogger {
  const base = createViteLogger();
  return {
    info: () => {},
    warn: (message) => viteLog.warn(stripAnsi(message)),
    warnOnce: (message) => viteLog.warn(stripAnsi(message)),
    error: (message) => reportError(message),
    clearScreen: () => {},
    hasErrorLogged: (error) => base.hasErrorLogged(error),
    hasWarned: false,
  };
}

function stopOnSignal(server: ViteDevServer): void {
  for (const signal of SHUTDOWN_SIGNALS) {
    process.once(signal, () => {
      void server.close().then(() => process.exit(0));
    });
  }
}

// ============================
// Main logic
// ============================

async function startServer(): Promise<ViteDevServer> {
  const server = await createServer({
    configFile: RENDERER_CONFIG,
    root: RENDERER_ROOT,
    clearScreen: false,
    customLogger: toViteLogger(),
  });
  await server.listen();
  viteLog.info(`ready on ${server.resolvedUrls?.local[0]}`);
  return server;
}

// ============================
// Entry point
// ============================

async function main(): Promise<void> {
  try {
    const server = await startServer();
    stopOnSignal(server);
  } catch (error) {
    viteLog.error(stripAnsi(String(error)));
    process.exit(1);
  }
}

main();
