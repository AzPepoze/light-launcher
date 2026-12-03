import { describe, expect, it } from "vitest";
import { protonDropdownOptions } from "./protonOptions";
import type { ProtonTool } from "@shared";

function tool(name: string, hasWayland: boolean): ProtonTool {
	return {
		Name: name,
		Path: `/proton/${name}`,
		IsSteam: false,
		DisplayName: `Custom: ${name}`,
		HasWayland: hasWayland
	};
}

describe("protonDropdownOptions", () => {
	it("tags Wayland and X11 only builds", () => {
		const versions = [tool("DW-Proton", true), tool("Proton 9.0", false)];

		const options = protonDropdownOptions(
			["Custom: DW-Proton", "Custom: Proton 9.0"],
			versions
		);

		expect(options[0]).toMatchObject({ badge: "Wayland", badgeTone: "success" });
		expect(options[1]).toMatchObject({ badge: "X11 only", badgeTone: "neutral" });
	});

	it("keeps an unknown saved path without a tag", () => {
		const options = protonDropdownOptions(["/custom/Proton-X"], []);

		expect(options).toEqual([{ value: "/custom/Proton-X", label: "/custom/Proton-X" }]);
	});
});
