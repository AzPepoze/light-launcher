import { InvokeError } from "@lib/transport";
import type { SourceProblem } from "@lib/features/types";
import { plainMessage } from "../../lib/plainMessage";

const MISSING_METHOD = /method not found/i;
const MISSING_METHOD_TEXT = "This source does not support this yet.";

function problemText(problem: SourceProblem): string {
	return problem.hint ? `${problem.message} ${problem.hint}` : problem.message;
}

/** A short message for a failed library call. A plugin without the method gets plain words. */
export function libraryErrorMessage(err: unknown): string {
	if (err instanceof InvokeError && err.problem) return problemText(err.problem);
	const text = plainMessage(err);
	return MISSING_METHOD.test(text) ? MISSING_METHOD_TEXT : text;
}
