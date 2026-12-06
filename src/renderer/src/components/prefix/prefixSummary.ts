export const SUMMARY_PATH_SEGMENTS = 4;

export function formatPrefixCount(count: number): string {
	return `${count} ${count === 1 ? "prefix" : "prefixes"}`;
}

export function formatGamesLinked(count: number): string {
	if (count === 0) return "0 games";
	if (count === 1) return "1 game linked";
	return `${count} games linked`;
}

export function runtimeLabel(name: string, installed: boolean): string {
	if (installed) return name;
	if (name) return "Saved runtime not installed";
	return "No runtime selected";
}
