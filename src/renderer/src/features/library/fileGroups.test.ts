import { describe, expect, it } from "vitest";
import type { GameFile } from "../../lib/features/types";
import {
	blocksOf,
	groupFiles,
	pillLabel,
	pillTooltip,
	platformOf,
	platformOrder,
	preferredFileOf,
	visibleHost
} from "./fileGroups";

interface FileOptions {
	filename?: string | null;
	size?: number | null;
	requiresAuth?: boolean;
	group?: string;
	host?: string | null;
	resolvable?: boolean;
	url?: string;
}

function file(id: number, platform: string, options: FileOptions = {}): GameFile {
	return {
		id,
		label: `File ${id}`,
		url: options.url ?? `https://example.test/file-${id}`,
		filename: options.filename ?? null,
		size: options.size ?? null,
		host: options.host ?? null,
		kind: "",
		platform,
		requiresAuth: options.requiresAuth ?? false,
		group: options.group ?? "",
		resolvable: options.resolvable ?? false
	};
}

describe("platformOf", () => {
	it("maps platform and OS names to the platform groups", () => {
		expect(platformOf("linux")).toBe("linux");
		expect(platformOf("windows")).toBe("windows");
		expect(platformOf("darwin")).toBe("mac");
		expect(platformOf("mac")).toBe("mac");
		expect(platformOf("android")).toBe("android");
	});

	it("puts unknown and empty names in Other", () => {
		expect(platformOf("unknown")).toBe("other");
		expect(platformOf("")).toBe("other");
	});
});

describe("platformOrder", () => {
	it("puts the own platform first", () => {
		expect(platformOrder("windows")).toEqual(["windows", "linux", "mac", "android", "other"]);
	});

	it("keeps the usual order when the own platform is unknown", () => {
		expect(platformOrder(null)).toEqual(["linux", "windows", "mac", "android", "other"]);
	});
});

describe("groupFiles", () => {
	const files = [file(1, "mac"), file(2, "linux"), file(3, "unknown"), file(4, "linux")];

	it("groups by platform, the own OS first, and skips empty groups", () => {
		const groups = groupFiles(files, "linux");
		expect(groups.map((group) => group.platform)).toEqual(["linux", "mac", "other"]);
		expect(groups[0].blocks[0].files.map((item) => item.id)).toEqual([2, 4]);
	});

	it("gives each group its label and icon", () => {
		const [group] = groupFiles(files, "linux");
		expect(group.label).toBe("Linux");
		expect(group.icon).toBe("terminal");
	});

	it("uses the usual order when the OS is not known", () => {
		expect(groupFiles(files, "").map((group) => group.platform)).toEqual(["linux", "mac", "other"]);
	});
});

describe("blocksOf", () => {
	it("keeps the blocks in first-seen label order", () => {
		const blocks = blocksOf([
			file(1, "windows", { group: "Patches" }),
			file(2, "windows", { group: "Uncracked" }),
			file(3, "windows", { group: "Patches" })
		]);
		expect(blocks.map((block) => block.group)).toEqual(["Patches", "Uncracked"]);
		expect(blocks[0].files.map((item) => item.id)).toEqual([1, 3]);
	});

	it("puts files with no label in one block with an empty title", () => {
		const blocks = blocksOf([
			file(1, "windows"),
			file(2, "windows", { group: "Uncracked" }),
			file(3, "windows")
		]);
		expect(blocks.map((block) => block.group)).toEqual(["", "Uncracked"]);
		expect(blocks[0].files.map((item) => item.id)).toEqual([1, 3]);
	});

	it("keeps one file per url inside a block", () => {
		const blocks = blocksOf([
			file(1, "windows", { url: "https://a.test/same" }),
			file(2, "windows", { url: "https://a.test/same" }),
			file(3, "windows", { url: "https://a.test/other" })
		]);
		expect(blocks[0].files.map((item) => item.id)).toEqual([1, 3]);
	});
});

describe("preferredFileOf", () => {
	const groups = groupFiles(
		[
			file(1, "windows", { host: "mega", resolvable: true, group: "Uncracked" }),
			file(2, "windows", { host: "Mega", resolvable: true, group: "Patches" }),
			file(3, "windows", { host: "mega", resolvable: false, group: "Patches" }),
			file(4, "windows", { host: "pixeldrain", resolvable: true, group: "Patches" })
		],
		"windows"
	);

	it("picks the last resolvable file on the host, ignoring case", () => {
		expect(preferredFileOf(groups, "mega")?.id).toBe(2);
	});

	it("returns null when no host is preferred or no resolvable file matches", () => {
		expect(preferredFileOf(groups, "")).toBeNull();
		expect(preferredFileOf(groups, "mixdrop")).toBeNull();
	});
});

describe("pillLabel", () => {
	it("shows the host in Title Case", () => {
		expect(pillLabel(file(1, "windows", { host: "buzzheavier", filename: "x.zip" }))).toBe(
			"Buzzheavier"
		);
	});

	it("shows the file name when there is no host", () => {
		expect(pillLabel(file(1, "windows", { filename: "setup.exe" }))).toBe("setup.exe");
	});

	it("shows the file name when the host names the source", () => {
		expect(pillLabel(file(1, "windows", { host: "api.itch.io", filename: "setup.exe" }))).toBe(
			"setup.exe"
		);
	});
});

describe("visibleHost", () => {
	it("hides the source host and empty hosts", () => {
		expect(visibleHost("api.itch.io")).toBeNull();
		expect(visibleHost(null)).toBeNull();
	});

	it("keeps other hosts", () => {
		expect(visibleHost("files.example.test")).toBe("files.example.test");
	});
});

describe("pillTooltip", () => {
	it("joins the size and the sign-in state on one line", () => {
		const text = pillTooltip(
			file(1, "windows", { size: 1024 ** 3, requiresAuth: true, resolvable: true }),
			true
		);
		expect(text).toBe("1.0 GB · Needs sign-in");
	});

	it("leaves out the sign-in state when the person is signed in", () => {
		expect(pillTooltip(file(1, "windows", { requiresAuth: true, resolvable: true }), false)).toBe(
			""
		);
	});

	it("adds the unresolvable note on its own line", () => {
		const text = pillTooltip(file(1, "windows", { size: 1024 ** 2 }), false);
		expect(text).toBe("1.0 MB\nThis host can't be downloaded in the app. Opens in browser.");
	});
});
