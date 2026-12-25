import "material-icons/iconfont/material-icons.css";
import "material-symbols/rounded.css";
import "./style.scss";
import { mount } from "svelte";
import { installAutoscroll } from "@lib/autoscroll";
import { uiStorage } from "@lib/storage";
import { signalReady } from "@lib/transport";

async function start(): Promise<void> {
	await uiStorage.load();
	window.addEventListener("pagehide", () => uiStorage.close());
	// The stores read saved values while they are imported, so the app loads after the storage.
	const { default: App } = await import("./App.svelte");
	mount(App, { target: document.getElementById("app") as HTMLElement });
	installAutoscroll();
	signalReady();
}

void start();
