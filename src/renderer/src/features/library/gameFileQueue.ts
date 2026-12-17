import { plainMessage } from "../../lib/plainMessage";
import type { GameFile } from "../../lib/features/types";

export interface QueueResult {
	ok: boolean;
	message: string;
}

/** The button text while the host waits for the person to finish a browser step. */
export const PREPARING_TEXT = "Finish the step in the browser window";

export function addedMessage(name: string): string {
	return `Added "${name}" to downloads.`;
}

/**
 * Queues one saved file. setPreparing gets the file id while the call runs, then null.
 * Returns whether the file was queued, and the message to show for success or failure.
 */
export async function queueGameFile(
	gameId: number,
	file: GameFile,
	enqueue: (gameId: number, fileId: number) => Promise<number>,
	setPreparing: (fileId: number | null) => void,
	filenameOf: (downloadId: number) => Promise<string | null> = async () => null
): Promise<QueueResult> {
	setPreparing(file.id);
	try {
		const downloadId = await enqueue(gameId, file.id);
		const name = (await filenameOf(downloadId)) ?? file.label;
		return { ok: true, message: addedMessage(name) };
	} catch (err) {
		return { ok: false, message: plainMessage(err) };
	} finally {
		setPreparing(null);
	}
}
