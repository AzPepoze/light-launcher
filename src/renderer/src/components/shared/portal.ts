/** Moves the node to the end of the body so ancestor transforms and overflow cannot clip it. */
export function portal(node: HTMLElement) {
	document.body.append(node);
	return { destroy: () => node.remove() };
}
