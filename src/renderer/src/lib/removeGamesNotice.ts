import { REMOVE_GAMES_TEXT } from "./constants";

export type RemoveGamesOutcome = {
	removed: number;
	failures: string[];
};

export type RemoveGamesNotice = {
	message: string;
	type: "success" | "error";
};

export function buildRemoveGamesNotice(outcome: RemoveGamesOutcome): RemoveGamesNotice {
	const removedText = `${REMOVE_GAMES_TEXT.removed} ${outcome.removed} ${REMOVE_GAMES_TEXT.games}`;
	if (outcome.failures.length === 0) {
		return { message: removedText, type: "success" };
	}
	const firstFailure = outcome.failures[0];
	const failedText = `${outcome.failures.length} ${REMOVE_GAMES_TEXT.failed}: ${firstFailure}`;
	return { message: `${removedText}. ${failedText}`, type: "error" };
}
