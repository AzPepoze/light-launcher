import { bytes, hostTitle } from "../../lib/features/format";
import type { GameFile } from "../../lib/features/types";
import { NEEDS_SIGN_IN_TEXT, UNRESOLVABLE_HOST_TEXT } from "../../lib/constants";

export type FilePlatform = "linux" | "windows" | "mac" | "android" | "other";

/** Files that share one variant label. An empty label is the block with no title. */
export interface FileBlock {
	group: string;
	files: GameFile[];
}

export interface FileGroup {
	platform: FilePlatform;
	label: string;
	icon: string;
	blocks: FileBlock[];
}

const DEFAULT_ORDER: FilePlatform[] = ["linux", "windows", "mac", "android", "other"];

const PLATFORM_LABELS: Record<FilePlatform, string> = {
	linux: "Linux",
	windows: "Windows",
	mac: "macOS",
	android: "Android",
	other: "Other"
};

const PLATFORM_ICONS: Record<FilePlatform, string> = {
	linux: "terminal",
	windows: "desktop_windows",
	mac: "laptop_mac",
	android: "phone_android",
	other: "deployed_code"
};

/** Names that a file platform or an OS name can take, mapped to the platform group. */
const PLATFORM_BY_NAME: Record<string, FilePlatform> = {
	linux: "linux",
	windows: "windows",
	win: "windows",
	mac: "mac",
	macos: "mac",
	osx: "mac",
	darwin: "mac",
	android: "android"
};

/** Hosts that name the source, not the file server, so they add nothing to a row. */
const SOURCE_HOSTS = ["api.itch.io"];

/** The platform group of a platform name or an OS name. Unknown names fall into Other. */
export function platformOf(name: string): FilePlatform {
	return PLATFORM_BY_NAME[name.trim().toLowerCase()] ?? "other";
}

function platformLabel(platform: FilePlatform): string {
	return PLATFORM_LABELS[platform];
}

function platformIcon(platform: FilePlatform): string {
	return PLATFORM_ICONS[platform];
}

/** The group order: the person's own platform first, then the rest in the usual order. */
export function platformOrder(ownPlatform: FilePlatform | null): FilePlatform[] {
	if (!ownPlatform) return DEFAULT_ORDER;
	return [ownPlatform, ...DEFAULT_ORDER.filter((platform) => platform !== ownPlatform)];
}

/** Keeps the first file of each url, so one link never shows twice in a block. */
function dedupeByUrl(files: GameFile[]): GameFile[] {
	const seen = new Set<string>();
	return files.filter((file) => {
		if (seen.has(file.url)) return false;
		seen.add(file.url);
		return true;
	});
}

/** Splits the files of one platform into blocks by variant label, in first-seen order. */
export function blocksOf(files: GameFile[]): FileBlock[] {
	const byGroup = new Map<string, GameFile[]>();
	for (const file of files) {
		byGroup.set(file.group, [...(byGroup.get(file.group) ?? []), file]);
	}
	return [...byGroup].map(([group, list]) => ({ group, files: dedupeByUrl(list) }));
}

/** Groups the files by platform, in platform order, then by variant label. Platforms without files are left out. */
export function groupFiles(files: GameFile[], os: string): FileGroup[] {
	const ownPlatform = os ? platformOf(os) : null;
	const byPlatform = new Map<FilePlatform, GameFile[]>();
	for (const file of files) {
		const platform = platformOf(file.platform);
		byPlatform.set(platform, [...(byPlatform.get(platform) ?? []), file]);
	}
	return platformOrder(ownPlatform).flatMap((platform) => {
		const list = byPlatform.get(platform) ?? [];
		if (list.length === 0) return [];
		return [
			{
				platform,
				label: platformLabel(platform),
				icon: platformIcon(platform),
				blocks: blocksOf(list)
			}
		];
	});
}

function hostKey(host: string): string {
	return host.trim().toLowerCase();
}

/**
 * The last resolvable file on the preferred host, in the order the groups show them.
 * Null when no such file exists or no host is preferred.
 */
export function preferredFileOf(groups: FileGroup[], preferredHost: string): GameFile | null {
	if (!preferredHost) return null;
	const wanted = hostKey(preferredHost);
	const matches = groups
		.flatMap((group) => group.blocks.flatMap((block) => block.files))
		.filter((file) => file.resolvable && file.host !== null && hostKey(file.host) === wanted);
	return matches.at(-1) ?? null;
}

/**
 * The tooltip of a host pill: the known size and sign-in state on one line,
 * then the unresolvable note on its own line. Empty when there is nothing to say.
 */
export function pillTooltip(file: GameFile, signedOut: boolean): string {
	const facts = [
		file.size ? bytes(file.size) : "",
		file.requiresAuth && signedOut ? NEEDS_SIGN_IN_TEXT : ""
	];
	const factLine = facts.filter(Boolean).join(" · ");
	const notes = [factLine, file.resolvable ? "" : UNRESOLVABLE_HOST_TEXT];
	return notes.filter(Boolean).join("\n");
}

/** The label of a host pill: the host in Title Case, or the file name when the host names the source. */
export function pillLabel(file: GameFile): string {
	const host = visibleHost(file.host);
	if (host) return hostTitle(host);
	return file.filename ?? file.label;
}

/** The host to show on a row, or null when it names the source rather than a file server. */
export function visibleHost(host: string | null): string | null {
	if (!host || SOURCE_HOSTS.includes(host)) return null;
	return host;
}
