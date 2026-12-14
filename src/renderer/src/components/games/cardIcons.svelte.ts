import { loadGameIcon, type IconPriority } from "@lib/iconService";
import { createLogger } from "@lib/logger";
import { createFrameBatch, type FrameBatch } from "@lib/frameBatch";
import { IconLoadSharing } from "./iconLoadSharing";

const log = createLogger("CardIcons");

export class CardIcons {
	/** Replaced once per frame and never mutated, so readers never deep-read every icon. */
	gameIcons = $state.raw<Record<string, string>>({});
	iconSources = new Map<string, string>();
	private iconLoads = new IconLoadSharing();
	private iconBatch: FrameBatch<string> = createFrameBatch((batch) => {
		this.gameIcons = { ...this.gameIcons, ...Object.fromEntries(batch) };
	});

	/**
	 * Loads an icon for the path and returns the shared pending promise.
	 *
	 * A path that is already queued or in flight (for example by the warm pass) returns
	 * the same promise, so callers wait for the real outcome instead of reading an
	 * immediate "no icon" and flashing the fallback.
	 */
	request(
		gamePath: string,
		customIconPath: string | null = null,
		priority: IconPriority = "high",
		hasCover = false
	): Promise<void> {
		const requestedSource = customIconPath ? `custom:${customIconPath}` : `exe:${gamePath}`;

		if (this.gameIcons[gamePath] && this.iconSources.get(gamePath) === requestedSource) {
			return Promise.resolve();
		}

		return this.iconLoads.share(gamePath, () =>
			this.loadIcon(gamePath, customIconPath, requestedSource, priority, hasCover)
		);
	}

	private async loadIcon(
		gamePath: string,
		customIconPath: string | null,
		requestedSource: string,
		priority: IconPriority,
		hasCover: boolean
	): Promise<void> {
		let published: Promise<void> | null = null;
		try {
			const { icon, source } = await loadGameIcon(gamePath, customIconPath, priority, hasCover);

			if (icon && source) {
				published = this.iconBatch.set(gamePath, icon);
				this.iconSources.set(
					gamePath,
					source === "custom" ? `custom:${customIconPath ?? ""}` : `exe:${gamePath}`
				);
			} else if (customIconPath && this.iconSources.get(gamePath) === requestedSource) {
				this.iconSources.delete(gamePath);
			}
		} catch (error) {
			log.error("Queue icon load error", error);
		}
		await published;
	}
}

/** Every card's exe icons, loaded once and shared by the Home and Library grids. */
export const cardIcons = new CardIcons();
