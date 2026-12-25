export type InlineMark = "text" | "strong" | "code";

export type InlineSegment = { mark: InlineMark; text: string };

const MARK_PATTERN = /\*\*([^*]+)\*\*|`([^`]+)`/g;

function textSegment(text: string): InlineSegment[] {
	return text ? [{ mark: "text", text }] : [];
}

function markedSegment(match: RegExpExecArray): InlineSegment {
	const strongText = match[1];
	if (strongText !== undefined) return { mark: "strong", text: strongText };
	return { mark: "code", text: match[2] };
}

/** Splits plugin-written text into plain, **strong** and `code` parts. Never produces HTML. */
export function parseInlineMarks(source: string): InlineSegment[] {
	const segments: InlineSegment[] = [];
	let cursor = 0;
	for (const match of source.matchAll(MARK_PATTERN)) {
		segments.push(...textSegment(source.slice(cursor, match.index)));
		segments.push(markedSegment(match));
		cursor = match.index + match[0].length;
	}
	segments.push(...textSegment(source.slice(cursor)));
	return segments;
}
