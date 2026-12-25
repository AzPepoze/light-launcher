import { InvokeError } from "@lib/transport";
import { plainMessage } from "@lib/plainMessage";
import { libraryApi } from "@lib/features/libraryApi";
import type { Game } from "@lib/features/types";
import { installPrefixComponent } from "@lib/prefixService";
import { notifications } from "@stores/notificationStore";

export const DOTNET_MISSING_CODE = "dotnet_missing";
export const DOTNET_COMPONENT_ID = "dotnet48";
export const DOTNET_INSTALL_LABEL = "Install .NET 4.8";

/** The prefix and Proton a launch used, so a fix can run in the same place. */
export interface LaunchTarget {
	prefixPath: string;
	protonPath: string;
}

export function isDotNetMissing(err: unknown): boolean {
	return err instanceof InvokeError && err.code === DOTNET_MISSING_CODE;
}

/** Shows a launch failure. A missing .NET gets an install button when the target is known. */
export function notifyLaunchError(err: unknown, target?: LaunchTarget): void {
	if (isDotNetMissing(err) && target?.prefixPath) {
		notifications.add(plainMessage(err), "error", {
			action: {
				label: DOTNET_INSTALL_LABEL,
				run: () =>
					void installPrefixComponent(target.prefixPath, DOTNET_COMPONENT_ID, target.protonPath)
			}
		});
		return;
	}
	notifications.add(`Launch failed: ${plainMessage(err)}`, "error");
}

/** The prefix and Proton saved on a local game. Installed games use the runtime's default prefix, so they have none. */
function libraryTarget(game: Game): LaunchTarget | undefined {
	const config = game.localConfig;
	if (!config?.PrefixPath) return undefined;
	return { prefixPath: config.PrefixPath, protonPath: config.ProtonPath };
}

/** Starts a library game. Failures are shown here, so callers need no error handling of their own. */
export async function startLibraryGame(game: Game): Promise<void> {
	try {
		await libraryApi.launch(game.id);
	} catch (err) {
		notifyLaunchError(err, libraryTarget(game));
	}
}
