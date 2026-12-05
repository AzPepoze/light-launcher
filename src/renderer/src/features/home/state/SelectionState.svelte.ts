import * as service from "@lib/homeService";
import { emptySelection, type GridSelection } from "../../../components/games/gridSelection";

const NO_PATHS: ReadonlySet<string> = new Set<string>();

/** Selection mode of the Home grid: the selected game paths, and the bulk remove step. */
export class SelectionState {
	/** Null outside selection mode. The grid reads and writes it. */
	selection = $state<GridSelection | null>(null);
	showBulkRemoveModal = $state(false);

	get isSelectionMode(): boolean {
		return this.selection !== null;
	}

	get selectedPaths(): ReadonlySet<string> {
		return this.selection?.keys ?? NO_PATHS;
	}

	toggleSelectionMode() {
		this.selection = this.selection === null ? emptySelection() : null;
	}

	selectAll(paths: string[]) {
		if (this.selection === null || paths.length === 0) return;
		this.selection = { keys: new Set(paths), anchor: null };
	}

	handleBulkRemove() {
		if (this.selectedPaths.size === 0) return;
		this.showBulkRemoveModal = true;
	}

	async confirmBulkRemove(onSuccess: () => void) {
		const count = await service.removeGamesBulk(new Set(this.selectedPaths));
		if (count > 0) {
			this.selection = null;
			this.showBulkRemoveModal = false;
			onSuccess();
		}
	}
}
