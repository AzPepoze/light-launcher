import type { LaunchOptions, PlatformFeatures } from "@shared";

/** The last part of a path, using either slash. Empty when there is none. */
export function baseName(path: string): string {
	return path.split(/[\\/]/).filter(Boolean).pop() ?? "";
}

/** The tools that run before the launcher, in order, plus the launcher's file name. Only enabled tools that this platform supports appear. */
export function launchChain(options: LaunchOptions, features: PlatformFeatures): string[] {
	const steps: string[] = [];
	const proton = features.proton ? baseName(options.ProtonPath) : "";
	if (proton) steps.push(proton);
	if (features.gamescope && options.Extras.Gamescope.Enabled) steps.push("Gamescope");
	if (features.mangoHud && options.Extras.EnableMangoHud) steps.push("MangoHud");
	if (features.gameMode && options.Extras.EnableGamemode) steps.push("GameMode");
	if (features.lsfg && options.Extras.Lsfg.Enabled) steps.push("LSFG-VK");
	const launcher = baseName(options.LauncherPath);
	if (launcher) steps.push(launcher);
	return steps;
}
