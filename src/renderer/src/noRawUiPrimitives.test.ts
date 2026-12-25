import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = fileURLToPath(new URL(".", import.meta.url));

function svelteFiles(dir: string): string[] {
	const files: string[] = [];
	for (const name of readdirSync(dir)) {
		const path = join(dir, name);
		if (statSync(path).isDirectory()) files.push(...svelteFiles(path));
		else if (name.endsWith(".svelte")) files.push(path);
	}
	return files;
}

describe("shared UI primitives", () => {
	it("uses Icon instead of material-icons spans", () => {
		const offenders = svelteFiles(root).filter((path) =>
			readFileSync(path, "utf8").includes('class="material-icons')
		);
		expect(offenders.map((path) => relative(root, path))).toEqual([]);
	});

	it("uses Button/IconButton instead of raw .btn classes", () => {
		const offenders = svelteFiles(root).filter((path) => {
			return readFileSync(path, "utf8").includes('class="btn');
		});
		expect(offenders.map((path) => relative(root, path))).toEqual([]);
	});
});
