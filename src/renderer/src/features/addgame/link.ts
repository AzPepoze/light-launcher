// ============================
// Helpers
// ============================

/** True when the text is a web link rather than a game name. */
export function isLink(text: string): boolean {
	return /^https?:\/\//i.test(text.trim());
}
