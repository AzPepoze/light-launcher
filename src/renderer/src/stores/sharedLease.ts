/**
 * Runs `start` when the first user acquires and `stop` when the last one releases.
 * Each acquire returns its own release, so calling it twice does not count twice.
 */
export class SharedLease {
	private users = 0;
	private readonly start: () => void;
	private readonly stop: () => void;

	constructor(start: () => void, stop: () => void) {
		this.start = start;
		this.stop = stop;
	}

	acquire(): () => void {
		this.users += 1;
		if (this.users === 1) this.start();
		let released = false;
		return () => {
			if (released) return;
			released = true;
			this.release();
		};
	}

	private release() {
		this.users -= 1;
		if (this.users === 0) this.stop();
	}
}
