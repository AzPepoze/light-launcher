import { createLogger } from "./logger";
import { invoke } from "./transport";

const SAVE_DELAY_MS = 200;

const log = createLogger("Storage");

export interface KeyValueStorage {
	getItem(key: string): string | null;
	setItem(key: string, value: string): void;
}

export interface UiStateBackend {
	load(): Promise<Record<string, string>>;
	save(values: Record<string, string>, keepalive: boolean): Promise<void>;
}

/**
 * Values the UI remembers across starts. Reads come from memory; changes go to the launcher.
 * Nothing is sent before a successful load, so defaults never replace saved values.
 */
export class UiStorage implements KeyValueStorage {
	private values = new Map<string, string>();
	private changed = new Map<string, string>();
	private timer: ReturnType<typeof setTimeout> | undefined;
	private loaded = false;
	private sending = false;
	private closing = false;

	constructor(private readonly backend: UiStateBackend) {}

	async load(): Promise<void> {
		try {
			this.values = new Map(Object.entries(await this.backend.load()));
			this.loaded = true;
		} catch (err) {
			log.error("Failed to load the saved UI state, changes last until the app closes", err);
		}
	}

	getItem(key: string): string | null {
		return this.values.get(key) ?? null;
	}

	setItem(key: string, value: string): void {
		if (this.values.get(key) === value) return;
		this.values.set(key, value);
		if (!this.loaded) return;
		this.changed.set(key, value);
		if (this.closing) void this.send();
		else this.schedule();
	}

	/** Sends what is left when the page goes away. Later changes are sent at once. */
	close(): void {
		this.closing = true;
		void this.send();
	}

	private schedule(): void {
		if (this.timer !== undefined || this.sending) return;
		this.timer = setTimeout(() => void this.send(), SAVE_DELAY_MS);
	}

	private async send(): Promise<void> {
		clearTimeout(this.timer);
		this.timer = undefined;
		if (this.changed.size === 0) return;
		const batch = this.changed;
		this.changed = new Map();
		this.sending = true;
		let failed = false;
		try {
			await this.backend.save(Object.fromEntries(batch), this.closing);
		} catch (err) {
			failed = true;
			log.error("Failed to save the UI state", err);
			this.changed = new Map([...batch, ...this.changed]);
		}
		this.sending = false;
		// A failed batch goes out with the next change instead of retrying in a loop.
		if (!failed && this.changed.size > 0) this.schedule();
	}
}

export const uiStorage = new UiStorage({
	load: () => invoke<Record<string, string>>("GetUIState"),
	save: (values, keepalive) => invoke<void>("SaveUIState", { values }, { keepalive })
});
