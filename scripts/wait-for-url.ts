import { createLogger } from "@light-launcher/plugin-sdk/logger";

// ============================
// Config
// ============================

const TIMEOUT_MS = 30_000;
const INTERVAL_MS = 300;
const LOG_CATEGORY = "dev";

// ============================
// State
// ============================

const devLog = createLogger(LOG_CATEGORY);

// ============================
// Helpers
// ============================

async function hasResponse(url: string): Promise<boolean> {
  try {
    await fetch(url, { signal: AbortSignal.timeout(INTERVAL_MS) });
    return true;
  } catch {
    return false;
  }
}

// ============================
// Main logic
// ============================

async function waitForUrl(url: string): Promise<boolean> {
  const deadline = Date.now() + TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (await hasResponse(url)) {
      return true;
    }
    await Bun.sleep(INTERVAL_MS);
  }
  return false;
}

// ============================
// Entry point
// ============================

async function main(): Promise<void> {
  const url = process.argv[2];
  if (!url) {
    console.error("Usage: bun scripts/wait-for-url.ts <url>");
    process.exit(1);
  }
  const ready = await waitForUrl(url);
  if (!ready) {
    devLog.error(`timed out after ${TIMEOUT_MS / 1000} seconds waiting for ${url}`);
    process.exit(1);
  }
  process.exit(0);
}

main();
