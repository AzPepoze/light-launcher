import { GetGameActivity, GetRunningSessions, KillSession } from "@lib/api";
import { createLogger } from "@lib/logger";
import { plainMessage } from "@lib/plainMessage";
import { notifications } from "@stores/notificationStore";
import type { GameActivity, RunningSession } from "@shared";
import { DownloadsState } from "../lib/features/downloadsState.svelte";
import { transferActivities } from "../lib/features/transferActivity";
import {
	lastPlayedAtOf,
	libraryIdOf,
	pickActivity,
	sessionOf,
	type ActivityTarget,
	type LiveActivity
} from "./gameActivityRules";
import { SharedLease } from "./sharedLease";

// ============================
// Config
// ============================

const SESSION_POLL_MS = 3000;
const STOP_SETTLE_MS = 400;
const SESSION_NOT_FOUND_TEXT = "The running game session was not found.";

const log = createLogger("GameActivity");

// ============================
// Helpers
// ============================

function sessionsSignature(sessions: RunningSession[]): string {
	return sessions
		.map((session) => `${session.pid}:${session.gamePath}`)
		.sort()
		.join("|");
}

// ============================
// Main logic
// ============================

/**
 * The one place that knows what each game is doing. It polls the running sessions and keeps
 * the Library download list, but only while a page that shows game state is mounted.
 */
export class GameActivityStore {
	sessions = $state<RunningSession[]>([]);
	/** The saved play history of every game. Refreshed when a session starts or stops. */
	history = $state<GameActivity[]>([]);
	readonly downloads = new DownloadsState();
	private readonly transfers = $derived(
		transferActivities(this.downloads.items, this.downloads.installs)
	);
	private readonly lease = new SharedLease(
		() => this.startTracking(),
		() => this.stopTracking()
	);
	private pollTimer: ReturnType<typeof setInterval> | null = null;
	private settleTimer: ReturnType<typeof setTimeout> | null = null;
	private unsubscribeDownloads: (() => void) | null = null;
	private refreshing = false;

	/** Call from a page's mount. The returned function releases it on unmount. */
	acquire(): () => void {
		return this.lease.acquire();
	}

	activityOf(game: ActivityTarget): LiveActivity {
		const session = sessionOf(game, this.sessions);
		const transfer = this.transfers.get(libraryIdOf(game)) ?? null;
		return pickActivity(session, transfer);
	}

	lastPlayedOf(game: ActivityTarget): number {
		return lastPlayedAtOf(game, this.history);
	}

	/** Stops the game's session. Resolves true when the stop was sent, false otherwise. */
	async stop(game: ActivityTarget): Promise<boolean> {
		const session = sessionOf(game, this.sessions);
		if (!session) {
			notifications.add(SESSION_NOT_FOUND_TEXT, "error");
			return false;
		}
		return this.stopSession(session);
	}

	/** Resolves true when the stop was sent, false when it failed. */
	async stopSession(session: RunningSession): Promise<boolean> {
		try {
			await KillSession(session.pid);
			notifications.add(`Stopping ${session.gameName}...`, "info");
			this.scheduleSettledRefresh();
			return true;
		} catch (err) {
			notifications.add(`Failed to stop ${session.gameName}: ${plainMessage(err)}`, "error");
			return false;
		}
	}

	/** The stopped process may still be listed for a moment, so the sessions are read again later. */
	private scheduleSettledRefresh() {
		if (this.settleTimer) clearTimeout(this.settleTimer);
		this.settleTimer = setTimeout(() => {
			this.settleTimer = null;
			if (this.pollTimer) void this.refreshSessions();
		}, STOP_SETTLE_MS);
	}

	private startTracking() {
		void this.refreshSessions();
		void this.refreshHistory();
		this.pollTimer = setInterval(() => void this.refreshSessions(), SESSION_POLL_MS);
		void this.downloads.load();
		this.unsubscribeDownloads = this.downloads.subscribe();
	}

	private stopTracking() {
		if (this.pollTimer) clearInterval(this.pollTimer);
		this.pollTimer = null;
		if (this.settleTimer) clearTimeout(this.settleTimer);
		this.settleTimer = null;
		if (this.unsubscribeDownloads) this.unsubscribeDownloads();
		this.unsubscribeDownloads = null;
		this.downloads.stopSampling();
	}

	private async refreshHistory() {
		try {
			this.history = (await GetGameActivity()) || [];
		} catch (error) {
			log.warn("Failed to refresh game history", error);
		}
	}

	private async refreshSessions() {
		if (this.refreshing) return;
		this.refreshing = true;
		try {
			const sessions = (await GetRunningSessions()) || [];
			if (sessionsSignature(sessions) !== sessionsSignature(this.sessions)) {
				this.sessions = sessions;
				void this.refreshHistory();
			}
		} catch (error) {
			log.warn("Failed to refresh sessions", error);
		} finally {
			this.refreshing = false;
		}
	}
}

export const gameActivity = new GameActivityStore();
