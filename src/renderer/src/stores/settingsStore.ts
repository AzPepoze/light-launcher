import { writable } from "svelte/store";
import { uiStorage } from "@lib/storage";

export interface UserSettings {
	theme: "light" | "dark";
	transparency: number; // 0.0 to 1.0
	backgroundImagePath: string;
}

const defaultSettings: UserSettings = {
	theme: (uiStorage.getItem("theme") as "light" | "dark") || "dark",
	transparency: parseFloat(uiStorage.getItem("transparency") || "0.85"),
	backgroundImagePath: uiStorage.getItem("backgroundImagePath") || ""
};

export const settingsStore = writable<UserSettings>(defaultSettings);

settingsStore.subscribe((val) => {
	uiStorage.setItem("theme", val.theme);
	uiStorage.setItem("transparency", val.transparency.toString());
	uiStorage.setItem("backgroundImagePath", val.backgroundImagePath);
	document.documentElement.dataset.theme = val.theme;
	document.documentElement.style.setProperty("--app-opacity", val.transparency.toString());
});
