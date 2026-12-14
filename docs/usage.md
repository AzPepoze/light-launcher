[Back to README](../README.md)

# Usage

This page lists the commands, their flags, and where LightLauncher keeps its files.

## Commands at a glance

| Command                   | What it is for                                                              |
| :------------------------ | :-------------------------------------------------------------------------- |
| `light-launcher`          | Opens the launcher window.                                                  |
| `light-launcher-instance` | Runs one game. The launcher uses it for you.                                |
| `light-launcher plugin`   | Installs and manages plugins. See [Plugin commands](#plugin-commands).     |
| `light-launcher-shell`    | The window program. The launcher starts it. You do not need to run it.      |

## light-launcher

```text
light-launcher [flags] [GAME_PATH]
```

| Flag                                             | Default     | What it does                                                                 |
| :----------------------------------------------- | :---------- | :--------------------------------------------------------------------------- |
| `GAME_PATH`                                      | none        | Opens the launcher on this game.                                             |
| `--shell <name>`                                 | `auto`      | The window type. See [Shell values](#shell-values).                          |
| `--web`                                          | off         | Opens the UI in the default browser for this run. Same as `--shell=browser`. Cannot be used with `--no-shell`, `--shell=gtk` or `--shell=webview2`. |
| `--no-shell`                                     | off         | Runs the UI with no window. The launcher logs the address to open.           |
| `--ui <dir>`                                     | built-in UI | Serves the UI from this folder. The folder must contain `index.html`.        |
| `--edit-lsfg`                                    | off         | Opens the Lossless Scaling (LSFG) editor on start. Linux only.               |
| `--port <n>`                                      | free port   | Loopback port for the API. `--dev-token` sets 9246 when this is not given. |

### Shell values

| Value      | What it does on Linux                          | What it does on Windows                       |
| :--------- | :--------------------------------------------- | :-------------------------------------------- |
| `auto`     | Starts `light-launcher-shell` (GTK).           | Starts `light-launcher-shell.exe` (WebView2). |
| `gtk`      | Starts the shell program next to the launcher. | Same as `auto`.                               |
| `webview2` | Starts the shell program next to the launcher. | Same as `auto`.                               |
| `browser`  | Opens the default browser.                     | Opens the default browser.                    |

> [!NOTE]
> `gtk` and `webview2` start the same kind of program: the shell next to the launcher. The shell file decides the window engine.

If the shell program is missing, the launcher opens the default browser instead.

### Open in browser

Open LightLauncher in your default browser instead of a window.

| Way | Effect |
| :--- | :--- |
| Settings > "Window type" > "Open in browser" | On every start. Applies on the next start. |
| `--web` flag | Once, for this run only. |

An explicit `--shell` value wins over the setting.

| Order | Source | Result |
| :--- | :--- | :--- |
| 1 | `--web` flag | Browser |
| 2 | `--shell <name>` flag | That shell |
| 3 | Settings "Open in browser" is on | Browser |
| 4 | Otherwise | Native window (`auto`) |

### Starting twice

If a launcher is already running, a second start does not open a new window.

| You run                            | Result                                                                  |
| :--------------------------------- | :---------------------------------------------------------------------- |
| `light-launcher`                   | The second start checks the running launcher and exits.                 |
| `light-launcher /path/to/game.exe` | The game path goes to the running launcher, and the second start exits. |

### Examples

```sh
# Open the launcher
light-launcher

# Open the launcher on one game
light-launcher ~/Games/Game/game.exe

# Use the default browser instead of a window
light-launcher --shell=browser

# Open in the default browser for this run only
light-launcher --web

# Run the UI with no window
light-launcher --no-shell
```

### Exit codes

| Code | Meaning                                     |
| :--- | :------------------------------------------ |
| `0`  | Done, or handed over to a running launcher. |
| `1`  | The launcher could not start.               |
| `2`  | Wrong flags or an unknown shell name.       |

## light-launcher-instance

The launcher starts this program for each game. It keeps the game running, adds a tray icon, and can open a log window.

You can also start a game with it directly:

```sh
light-launcher-instance -game ~/Games/Game/game.exe
```

`-game` is required. Without it, the program stops with an error.

### Core flags

| Flag                      | Default                                 | What it does                                                                |
| :------------------------ | :-------------------------------------- | :-------------------------------------------------------------------------- |
| `-game <path>`            | none                                    | The game `.exe`. Required.                                                  |
| `-launcher <path>`        | the game path                           | A program to run instead of the game file, such as the game's own launcher. |
| `-prefix <path>`          | `prefixes/Default` in the config folder | The Wine prefix folder. See [File locations](#file-locations).              |
| `-proton-path <path>`     | none                                    | The Proton folder.                                                          |
| `-proton-pattern <name>`  | none                                    | A Proton name pattern for umu-run.                                          |
| `-game-name <name>`       | the file name                           | The name shown on the tray icon.                                            |
| `-discord-client-id <id>` | none                                    | Discord app ID for Rich Presence.                                           |
| `-track-playtime`         | `true`                                  | Saves recent activity and playtime.                                         |
| `-logs`                   | `true`                                  | Opens a terminal window with live logs.                                     |
| `-env "KEY=VALUE ..."`    | none    | Environment variables for the game. Set by the launcher from **Environment variables**. |
| `-custom-args <args>`     | none    | Extra arguments for the game.                                 |
| `-native-dotnet`         | off     | Windows .NET override (`mscoree=n`). Proton only.             |
| `-disable-xalia`         | off     | Sets `PROTON_USE_XALIA=0`. Proton only.                       |
| `-force-x11`             | off     | Removes `WAYLAND_DISPLAY`. Proton only.                       |
| `-wine-wayland`          | off     | Sets `PROTON_ENABLE_WAYLAND=1`. Proton only.                  |

### Tool flags

| Flag                       | Default | What it does                                                  |
| :------------------------- | :------ | :------------------------------------------------------------ |
| `-mangohud`, `-mango`      | off     | Turns on the MangoHud overlay.                                |
| `-gamemode`                | off     | Turns on Feral GameMode.                                      |
| `-memory-min`              | off     | Turns on memory protection. Needs `-memory-min-value`.        |
| `-memory-min-value <size>` | none    | Memory to protect, such as `4G`. Without it, no limit is set. |

### Gamescope flags

Gamescope is a compositor that scales the game. These flags pass its settings. When a flag is not set, Gamescope uses its own default.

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
| `-gs-adaptive-sync`                       | Turns on VRR (adaptive sync).                  |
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

### Examples

```sh
# Basic start with a Proton version
light-launcher-instance \
  -game ~/Games/Cyberpunk2077/bin/x64/Cyberpunk2077.exe \
  -prefix ~/.config/light-launcher/prefixes/Cyberpunk \
  -proton-path ~/.local/share/Steam/compatibilitytools.d/GE-Proton9-25

# MangoHud and GameMode
light-launcher-instance -game ~/Games/EldenRing/eldenring.exe -mangohud -gamemode

# Gamescope: 720p inside, 1080p output, FSR filter
light-launcher-instance \
  -game ~/Games/Witcher3/bin/x64/witcher3.exe \
  -gamescope -gs-w 1280 -gs-h 720 -gs-out-w 1920 -gs-out-h 1080 \
  -gs-filter fsr -gs-sharpness 5
```

## Background jobs

While the launcher is open it keeps two kinds of work running in the background.

| Job | When it runs | What it does |
| :--- | :--- | :--- |
| Plugin sync | Every 24 hours, or the plugin's `syncIntervalHours` setting | Calls `source.sync` for sources that list `sync:games` or `sync:index`. Sources that list `listGames` import their games page by page instead. |
| Game update check | Ticks every 15 minutes. A scheduled run starts at most once per interval (default 24 hours). | Checks each game whose last check is older than its recheck time (default 24 hours). Set in Settings > Updates. |
| Plugin update check | Once a day, and once at startup. | Looks for new GitHub releases of installed plugins. It never installs anything. |

The first run starts 30 to 120 seconds after the launcher opens, and a restart keeps the saved run times. A job that fails waits longer each time, up to 6 hours. Disabled plugins are skipped.

## Library covers

Settings > Library covers sets how cover images download.

| Setting | Default | Range | What it does |
| :--- | :--- | :--- | :--- |
| Max cover size | 32 MB | 1 to 200 MB | A bigger cover is skipped. |
| Cover download timeout | 120 seconds | 10 to 600 seconds | The time one cover may take. A slow download past this stops. |

Values outside the range are set to the nearest limit. The changes apply to the next cover download, without a restart.

## Download a game file

A game from a plugin lists its files on the game page. Click **Download** to queue one.

| What you see | What it means |
| :--- | :--- |
| The file appears in Downloads | The file is downloading. |
| **Finish the step in the browser window** | The plugin needs a step that only you can do. A browser window opens. Finish the step there, such as pressing the site's download button. |
| An error message under the file list | The window was closed, the step ran out of time (the plugin sets the limit, up to 10 minutes), or another browser window is already open. Click **Download** to try again. |

> [!IMPORTANT]
> Nothing is automated. The launcher never presses buttons or fills in forms for you. Some downloads open a browser window, and you finish the step in it.

> [!NOTE]
> Only one browser window runs at a time. A second download that needs a window shows an error until the first window is closed.

A file of a game without a plugin (for example a game you added by hand) downloads from the link saved with it.

## Plugin commands

```text
light-launcher plugin list
light-launcher plugin install <path-or-url> [--allow-unsigned]
light-launcher plugin update <id> [--allow-unsigned]
light-launcher plugin remove <id> [--delete-data]
light-launcher plugin enable <id>
light-launcher plugin disable <id>
light-launcher plugin rollback <id>
light-launcher plugin dev <path>
light-launcher plugin unlink <id>
```

| Command              | What it does                                                      |
| :------------------- | :---------------------------------------------------------------- |
| `list`               | Shows each plugin, its version and its status.                    |
| `install`            | Installs a plugin from a file or an `https://` link.              |
| `update`             | Installs the newest version from the place it was installed from. |
| `remove`             | Removes the plugin. `--delete-data` also deletes its saved data.  |
| `enable` / `disable` | Turns a plugin on or off.                                         |
| `rollback`           | Goes back to the previous version.                                |
| `dev`                | Runs the plugin from its source folder. Not signed. See [Dev mode](plugins.md#dev-mode). |
| `unlink`             | Stops running the plugin from its source folder.                  |

`--allow-unsigned` installs a plugin that has no signature. See [Plugins](plugins.md#trust-levels).

## Shell program

```text
light-launcher-shell [--transparent] <url>
```

The shell opens the given `http://` or `https://` address. The launcher runs it for you. See [Shells](../shell/README.md) for its exit codes and window behavior.

## File locations

LightLauncher uses one folder for its files. The folder name is `light-launcher`.

| Platform | Base folder                                                                                        |
| :------- | :------------------------------------------------------------------------------------------------- |
| Linux    | `$XDG_CONFIG_HOME/light-launcher`, or `~/.config/light-launcher` when `XDG_CONFIG_HOME` is not set |
| Windows  | `%APPDATA%\light-launcher`                                                                         |

Inside the base folder:

| Path                                  | What is in it                                                           |
| :------------------------------------ | :---------------------------------------------------------------------- |
| `settings.json`                       | The launcher settings.                                                  |
| `launcher-preferences.json`           | The launcher you chose for each game folder. See [Game folders](game-folders.md). |
| `config/executables/<id>/config.json` | The settings of one game.                                               |
| `prefixes/`                           | Wine prefixes. The default prefix is `prefixes/Default`.                |
| `prefixes/<name>/light-launcher.json` | The settings of one prefix.                                             |
| `library.db`                          | The game library (SQLite).                                              |
| `downloads.db`                        | Download rows (SQLite).                                                 |
| `activity.json`                       | Recent games and playtime.                                              |
| `drive-setup.json`                    | Drives set up once for every prefix.                                    |
| `logs/`                               | One log per game run. Old logs are removed.                             |
| `plugins/`                            | Installed plugins, trusted keys and state.                              |
| `plugin-data/<id>/`                   | Data each plugin saves, including its settings.                         |

Every file and folder, with its fields, is listed in [Data and config](data-and-config.md).
| `browser-profiles/<id>/`              | Cookies and logins from the browser window of one plugin.               |
| `launcher.lock`                       | The port and token of the running launcher. Only your user can read it. |

The cache folder holds files the launcher can rebuild. It is kept between reboots.

| Platform | Cache folder                                                                    |
| :------- | :------------------------------------------------------------------------------ |
| Linux    | `$XDG_CACHE_HOME/light-launcher`, or `~/.cache/light-launcher` when `XDG_CACHE_HOME` is not set |
| Windows  | `%LOCALAPPDATA%\light-launcher`                                                 |

| Path                  | What is in it                                                                                              |
| :-------------------- | :--------------------------------------------------------------------------------------------------------- |
| `icons/`              | Icons read from game `.exe` files. The file name is a hash of the path, size and modification time, so a changed file gets a new icon. Deleting the folder only makes the next scan slower. |

On Linux, the GTK window keeps its size between runs, saved in `window-geometry.json`. It keeps its position only on X11. Wayland does not let an app place its own window.

> [!IMPORTANT]
> `launcher.lock` holds the API token. Do not share it. See [Security](security.md).

## Launch settings

The **Run** page sets how a game starts. Open it from a game's **Launch settings** button in the Library, or from the settings icon on a game card on Home.

The page has two columns. The left column holds the game: its icon, profile name, launcher path and a **Launch** button. **Run in background** and **Save** sit under it. The right column has the settings in four groups: **Runtime** (prefix and Proton), **Compatibility**, **Performance** (overlays, frame generation and memory limits) and **Advanced** (arguments, environment variables and logs).

A line above the settings shows the launch order, such as `GE-Proton9-1 › Gamescope › MangoHud › Launcher.exe`. It lists only the tools that are on.

On a narrow window the game column sits above the settings, and the action buttons stay at the bottom of the window.

## Frame rate meter

Press **Ctrl+Shift+F** to show a small panel in the top-right corner. Press it again to hide it. The panel stays off after a restart until you turn it on again.

Use it to check smoothness. Open the same page in a normal browser and compare the numbers.

| Row | What it shows |
| :--- | :--- |
| `fps` | Frames drawn in the last second. |
| `p50` | Typical time for one frame, over the last 120 frames. |
| `p95` | Time that 95 of 100 frames beat, over the last 120 frames. A high value means stutters. |
| `worst, 5 s` | The slowest frame in the last 5 seconds. |
| `long frames, 5 s` | Frames more than 1.5 times the typical time, in the last 5 seconds. |
| `display ≈ N Hz` | The refresh rate of your monitor, estimated from the fastest frames. |

fps near the display rate and no long frames means smooth. If fps stays at 60 on a 180 Hz display, the window may be capped at 60 fps. Compare it with a browser.

> [!NOTE]
> The meter only runs while it is shown. Hidden, it costs nothing.

## Known gaps

These parts are not finished in this version.

| Part               | State                                                                                             |
| :----------------- | :------------------------------------------------------------------------------------------------ |
| Old data           | Not moved on start. See [Migration](migration.md).                                                |
| Old game paths     | A game whose prefix is under `~/LightLauncher/prefixes` gets the current prefix folder the first time it launches. Check each prefix path before that. |
| Old display flags  | `--wayland`, `--x11`, `--ozone-platform` and `light-launcher-flags.conf` are not supported.       |

## More

| Topic                      | Page                      |
| :------------------------- | :------------------------ |
| Install                    | [Install](install.md)     |
| Plugins                    | [Plugins](plugins.md)     |
| Game folders               | [Game folders](game-folders.md) |
| Security                   | [Security](security.md)   |
| Moving from older versions | [Migration](migration.md) |
| Linux                      | [Linux](linux.md)         |
| Windows                    | [Windows](windows.md)     |
