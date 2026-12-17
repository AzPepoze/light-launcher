const NATURAL_OPTIONS: Intl.CollatorOptions = { numeric: true, sensitivity: "base" };

/** Orders text with its digit runs as numbers, so "Proton 9" comes before "Proton 10". */
export function naturalCompare(a: string, b: string): number {
	return a.localeCompare(b, undefined, NATURAL_OPTIONS);
}
