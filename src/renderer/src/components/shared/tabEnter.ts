import type { Action } from "svelte/action";
import { prefersReducedMotion } from "./motion";
import { TAB_MOTION, shouldPlayEnter, type SlideDirection } from "./tabs";

export interface TabEnterParams {
	active: boolean;
	direction: SlideDirection;
}

// ============================
// Helpers
// ============================

function enterKeyframes(direction: SlideDirection): Keyframe[] {
	const fromX = TAB_MOTION.offsetPx * direction;
	return [
		{ transform: `translateX(${fromX}px)`, opacity: 0 },
		{ transform: "none", opacity: 1 }
	];
}

// ============================
// Main logic
// ============================

/**
 * Slides a tab panel in when it becomes active. For panels that stay mounted while hidden,
 * where a {#key} block cannot do the slide.
 */
export const tabEnter: Action<HTMLElement, TabEnterParams> = (node, initial) => {
	let wasActive = false;
	let running: Animation | undefined;

	function cancelRunning() {
		running?.cancel();
		running = undefined;
	}

	function play(direction: SlideDirection) {
		cancelRunning();
		running = node.animate(enterKeyframes(direction), {
			duration: TAB_MOTION.inMs,
			easing: TAB_MOTION.easing
		});
	}

	function apply(next: TabEnterParams) {
		const reduced = prefersReducedMotion();
		if (shouldPlayEnter(wasActive, next.active, reduced)) play(next.direction);
		wasActive = next.active;
	}

	/* A panel that starts with no direction (the first tab) does not slide in on mount. */
	if (initial.direction === 0) wasActive = initial.active;
	else apply(initial);

	return {
		update: apply,
		destroy: cancelRunning
	};
};
