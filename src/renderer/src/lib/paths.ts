/** Splits a path into its folder and file name. Windows and POSIX separators both work. */
export function splitPath(path: string): { folder: string; name: string } {
	const index = Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\"));
	return { folder: index < 0 ? "" : path.slice(0, index), name: path.slice(index + 1) };
}
