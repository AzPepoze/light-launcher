export interface SaveKeyEvent {
	key: string;
	ctrlKey: boolean;
	metaKey: boolean;
	altKey: boolean;
	shiftKey: boolean;
}

/** Ctrl+S or Cmd+S with no other modifier. */
export function isSaveShortcut(event: SaveKeyEvent): boolean {
	const saveModifier = event.ctrlKey || event.metaKey;
	return saveModifier && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "s";
}
