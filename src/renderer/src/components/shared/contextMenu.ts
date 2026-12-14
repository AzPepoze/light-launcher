export interface ContextMenuItem {
	id: string;
	label: string;
	icon: string;
	tone?: "danger" | "danger-soft";
}

export type ContextMenuEntry = ContextMenuItem | "divider";
