import { describe, expect, it } from "vitest";
import { problemButton } from "./sourceProblemButton";

const base = { reason: "auth_required", message: "Sign in first." };

describe("problemButton", () => {
	it("opens the account tab of the source", () => {
		expect(problemButton({ ...base, action: "openAccount" }, "F95 Zone")).toEqual({
			label: "Open F95 Zone account",
			kind: "openAccount"
		});
	});

	it("opens the settings tab of the source", () => {
		expect(problemButton({ ...base, action: "openSettings" }, "itch.io")).toEqual({
			label: "Open itch.io settings",
			kind: "openSettings"
		});
	});

	it("offers a retry", () => {
		expect(problemButton({ ...base, action: "retry" }, "F95 Zone")).toEqual({
			label: "Try again",
			kind: "retry"
		});
	});

	it("opens an https link with its host", () => {
		expect(
			problemButton({ ...base, action: "openUrl", url: "https://example.com/help/x" }, "S")
		).toEqual({ label: "Open example.com", kind: "openUrl" });
	});

	it("drops an openUrl without an https url", () => {
		expect(problemButton({ ...base, action: "openUrl" }, "S")).toBeNull();
		expect(
			problemButton({ ...base, action: "openUrl", url: "http://example.com" }, "S")
		).toBeNull();
		expect(problemButton({ ...base, action: "openUrl", url: "https://" }, "S")).toBeNull();
	});

	it("returns null for an unknown or missing action", () => {
		expect(problemButton({ ...base, action: "explode" as never }, "S")).toBeNull();
		expect(problemButton(base, "S")).toBeNull();
	});
});
