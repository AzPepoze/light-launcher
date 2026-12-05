import { onEvent } from "@lib/api";
import { invoke } from "@lib/transport";

export function rpc<T>(method: string, payload: object = {}): Promise<T> {
	return invoke<T>(method, payload);
}

export function listen<T>(channel: string, handler: (payload: T) => void): () => void {
	return onEvent(channel, handler);
}
