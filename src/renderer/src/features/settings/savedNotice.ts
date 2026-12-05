/** Shortest gap between two "Saved" notices. A slider drag or a run of saves shows one. */
export const SAVED_NOTICE_GAP_MS = 2_500;

export function savedNoticeDue(lastShownAt: number, now: number): boolean {
	return now - lastShownAt >= SAVED_NOTICE_GAP_MS;
}
