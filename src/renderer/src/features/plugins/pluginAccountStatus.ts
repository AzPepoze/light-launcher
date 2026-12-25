import type { TabDotTone } from "@components/shared/tabs";
import type { AuthState } from "../../lib/features/types";

const NOT_SIGNED_IN = "Not signed in";
const SESSION_EXPIRED = "Session expired — sign in again";
const TOKEN_REJECTED = "Invalid token";
const CHECK_FAILED = "Check failed";
const CHECKING = "Checking...";

export function statusText(auth: AuthState | undefined): string {
	if (!auth) return CHECKING;
	switch (auth.status) {
		case "unconfigured":
			return NOT_SIGNED_IN;
		case "ok":
			return auth.user ? `Signed in as ${auth.user}` : "Signed in";
		case "expired":
			return SESSION_EXPIRED;
		case "invalid":
			return TOKEN_REJECTED;
		case "error":
			return auth.message || CHECK_FAILED;
	}
}

export function statusTone(auth: AuthState | undefined): TabDotTone {
	if (!auth) return "muted";
	if (auth.status === "ok") return "success";
	if (auth.status === "unconfigured") return "muted";
	return "warning";
}

/** Worst state wins: any problem is a warning, then any signed-in source is a success. */
export function accountTone(sources: string[], statuses: Record<string, AuthState>): TabDotTone {
	const tones = sources.map((source) => statusTone(statuses[source]));
	if (tones.includes("warning")) return "warning";
	if (tones.includes("success")) return "success";
	return "muted";
}

export function allUnconfigured(sources: string[], statuses: Record<string, AuthState>): boolean {
	return sources.every((source) => statuses[source]?.status === "unconfigured");
}
