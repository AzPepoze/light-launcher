[Back to README](../README.md)

# Usage

This page shows how to use each part of LightLauncher, and the commands and files behind it.

## Pages

| Page                    | What you do there                                                                                                                                      |
| :---------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Home**                | See your games as cards. Click **Add game** to add one by hand. Use a card's settings icon to open its launch settings.                                |
| **Library**             | Browse all games. Use the **Games**, **Updates**, **Downloads** and **Incoming** tabs. Filter with the sidebar: sort, status, tags.                    |
| **Library > Updates**   | See games with a newer version. Check for updates here.                                                                                                |
| **Library > Downloads** | See downloads and installs in progress, and finished ones.                                                                                             |
| **Library > Incoming**  | See files you dropped in the incoming folder.                                                                                                          |
| **Game Manager**        | See recent games and playtime. Tabs: **Recent**, **Interest**, **Stale**.                                                                              |
| **Run**                 | Set how a game starts: Proton, overlays, frame generation, memory limit, arguments, environment variables. Open it with **Launch settings** on a game. |
| **Versions**            | See the Proton versions found on your system.                                                                                                          |
| **Prefix**              | Manage Wine and Proton prefixes. The **Quick setup** tab installs Windows parts. Tools: Winecfg, Regedit, Winetricks, Task Manager, Explorer.          |
| **Drive setup**         | Set drive letters for every prefix. See [Linux](linux.md#game-drives).                                                                                 |
| **Utils**               | Utilities and extras: LSFG-VK install, system checks.                                                                                                  |
| **Plugins**             | Install, update, turn on or off, and sign in to plugins. See [Plugins](plugins.md).                                                                    |
| **Settings**            | Change the look, library, downloads, updates, plugins and window type. Use **Search settings** to find one.                                            |
| **Notifications**       | See messages from the launcher.                                                                                                                        |

Press **Ctrl K** to open the command palette and jump to any page.

Press **Ctrl Shift F** to show a frame rate meter in the top-right corner. Press it again to hide it.

Back to the README: [README](../README.md).

## Download a game file

A game from a plugin lists its files on the game page. Click **Download** to queue one.

| What you see                              | What it means                                                                                                        |
| :---------------------------------------- | :------------------------------------------------------------------------------------------------------------------- |
| The file appears in **Downloads**         | The file is downloading.                                                                                             |
| **Finish the step in the browser window** | The plugin needs a step that only you can do. Finish it in the window, such as pressing the site's download button.  |
| An error under the file list              | The window was closed, the step ran out of time, or another browser window is open. Click **Download** to try again. |

> [!IMPORTANT]
> Nothing is automated. The launcher never presses buttons or fills in forms for you.

A game without a plugin, such as one you added by hand, downloads from the link saved with it.

## Launch settings

Open **Launch settings** on a game. The page has a game column on the left and settings on the right.

| Group             | What it holds                                                                                                                 |
| :---------------- | :---------------------------------------------------------------------------------------------------------------------------- |
| **Runtime**       | Prefix and Proton version.                                                                                                    |
| **Compatibility** | Proton fixes: **Windows .NET**, **Hide Xalia**, **Force X11**, **Wine Wayland**. See [Linux](linux.md#wine-and-proton-fixes). |
| **Performance**   | **MangoHud**, **GameMode**, **Gamescope**, **LSFG-VK** frame generation, **Memory Protect**.                                  |
| **Advanced**      | **Custom args**, **Environment variables** (`KEY=VALUE` pairs), **Show Logs**.                                                |

A line above the settings shows the launch order, such as `GE-Proton9-1 > Gamescope > MangoHud > Launcher.exe`. Only the tools that are on appear.

Your **Environment variables** come last, so they win over the toggles.

Gamescope and LSFG-VK options are listed in [Gamescope flags](#gamescope-flags) and [Lossless Scaling flags](#lossless-scaling-flags).

## Library covers

Settings > **Library covers** sets how cover images download.

| Setting                | Default     | Range             | What it does                                        |
| :--------------------- | :---------- | :---------------- | :-------------------------------------------------- |
| Max cover size         | 32 MB       | 1 to 200 MB       | A bigger cover is skipped.                          |
| Cover download timeout | 120 seconds | 10 to 600 seconds | A cover that is still downloading after this stops. |

Values outside the range are set to the nearest limit. Changes apply to the next cover download.

## Background jobs

While the launcher is open, it checks in the background:

| Job                 | When                                                                | What it does                                                                    |
| :------------------ | :------------------------------------------------------------------ | :------------------------------------------------------------------------------ |
| Plugin sync         | Every 24 hours, or the plugin's `syncIntervalHours`                 | Refreshes the games of each plugin.                                             |
| Game update check   | Every 15 minutes, runs at most once per interval (default 24 hours) | Checks games for newer versions. Set in Settings > **Updates**.                 |
| Plugin update check | Once at start, then once a day                                      | Looks for new GitHub releases of installed plugins. It never installs anything. |

The first run starts 30 to 120 seconds after the launcher opens. A job that fails waits longer each time, up to 6 hours. Disabled plugins are skipped.

## Starting the launcher

```text
light-launcher [flags] [GAME_PATH]
```

| Flag             | Default     | What it does                                                                                           |
| :--------------- | :---------- | :----------------------------------------------------------------------------------------------------- |
| `GAME_PATH`      | none        | Opens the launcher on this game.                                                                       |
| `--shell <name>` | `auto`      | The window type: `auto`, `gtk`, `webview2` or `browser`.                                               |
| `--web`          | off         | Opens in the default browser for this run. Same as `--shell browser`.                                  |
| `--no-shell`     | off         | Runs with no window. The launcher logs the address to open. The log includes a token. Do not share it. |
| `--ui <dir>`     | built-in UI | Serves the UI from this folder. The folder must contain `index.html`.                                  |
| `--edit-lsfg`    | off         | Opens the LSFG editor on start. Linux only.                                                            |
| `--port <n>`     | free port   | Port of the local API.                                                                                 |

Examples:

```sh
# Open the launcher
light-launcher

# Open the launcher on one game
light-launcher ~/Games/Game/game.exe

# Use the default browser for this run only
light-launcher --web
```

### Window type

The window type is picked in this order. The first rule that applies wins.

| Order | Source                                                 | Result                              |
| :---- | :----------------------------------------------------- | :---------------------------------- |
| 1     | `--web` flag                                           | Browser                             |
| 2     | `--shell <name>` flag                                  | That window type                    |
| 3     | Settings > **Window type** > **Open in browser** is on | Browser. Applies on the next start. |
| 4     | Otherwise                                              | Native window                       |

If the window program is missing, the launcher opens the browser instead.

### Starting twice

If the launcher is already open, a second start does not open another window.

| You run                            | Result                                                          |
| :--------------------------------- | :-------------------------------------------------------------- |
| `light-launcher`                   | The second start exits.                                         |
| `light-launcher /path/to/game.exe` | The game goes to the open launcher, and the second start exits. |

### Exit codes

| Code | Meaning                                    |
| :--- | :----------------------------------------- |
| `0`  | Done, or handed over to the open launcher. |
| `1`  | The launcher could not start.              |
| `2`  | Wrong flags or an unknown window type.     |

## Plugin commands

```text
light-launcher plugin list
light-launcher plugin install <path-or-git-url-or-package-url> [--allow-unsigned]
light-launcher plugin update <id> [--allow-unsigned]
light-launcher plugin remove <id> [--delete-data]
light-launcher plugin enable <id>
light-launcher plugin disable <id>
light-launcher plugin rollback <id>
light-launcher plugin dev <path>
light-launcher plugin unlink <id>
```

See [Plugins](plugins.md) for what each one does and when to use `--allow-unsigned`.

## Game runner flags

The launcher starts `light-launcher-instance` for each game. You can also run it yourself:

```sh
light-launcher-instance -game ~/Games/Game/game.exe
```

`-game` is required.

| Flag                       | Default                               | What it does                                               |
| :------------------------- | :------------------------------------ | :--------------------------------------------------------- |
| `-game <path>`             | none                                  | The game `.exe`. Required.                                 |
| `-launcher <path>`         | the game path                         | A program to run instead, such as the game's own launcher. |
| `-prefix <path>`           | `prefixes/Default` in the base folder | The Wine prefix folder.                                    |
| `-proton-path <path>`      | none                                  | The Proton folder.                                         |
| `-proton-pattern <name>`   | none                                  | A Proton name pattern for umu-run.                         |
| `-game-name <name>`        | the file name                         | The name on the tray icon.                                 |
| `-discord-client-id <id>`  | none                                  | Discord app ID for Rich Presence.                          |
| `-track-playtime`          | `true`                                | Saves recent activity and playtime.                        |
| `-logs`                    | `true`                                | Opens a terminal with live logs.                           |
| `-env "KEY=VALUE ..."`     | none                                  | Environment variables for the game.                        |
| `-custom-args <args>`      | none                                  | Extra arguments for the game.                              |
| `-native-dotnet`           | off                                   | Windows .NET override. Proton only.                        |
| `-disable-xalia`           | off                                   | Hides the Xalia popup. Proton only.                        |
| `-force-x11`               | off                                   | Removes `WAYLAND_DISPLAY`. Proton only.                    |
| `-wine-wayland`            | off                                   | Turns on Wine Wayland. Proton only.                        |
| `-mangohud`, `-mango`      | off                                   | Turns on the MangoHud overlay.                             |
| `-gamemode`                | off                                   | Turns on Feral GameMode.                                   |
| `-memory-min`              | off                                   | Turns on memory protection. Needs `-memory-min-value`.     |
| `-memory-min-value <size>` | none                                  | Memory to protect, such as `4G`.                           |

### Gamescope flags

These pass settings to Gamescope. When a flag is not set, Gamescope uses its own default.

| Flag                                      | What it sets                                   |
| :---------------------------------------- | :--------------------------------------------- |
| `-gamescope`                              | Turns Gamescope on.                            |
| `-gs-w <width>`, `-gs-h <height>`         | Internal render size.                          |
| `-gs-out-w <width>`, `-gs-out-h <height>` | Output size.                                   |
| `-gs-r <rate>`                            | Refresh rate.                                  |
| `-gs-fr-limit <fps>`                      | Frame rate cap.                                |
| `-gs-window-mode <mode>`                  | `fullscreen`, `borderless` or `windowed`.      |
| `-gs-scaler <name>`                       | `auto`, `integer`, `fit`, `fill` or `stretch`. |
| `-gs-filter <name>`                       | `linear`, `nearest`, `fsr`, `nis` or `pixel`.  |
| `-gs-sharpness <0-20>`                    | Sharpness for upscaling filters.               |
| `-gs-hdr`                                 | Turns on HDR output.                           |
| `-gs-adaptive-sync`                       | Turns on VRR.                                  |
| `-gs-mangoapp`                            | Shows the MangoHud overlay inside Gamescope.   |
| `-gs-force-grab-cursor`                   | Keeps the mouse inside the game window.        |
| `-gs-custom-args <args>`                  | Extra Gamescope arguments.                     |

### Lossless Scaling flags

Lossless Scaling (LSFG) adds frame generation through lsfg-vk.

| Flag                                  | Default  | What it sets            |
| :------------------------------------ | :------- | :---------------------- |
| `-lsfg`                               | off      | Turns LSFG on.          |
| `-lsfg-multiplier <n>` (`-lsfg-mult`) | `2`      | Frame multiplier.       |
| `-lsfg-perf`                          | off      | Performance mode.       |
| `-lsfg-dll <path>` (`-lsfg-dll-path`) | none     | Path to `Lossless.dll`. |
| `-lsfg-gpu <index>`                   | none     | GPU index.              |
| `-lsfg-flow <scale>`                  | `1.0`    | Flow scale.             |
| `-lsfg-pacing <mode>`                 | `smooth` | Pacing mode.            |
| `-lsfg-fp16`                          | off      | Allows FP16 math.       |

## Frame rate meter

Press **Ctrl Shift F** to show the meter. It stays off after a restart until you turn it on again.

| Row                | What it shows                                                       |
| :----------------- | :------------------------------------------------------------------ |
| `fps`              | Frames drawn in the last second.                                    |
| `p50`              | Typical time for one frame, over the last 120 frames.               |
| `p95`              | Time that 95 of 100 frames beat. A high value means stutters.       |
| `worst, 5 s`       | The slowest frame in the last 5 seconds.                            |
| `long frames, 5 s` | Frames more than 1.5 times the typical time, in the last 5 seconds. |
| `display ≈ N Hz`   | Your monitor's refresh rate, estimated from the fastest frames.     |

fps near the display rate with no long frames means smooth. The meter only runs while it is shown.

## File locations

LightLauncher keeps its files in one base folder.

| Platform | Base folder                                                      |
| :------- | :--------------------------------------------------------------- |
| Linux    | `$XDG_CONFIG_HOME/light-launcher`, or `~/.config/light-launcher` |
| Windows  | `%APPDATA%\light-launcher`                                       |

| Path                                  | What is in it                                                           |
| :------------------------------------ | :---------------------------------------------------------------------- |
| `settings.json`                       | Launcher settings.                                                      |
| `ui-state.json`                       | Theme, opacity, wallpaper, notifications, saved filters and list views. |
| `library.db`                          | The game library.                                                       |
| `downloads.db`                        | Download progress.                                                      |
| `config/executables/<id>/config.json` | The launch settings of one game.                                        |
| `prefixes/<name>/`                    | One Wine prefix. The default is `prefixes/Default`.                     |
| `prefixes/<name>/light-launcher.json` | The settings of one prefix.                                             |
| `drive-setup.json`                    | Drive letters for every prefix.                                         |
| `activity.json`                       | Recent games and playtime.                                              |
| `logs/`                               | One log per game run. Old logs are removed.                             |
| `plugins/`                            | Installed plugins and trusted keys.                                     |
| `plugin-data/<id>/`                   | Data and settings of each plugin.                                       |
| `browser-profiles/<id>/`              | Cookies and logins of a plugin's browser window.                        |
| `launcher.lock`                       | The port and token of the open launcher. Only your user can read it.    |

The cache folder holds files the launcher can rebuild:

| Platform | Cache folder                                                   |
| :------- | :------------------------------------------------------------- |
| Linux    | `$XDG_CACHE_HOME/light-launcher`, or `~/.cache/light-launcher` |
| Windows  | `%LOCALAPPDATA%\light-launcher`                                |

`icons/` in the cache folder holds icons read from game files. Deleting it only makes the next scan slower.

> [!IMPORTANT]
> `launcher.lock` holds the API token. Do not share it.

### Uninstall on Windows

The uninstaller asks if you also want to delete the base folder. It does not remove plugin sign-in values from Windows Credential Manager. Remove them yourself, or sign out of the site first.

## Known gaps

Open problems and planned work are tracked in [GitHub issues](https://github.com/AzPepoze/light-launcher/issues).

## More

| Topic                                | Page                            |
| :----------------------------------- | :------------------------------ |
| Plugins                              | [Plugins](plugins.md)           |
| Linux setup, drives and Proton fixes | [Linux](linux.md)               |
| Game folders                         | [Game folders](game-folders.md) |
| Build and develop                    | [Contributing](contributing.md) |
