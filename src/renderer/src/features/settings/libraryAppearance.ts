import type { AppSettings } from "@shared";
import { clamp } from "@lib/math";

/** A whole-number setting with its limits and the value used when the file has none. Mirrors core/internal/config/defaults.go. */
export interface WholeNumberRange {
	min: number;
	max: number;
	fallback: number;
}

/** Library card width limits and default, in px. */
export const LIBRARY_CARD_SIZE_MIN = 100;
export const LIBRARY_CARD_SIZE_MAX = 260;
export const LIBRARY_CARD_SIZE_DEFAULT = 160;

/** Keeps a card width in range and rounds it to whole px. */
export function clampLibraryCardSize(size: number): number {
	if (!Number.isFinite(size)) return LIBRARY_CARD_SIZE_DEFAULT;
	return clamp(Math.round(size), LIBRARY_CARD_SIZE_MIN, LIBRARY_CARD_SIZE_MAX);
}

/** The Library card width in px, or the default when the setting is missing. */
export function libraryCardSize(settings: AppSettings): number {
	const size = settings.LibraryCardSize;
	return typeof size === "number" ? clampLibraryCardSize(size) : LIBRARY_CARD_SIZE_DEFAULT;
}

/** Largest cover download in MB. Mirrors coverMaxSizeMB* in core/internal/config/defaults.go. */
export const COVER_MAX_SIZE_MB: WholeNumberRange = { min: 1, max: 200, fallback: 32 };

/** Time limit of one cover download in seconds. Mirrors coverTimeoutSeconds* in core/internal/config/defaults.go. */
export const COVER_TIMEOUT_SECONDS: WholeNumberRange = { min: 10, max: 600, fallback: 120 };

/** Keeps a whole number in its range. A value that is not finite becomes the fallback. */
export function clampToRange(value: number, range: WholeNumberRange): number {
	if (!Number.isFinite(value)) return range.fallback;
	return clamp(Math.round(value), range.min, range.max);
}

/** The stored value of a whole-number setting, kept in range, or the fallback when it is missing. */
export function rangedSetting(value: number | undefined, range: WholeNumberRange): number {
	return typeof value === "number" ? clampToRange(value, range) : range.fallback;
}

/** Whether Library covers stay blurred until hovered or focused. Missing means off. */
export function blurCoversUntilHover(settings: AppSettings): boolean {
	return settings.BlurCoversUntilHover === true;
}
