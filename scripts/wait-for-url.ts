// ============================
// Config
// ============================

const INTERVAL_MS = 300;
const REQUEST_TIMEOUT_MS = 300;

// ============================
// Helpers
// ============================

async function hasResponse(url: string): Promise<boolean> {
	try {
		await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
		return true;
	} catch {
		return false;
	}
}

// ============================
// Main logic
// ============================

export async function waitForUrl(url: string, timeoutMs: number): Promise<boolean> {
	const deadline = Date.now() + timeoutMs;
	while (Date.now() < deadline) {
		if (await hasResponse(url)) {
			return true;
		}
		await Bun.sleep(INTERVAL_MS);
	}
	return false;
}
