type VisibilityCallback = (visible: boolean) => void;

// ============================
// Config
// ============================

/** Starts loading this far before an element scrolls into view. */
const LAZY_ROOT_MARGIN = "800px";

// ============================
// State
// ============================

const callbacks = new WeakMap<Element, VisibilityCallback>();
let observer: IntersectionObserver | null = null;

// ============================
// Main logic
// ============================

function getObserver(): IntersectionObserver | null {
	if (typeof IntersectionObserver === "undefined") return null;
	if (!observer) {
		observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					callbacks.get(entry.target)?.(entry.isIntersecting);
				}
			},
			{ rootMargin: LAZY_ROOT_MARGIN }
		);
	}
	return observer;
}

/** Reports each change of visibility, with the margin, until the returned cleanup runs. */
export function observeVisibility(el: Element, cb: VisibilityCallback): () => void {
	const obs = getObserver();
	if (!obs) {
		cb(true);
		return () => {};
	}
	callbacks.set(el, cb);
	obs.observe(el);
	return () => {
		callbacks.delete(el);
		obs.unobserve(el);
	};
}

/** Observe until the element first intersects; invokes cb once, then stops observing. */
export function observeOnce(el: Element, cb: () => void): () => void {
	let fired = false;
	let stop: () => void = () => {};
	stop = observeVisibility(el, (visible) => {
		if (!visible || fired) return;
		fired = true;
		stop();
		cb();
	});
	return stop;
}
