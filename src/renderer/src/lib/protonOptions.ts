import type { ProtonTool } from "@shared";
import type { DropdownOption } from "@components/shared/Dropdown.svelte";

/** Proton choices with a Wayland support tag, matched by the display name the launcher stores. */
export function protonDropdownOptions(
	labels: string[],
	versions: ProtonTool[]
): DropdownOption[] {
	return labels.map((label) => {
		const tool = versions.find((item) => item.DisplayName === label);
		if (!tool) return { value: label, label };
		return {
			value: label,
			label,
			badge: tool.HasWayland ? "Wayland" : "X11 only",
			badgeTone: tool.HasWayland ? "success" : "neutral"
		};
	});
}
