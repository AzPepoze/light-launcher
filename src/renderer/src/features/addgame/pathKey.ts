// ============================
// Main logic
// ============================

/** A path in one form, so the same file matches however the slashes and case were written. */
export function pathKey(path: string): string {
	return path.replace(/\\/g, "/").toLowerCase().trim();
}

/** True when a path is already one of the library paths. */
export function isInLibrary(path: string, libraryPaths: Iterable<string>): boolean {
	const key = pathKey(path);
	for (const libraryPath of libraryPaths) {
		if (pathKey(libraryPath) === key) return true;
	}
	return false;
}
