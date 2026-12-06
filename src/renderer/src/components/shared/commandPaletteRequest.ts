import { writable } from "svelte/store";

/** Counts open requests, so a button anywhere can ask App to open the palette. */
export const commandPaletteRequests = writable(0);

export function requestCommandPalette() {
	commandPaletteRequests.update((count) => count + 1);
}
