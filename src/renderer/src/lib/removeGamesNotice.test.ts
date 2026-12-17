import { describe, expect, it } from "vitest";
import { buildRemoveGamesNotice } from "./removeGamesNotice";

describe("buildRemoveGamesNotice", () => {
	it("reports success when every game was removed", () => {
		expect(buildRemoveGamesNotice({ removed: 3, failures: [] })).toEqual({
			message: "Removed 3 games",
			type: "success",
		});
	});

	it("reports the count and the first error when some games failed", () => {
		expect(
			buildRemoveGamesNotice({ removed: 2, failures: ["disk busy", "no access"] }),
		).toEqual({
			message: "Removed 2 games. 2 could not be removed: disk busy",
			type: "error",
		});
	});

	it("reports an error when no game was removed", () => {
		expect(buildRemoveGamesNotice({ removed: 0, failures: ["disk busy"] })).toEqual({
			message: "Removed 0 games. 1 could not be removed: disk busy",
			type: "error",
		});
	});
});
