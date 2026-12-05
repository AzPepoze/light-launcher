import { describe, expect, it } from "vitest";
import { getRoute, groupRoutes, routeTitle, routes } from "./routes";

describe("route registry", () => {
	it("keeps ids unique and order in array sequence", () => {
		const ids = routes.map((route) => route.id);
		expect(new Set(ids).size).toBe(ids.length);
		routes.forEach((route, index) => expect(route.order).toBe(index));
	});

	it("gates the Linux-only pages on platform features", () => {
		expect(getRoute("versions")?.feature).toBe("proton");
		expect(getRoute("prefix")?.feature).toBe("prefix");
		expect(getRoute("editlsfg")?.feature).toBe("lsfg");
	});

	it("lists every page except the fullscreen editor in navigation", () => {
		const hidden = routes.filter((route) => route.hidden).map((route) => route.id);
		expect(hidden).toEqual(["editlsfg"]);
	});

	it("pins notifications to the bottom of the rail", () => {
		expect(getRoute("notifications")?.bottom).toBe(true);
	});
});

describe("routeTitle", () => {
	it("returns the navbar label", () => {
		expect(routeTitle("drives")).toBe("Drive setup");
		expect(routeTitle("manager")).toBe("Game Manager");
	});

	it("returns an empty title for an unknown page", () => {
		expect(routeTitle("missing")).toBe("");
	});
});

describe("groupRoutes", () => {
	const names = (sections: ReturnType<typeof groupRoutes>) =>
		sections.map((section) => [section.group, section.items.map((item) => item.id)]);

	it("lists the rail sections in play, setup, system order", () => {
		const visible = routes.filter((route) => !route.hidden && !route.bottom);
		expect(names(groupRoutes(visible))).toEqual([
			["play", ["home", "library", "manager"]],
			["setup", ["run", "versions", "prefix", "drives", "utils"]],
			["system", ["plugins", "settings"]]
		]);
	});

	it("drops a section whose pages are all unavailable", () => {
		const withoutSetup = routes.filter((route) => route.group !== "setup");
		expect(names(groupRoutes(withoutSetup)).map(([group]) => group)).toEqual([
			"play",
			"system"
		]);
	});
});
