/** One input the server rejected, and why. */
export interface IpcFieldError {
	field: string;
	message: string;
}

/** What a source error means and the one fix the person can take. The app owns the labels. */
export type SourceProblemAction = "openAccount" | "openSettings" | "retry" | "openUrl";

/** A source error the plugin explained: one short message, a hint and at most one fix action. */
export interface SourceProblem {
	reason: string;
	message: string;
	hint?: string;
	action?: SourceProblemAction;
	url?: string;
}

/** Reply body of POST /api/invoke. fields is set when the server rejected some inputs. */
export interface IpcResponse<T = unknown> {
	success: boolean;
	data?: T;
	error?: string;
	/** Stable machine-readable code, such as method_not_found or auth_required. */
	code?: string;
	fields?: IpcFieldError[];
	/** Set when a plugin source failed with an explained problem. */
	problem?: SourceProblem;
}
