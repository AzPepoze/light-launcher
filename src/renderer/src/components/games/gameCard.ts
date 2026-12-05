import type { GameInfo } from "@shared";
import { getGamePath } from "../../lib/gameUtils";
import type { CoverSource } from "../../lib/features/mediaCache";
import type { Game, SourceBadge, SourceCard } from "../../lib/features/types";
import type { GameTransferKind } from "../../lib/features/gameTransfer";
import { LOCAL_SOURCE } from "../../lib/features/librarySources";

// ============================
// Types
// ============================

export type CardBadgeKind = "favorite" | "updateAvailable" | "notInstalled" | GameTransferKind;
export type CardBadgeTone = "danger" | "accent" | "neutral" | "warning" | "success";

export interface CardBadge {
	kind: CardBadgeKind;
	label: string;
	icon: string;
	tone: CardBadgeTone;
	/** Favorite sits top left; every other badge sits top right. */
	corner: "start" | "end";
}

/** What one game card shows. Built by a mapper, so the card never reads a game directly. */
export interface GameCardModel {
	key: string;
	title: string;
	subtitle: string;
	/** Developer and engine, shown in the hover overlay when the game has them. */
	details: string[];
	/** The cover to show. Null when the card has no cover and shows an icon. */
	cover: CoverSource | null;
	/** The executable to read an icon from, when there is no cover. */
	iconPath: string | null;
	customIconPath: string | null;
	running: boolean;
	badges: CardBadge[];
	launcherCount?: number;
}

// ============================
// Config
// ============================

const BADGE_VIEW: Record<CardBadgeKind, Omit<CardBadge, "kind">> = {
	favorite: { label: "Favorite", icon: "favorite", tone: "danger", corner: "start" },
	updateAvailable: { label: "Update", icon: "system_update_alt", tone: "warning", corner: "end" },
	notInstalled: { label: "Not installed", icon: "download", tone: "success", corner: "end" },
	downloading: { label: "Downloading", icon: "downloading", tone: "warning", corner: "end" },
	installing: { label: "Installing", icon: "progress_activity", tone: "warning", corner: "end" }
};

/** Without a card, a source gets the favorite and update badges. */
const DEFAULT_BADGES: SourceBadge[] = ["favorite", "updateAvailable"];

// ============================
// Helpers
// ============================

/** The text of one game field. Only strings and numbers show; anything else is blank. */
function fieldText(game: Game, field: string): string {
	const value: unknown = (game as unknown as Record<string, unknown>)[field];
	return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

function detailsOf(game: Game): string[] {
	return [game.developer, game.engine].filter((value): value is string => Boolean(value));
}

function badge(kind: CardBadgeKind): CardBadge {
	return { kind, ...BADGE_VIEW[kind] };
}

/**
 * The badges for one game. A card can turn favorite and update off. Downloading, installing and
 * not installed come from the host, so every source shows them. Browse results are not in the
 * library yet, so they get no not-installed badge.
 */
function badgesFor(game: Game, card: SourceCard | null, transfer: GameTransferKind | null): CardBadge[] {
	const allowed: SourceBadge[] = card ? (card.badges ?? []) : DEFAULT_BADGES;
	const kinds: CardBadgeKind[] = [];
	if (allowed.includes("updateAvailable") && game.updateAvailable) kinds.push("updateAvailable");
	if (transfer) kinds.push(transfer);
	else if (game.id > 0 && !game.installed) kinds.push("notInstalled");
	if (allowed.includes("favorite") && game.favorite) kinds.push("favorite");
	return kinds.map(badge);
}

// ============================
// Main logic
// ============================

/** The selection and DOM key of a library game. */
export function gameCardKey(game: Game): string {
	return String(game.id);
}

/** The card for a library game. The card names which fields show as title and subtitle. */
export function cardFromGame(game: Game, card: SourceCard | null, transfer: GameTransferKind | null): GameCardModel {
	const hasCover = Boolean(game.cover || game.coverLocal);
	const isLocal = game.source === LOCAL_SOURCE;
	const exePath = getGamePath({ exePath: game.exePath, localConfig: game.localConfig });
	return {
		key: gameCardKey(game),
		title: fieldText(game, card?.title ?? "title"),
		subtitle: fieldText(game, card?.subtitle ?? "version"),
		details: detailsOf(game),
		cover: hasCover ? { id: game.id, cover: game.cover, coverLocal: game.coverLocal } : null,
		iconPath: isLocal && !hasCover && exePath ? exePath : null,
		customIconPath: game.localConfig?.CustomIconPath ?? null,
		running: game.running,
		badges: badgesFor(game, card, transfer)
	};
}

/** The card for a game from a folder scan, which has no cover and shows its executable icon. */
export function cardFromGameInfo(info: GameInfo, running: boolean): GameCardModel {
	const path = getGamePath(info);
	return {
		key: path,
		title: info.name,
		subtitle: path,
		details: [],
		cover: null,
		iconPath: path || null,
		customIconPath: info.config.CustomIconPath ?? null,
		running,
		badges: [],
		launcherCount: info.launcherCount
	};
}
