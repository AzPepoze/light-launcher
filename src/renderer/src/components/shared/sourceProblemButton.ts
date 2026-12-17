import {
	PROBLEM_ACCOUNT_LABEL,
	PROBLEM_RETRY_LABEL,
	PROBLEM_SETTINGS_LABEL,
	PROBLEM_URL_LABEL
} from "@shared";
import type { SourceProblem, SourceProblemAction } from "@shared";

export interface ProblemButton {
	label: string;
	kind: SourceProblemAction;
}

const HTTPS_PREFIX = "https://";

function fill(template: string, key: string, value: string): string {
	return template.replace(`{${key}}`, value);
}

function hostOf(url: string): string | null {
	try {
		return new URL(url).hostname;
	} catch {
		return null;
	}
}

function urlButton(url: string | undefined): ProblemButton | null {
	if (!url?.startsWith(HTTPS_PREFIX)) return null;
	const host = hostOf(url);
	if (!host) return null;
	return { label: fill(PROBLEM_URL_LABEL, "host", host), kind: "openUrl" };
}

/** The one fix button for a source problem, or null when it has no usable action. */
export function problemButton(problem: SourceProblem, sourceLabel: string): ProblemButton | null {
	switch (problem.action) {
		case "openAccount":
			return { label: fill(PROBLEM_ACCOUNT_LABEL, "source", sourceLabel), kind: "openAccount" };
		case "openSettings":
			return { label: fill(PROBLEM_SETTINGS_LABEL, "source", sourceLabel), kind: "openSettings" };
		case "retry":
			return { label: PROBLEM_RETRY_LABEL, kind: "retry" };
		case "openUrl":
			return urlButton(problem.url);
		default:
			return null;
	}
}
