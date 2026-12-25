import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SharedLease } from "./sharedLease";

const INTERVAL_MS = 3000;

function pollingLease() {
	const poll = vi.fn();
	let timer: ReturnType<typeof setInterval> | null = null;
	const lease = new SharedLease(
		() => {
			timer = setInterval(() => poll(), INTERVAL_MS);
		},
		() => {
			if (timer) clearInterval(timer);
			timer = null;
		}
	);
	return { lease, poll };
}

describe("SharedLease", () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it("polls only while at least one user holds the lease", () => {
		const { lease, poll } = pollingLease();
		const releaseA = lease.acquire();
		const releaseB = lease.acquire();

		vi.advanceTimersByTime(INTERVAL_MS * 2);
		expect(poll).toHaveBeenCalledTimes(2);

		releaseA();
		vi.advanceTimersByTime(INTERVAL_MS);
		expect(poll).toHaveBeenCalledTimes(3);

		releaseB();
		vi.advanceTimersByTime(INTERVAL_MS * 5);
		expect(poll).toHaveBeenCalledTimes(3);
	});

	it("starts once for many users and stops only after the last release", () => {
		const start = vi.fn();
		const stop = vi.fn();
		const lease = new SharedLease(start, stop);
		const releaseA = lease.acquire();
		const releaseB = lease.acquire();
		expect(start).toHaveBeenCalledTimes(1);

		releaseA();
		expect(stop).not.toHaveBeenCalled();
		releaseB();
		expect(stop).toHaveBeenCalledTimes(1);
	});

	it("counts a repeated release of the same acquire once", () => {
		const start = vi.fn();
		const stop = vi.fn();
		const lease = new SharedLease(start, stop);
		const releaseA = lease.acquire();
		lease.acquire();

		releaseA();
		releaseA();
		expect(stop).not.toHaveBeenCalled();
	});

	it("starts again when a user acquires after everyone released", () => {
		const start = vi.fn();
		const lease = new SharedLease(start, () => {});
		lease.acquire()();
		lease.acquire();
		expect(start).toHaveBeenCalledTimes(2);
	});
});
