import { untrack } from "svelte";
import { slideDirection, type SlideDirection } from "./tabs";

/** Keeps the slide direction of a tab value. Call once during component setup. */
export function trackSlideDirection(getIds: () => string[], getValue: () => string) {
	let direction: SlideDirection = $state(0);
	/* Not reactive: only read when the value changes. */
	let previous: string | null = null;

	/* The ids are read only on a change, so a caller's list may still be unset during setup. */
	function directionFrom(from: string | null, to: string): SlideDirection {
		if (from === null) return 0;
		const ids = untrack(getIds);
		return slideDirection(ids, from, to);
	}

	$effect.pre(() => {
		const next = getValue();
		direction = directionFrom(previous, next);
		previous = next;
	});

	return {
		get direction() {
			return direction;
		}
	};
}
