import { uiStorage } from "./storage";

const STORAGE_KEY = "fpsMeter";

export function loadFpsMeterVisible(): boolean {
	return uiStorage.getItem(STORAGE_KEY) === "on";
}

export function saveFpsMeterVisible(visible: boolean): void {
	uiStorage.setItem(STORAGE_KEY, visible ? "on" : "off");
}

export function isFpsMeterShortcut(e: KeyboardEvent): boolean {
	return e.ctrlKey && e.shiftKey && !e.repeat && e.key.toLowerCase() === "f";
}

export function isTypingTarget(target: EventTarget | null): boolean {
	if (!(target instanceof HTMLElement)) return false;
	return target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable;
}
