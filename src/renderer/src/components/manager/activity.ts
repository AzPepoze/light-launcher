import type { GameActivity, GameInfo, ScannedFolderGroup } from "@shared";

export const DAY_MS = 24 * 60 * 60 * 1000;
const RECENT_WINDOW_MS = 7 * DAY_MS;
const STALE_WINDOW_MS = 30 * DAY_MS;
const LIST_LIMIT = 12;
const RECENT_FALLBACK_LIMIT = 8;

export type ActivityTab = "recent" | "played" | "stale";
export type ActivityView = "tabs" | "scroll";

export type DaySession = { gameName: string; seconds: number };
export type DaySessionMap = Record<string, DaySession[]>;
export type LibraryEntry = { name: string; path: string };

export function dayKeyOf(ts: number): string {
	const day = new Date(ts);
	day.setHours(0, 0, 0, 0);
	return day.toISOString().slice(0, 10);
}

export function startOfDay(ts: number): number {
	const day = new Date(ts);
	day.setHours(0, 0, 0, 0);
	return day.getTime();
}

/* activity.json only stores the last play time and the lifetime total, so a day's time is the game's total on its last-played day. */
export function daySessionsFrom(activities: GameActivity[]): DaySessionMap {
	const map: DaySessionMap = {};
	for (const activity of activities) {
		const key = dayKeyOf(activity.lastPlayedAt);
		map[key] ??= [];
		map[key].push({ gameName: activity.gameName, seconds: activity.totalPlaytimeSeconds });
	}
	return map;
}

export function libraryEntries(games: GameInfo[], groups: ScannedFolderGroup[]): Map<string, LibraryEntry> {
	const entries = new Map<string, LibraryEntry>();
	for (const game of games) entries.set(game.path.toLowerCase(), { name: game.name, path: game.path });
	for (const group of groups) {
		for (const game of group.games) entries.set(game.path.toLowerCase(), { name: game.name, path: game.path });
	}
	return entries;
}

export function recentActivities(activities: GameActivity[], now: number): GameActivity[] {
	return activities.filter((activity) => now - activity.lastPlayedAt < RECENT_WINDOW_MS).slice(0, LIST_LIMIT);
}

export function recentOrFallback(recent: GameActivity[], activities: GameActivity[]): GameActivity[] {
	return recent.length > 0 ? recent : activities.slice(0, RECENT_FALLBACK_LIMIT);
}

export function mostPlayedActivities(activities: GameActivity[]): GameActivity[] {
	return [...activities].sort((a, b) => b.totalPlaytimeSeconds - a.totalPlaytimeSeconds).slice(0, LIST_LIMIT);
}

/* Library games that were never played or not played for 30 days. Oldest first. */
export function staleActivities(
	activities: GameActivity[],
	library: Map<string, LibraryEntry>,
	now: number
): GameActivity[] {
	const byPath = new Map<string, GameActivity>();
	for (const activity of activities) byPath.set(activity.gamePath.toLowerCase(), activity);

	const out: GameActivity[] = [];
	for (const [key, entry] of library) {
		const activity = byPath.get(key);
		if (!activity) {
			out.push({ gamePath: entry.path, gameName: entry.name, lastPlayedAt: 0, totalPlaytimeSeconds: 0 } as GameActivity);
		} else if (!activity.activeSince && now - activity.lastPlayedAt > STALE_WINDOW_MS) {
			out.push(activity);
		}
	}
	for (const activity of activities) {
		if (activity.activeSince) continue;
		if (now - activity.lastPlayedAt <= STALE_WINDOW_MS) continue;
		const key = activity.gamePath.toLowerCase();
		if (library.has(key) || out.some((item) => item.gamePath.toLowerCase() === key)) continue;
		out.push(activity);
	}
	out.sort((a, b) => (a.lastPlayedAt || 0) - (b.lastPlayedAt || 0));
	return out.slice(0, LIST_LIMIT);
}

export function playedTodaySeconds(
	daySessions: DaySessionMap,
	activities: GameActivity[],
	now: number
): number {
	const todayStart = startOfDay(now);
	const persisted = (daySessions[dayKeyOf(now)] ?? []).reduce((sum, game) => sum + game.seconds, 0);
	const live = activities.reduce((sum, activity) => {
		if (!activity.activeSince || activity.activeSince < todayStart) return sum;
		return sum + Math.max(0, Math.floor((now - activity.activeSince) / 1000));
	}, 0);
	return persisted + live;
}

export function sessionsStartedToday(activities: GameActivity[], now: number): number {
	const todayStart = startOfDay(now);
	return activities.filter((activity) => activity.lastPlayedAt >= todayStart).length;
}

export function formatClock(seconds: number): string {
	const total = Math.max(0, Math.floor(seconds));
	const hours = Math.floor(total / 3600);
	const minutes = Math.floor((total % 3600) / 60);
	if (hours > 0) return `${hours}h ${minutes}m`;
	if (minutes > 0) return `${minutes}m`;
	return `${total}s`;
}
