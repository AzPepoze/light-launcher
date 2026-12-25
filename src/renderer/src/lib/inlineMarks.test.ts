import { describe, expect, test } from "vitest";
import { parseInlineMarks } from "./inlineMarks";

describe("parseInlineMarks", () => {
	test("plain text stays one segment", () => {
		expect(parseInlineMarks("Press F12.")).toEqual([{ mark: "text", text: "Press F12." }]);
	});

	test("splits strong and code parts in order", () => {
		expect(parseInlineMarks("Press **F12**, find `xf_user`.")).toEqual([
			{ mark: "text", text: "Press " },
			{ mark: "strong", text: "F12" },
			{ mark: "text", text: ", find " },
			{ mark: "code", text: "xf_user" },
			{ mark: "text", text: "." },
		]);
	});

	test("unclosed marks stay as text", () => {
		expect(parseInlineMarks("a **b `c")).toEqual([{ mark: "text", text: "a **b `c" }]);
	});

	test("html is kept as plain text", () => {
		expect(parseInlineMarks("<b>x</b>")).toEqual([{ mark: "text", text: "<b>x</b>" }]);
	});
});
