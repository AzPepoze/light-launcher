import type { PlatformFeatures } from "@shared";
import protonIcon from "../icons/protron_forked.png";

export type RouteGroup = "play" | "setup" | "system";

export interface AppRoute {
	/** Stable navigation id, also used by navigation commands. */
	id: string;
	/** Navbar tooltip, page title and command palette name base. */
	label: string;
	icon: string;
	/** Rail section the page is listed under. */
	group: RouteGroup;
	order: number;
	/** Platform feature that must be on for the route to be reachable. */
	feature?: keyof PlatformFeatures;
	/** Command palette wording when the navbar label would read badly. */
	paletteLabel?: string;
	isCustomIcon?: boolean;
	/** Reachable route that is never listed in navigation or the command palette. */
	hidden?: boolean;
	/** Listed in navigation at the bottom of the rail, below the other pages. */
	bottom?: boolean;
}

type RouteDefinition = Omit<AppRoute, "order">;

/** Rail sections in display order. */
export const routeGroups: readonly RouteGroup[] = ["play", "setup", "system"];

// Array order is the canonical page order used by the navbar and page transitions.
const routeDefinitions: RouteDefinition[] = [
	{ id: "home", label: "Home", icon: "home", group: "play" },
	{ id: "library", label: "Library", icon: "collections_bookmark", group: "play" },
	{ id: "manager", label: "Game Manager", icon: "monitor_heart", group: "play" },
	{
		id: "run",
		label: "Run",
		icon: "rocket_launch",
		group: "setup",
		paletteLabel: "Go to Launch Configuration"
	},
	{
		id: "versions",
		label: "Versions",
		icon: protonIcon,
		group: "setup",
		paletteLabel: "Go to Proton Versions",
		isCustomIcon: true,
		feature: "proton"
	},
	{
		id: "prefix",
		label: "Prefix",
		icon: "folder_shared",
		group: "setup",
		paletteLabel: "Go to WINE Prefixes",
		feature: "prefix"
	},
	{
		id: "drives",
		label: "Drive setup",
		icon: "hard_drive",
		group: "setup",
		paletteLabel: "Go to Drive setup",
		feature: "prefix"
	},
	{
		id: "utils",
		label: "Utils",
		icon: "handyman",
		group: "setup",
		paletteLabel: "Go to Utilities"
	},
	{ id: "plugins", label: "Plugins", icon: "extension", group: "system" },
	{
		id: "settings",
		label: "Settings",
		icon: "settings",
		group: "system",
		paletteLabel: "Go to Appearance & Settings"
	},
	{
		id: "editlsfg",
		label: "Edit LSFG",
		icon: "tune",
		group: "setup",
		feature: "lsfg",
		hidden: true
	},
	{
		id: "notifications",
		label: "Notifications",
		icon: "notifications",
		group: "system",
		bottom: true
	}
];

/** Ordered registry of every page in the app. */
export const routes: readonly AppRoute[] = routeDefinitions.map((route, order) => ({
	...route,
	order
}));

const routesById = new Map(routes.map((route) => [route.id, route]));

export function getRoute(id: string): AppRoute | undefined {
	return routesById.get(id);
}

/** Page title, the same text as the navbar label. Empty for an unknown page. */
export function routeTitle(id: string): string {
	return getRoute(id)?.label ?? "";
}

/** Sort position of a route; unknown pages sort first. */
export function routeOrder(id: string): number {
	return getRoute(id)?.order ?? 0;
}

export interface RouteSection {
	group: RouteGroup;
	items: AppRoute[];
}

/** Splits routes into rail sections in display order, dropping sections with no routes. */
export function groupRoutes(items: readonly AppRoute[]): RouteSection[] {
	return routeGroups
		.map((group) => ({ group, items: items.filter((item) => item.group === group) }))
		.filter((section) => section.items.length > 0);
}
