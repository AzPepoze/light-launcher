/** Escape empties a non-empty search box; an empty box lets Escape reach its parent. */
export function isEscapeClear(key: string, value: string): boolean {
	return key === "Escape" && value !== "";
}
