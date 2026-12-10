[Back to README](../README.md)

# Data and config

This page lists every file and folder LightLauncher writes, and what each one holds.

> [!NOTE]
> Paths below use `~` for the home folder. On Windows, the base folder is `%APPDATA%\light-launcher`.

## Folders

| Platform | Base folder (config) | Cache folder |
| :------- | :------------------- | :----------- |
| Linux    | `$XDG_CONFIG_HOME/light-launcher`, or `~/.config/light-launcher` | `$XDG_CACHE_HOME/light-launcher`, or `~/.cache/light-launcher` |
| Windows  | `%APPDATA%\light-launcher` | `%LOCALAPPDATA%\light-launcher` |

The base folder is set in `core/internal/config/paths.go` (`GetBaseDirectory`). The Linux path rules are in `paths_linux.go`, and the Windows ones in `paths_windows.go`.

## Inside the base folder

| Path | What it holds | Where it is written |
| :--- | :------------ | :------------------ |
| `settings.json` | App settings, such as scan folders, Open in browser and cover limits. | `config/paths.go` (`SettingsFilePath`) |
| `library.db` | The game library (SQLite). Hand-added games, scanned games and plugin games. See [library.db](#librarydb). | `core/cmd/launcher/wire_library.go` |
| `downloads.db` | Download rows and segments (SQLite). | `core/cmd/launcher/wire_downloads.go` |
| `activity.json` | Recent games and playtime. | `config/paths.go` (`ActivityFilePath`) |
| `drive-setup.json` | Drives set up once for every prefix. | `config/paths.go` (`DriveSetupFilePath`) |
| `launcher-preferences.json` | The launcher you picked for each game folder. | `services/appsvc/launcher_prefs.go` |
| `config/executables/<id>/config.json` | The launch settings of one saved game. See [Game configs](#game-configs). | `config/gameconfig.go` |
| `prefixes/<name>/` | One Wine prefix. See [Prefixes](#prefixes). | `services/runtimesvc/runner_resolve.go` |
| `plugins/` | Installed plugins, `state.json` and `trusted_keys`. See [Plugins folder](#plugins-folder). | `plugins/layout.go` |
| `plugin-data/<id>/` | Data a plugin saves, such as its settings file. | `plugins/layout.go` |
| `browser-profiles/<id>/` | Cookies and logins of the browser window of one plugin. | `cmd/launcher/paths.go` |
| `logs/` | Log files of each game run. See [Logs](#logs). | `config/paths.go` (`GetLogsDirectory`) |
| `games/` | Games installed by the launcher, one folder per game. | `cmd/launcher/paths.go` |
| `downloads/` | Finished downloads. | `cmd/launcher/paths.go` |
| `incoming/` | Watch folder for files you drop in. | `cmd/launcher/paths.go` |
| `media/` | Cached covers and screenshots. | `cmd/launcher/paths.go` |
| `temp/uploads/` | Plugin files sent by the UI. Cleared on start and after an install. | `cmd/launcher/paths.go` |
| `launcher.lock` | The port and token of the running launcher. Written with mode `0600`. | `cmd/launcher/instance.go` |
| `window-geometry.json` | Window size (and position on X11) of the GTK window. Linux only. | `shell/gtk/geometry.go` |

> [!IMPORTANT]
> `launcher.lock` holds the API token. Do not share it. See [Security](security.md).

## Cache folder

| Path | What it holds |
| :--- | :------------ |
| `icons/` | Icons read from game `.exe` files. Built from `config.GetCacheDirectory` and `IconCacheDirName`. Deleting it only makes the next scan slower. |

## Game configs

Each saved game has one folder: `config/executables/<id>/config.json`.

| Part | Rule | Code |
| :--- | :--- | :--- |
| Folder name | The game's `ID`. A 16-character hex string. A config with no ID uses its `Name`. | `config/ids.go` (`NewID`), `gameconfig.go` (`Path`) |
| New ID | `GameStore.Save` makes an ID when the config has none. | `gameconfig.go` (`Save`) |
| File format | A JSON file with a `version` field. | `store/store.go` |
| Lookup | An in-memory index maps each `GamePath` and `LauncherPath` to its folder. First folder name wins a shared path. | `gameconfig.go` (`pathIndex`, `Find`) |
| Written | When you save settings in the UI, and on every launch. The launch copy has the resolved prefix and Proton. | `register_library.go` (`SaveGameConfig`), `runner.go` (`runGame`) |
| Removed | When the game is removed. The folder is deleted. | `gameconfig.go` (`Remove`), `games.go` (`removeGame`) |

### Fields

The JSON fields come from `LaunchOptions` in `core/internal/types/types.go`.

| Field | What it is |
| :---- | :--------- |
| `ID` | The folder name. |
| `Name` | The name shown on the card. |
| `LauncherPath` | The file the card starts. May differ from `GamePath`. |
| `GamePath` | The game file. |
| `UseGamePath` | Start `GamePath` instead of `LauncherPath`. |
| `PrefixPath` | The Wine prefix folder. |
| `ProtonPath` | The Proton build. |
| `UseCustomProton` | Keep `ProtonPath` even when the prefix has another default. |
| `CustomArgs` | Extra arguments for the game. |
| `EnvVars` | `KEY=VALUE` pairs separated by spaces. |
| `CustomIconPath` | Your own icon file. Empty means the executable's icon. |
| `Extras` | The toggles and their settings. See [Launching](launching.md#extras-toggles). |

## library.db

The library is one SQLite file. These are its tables (`core/internal/library/migrate.go`, `migrate_local.go`, `downloads`):

| Table | What it holds |
| :---- | :------------ |
| `games` | One row per game. Local rows have `source_kind = 'local'`. The `origin` column is `hand`, `scan` or `plugin`. `local_config` holds the launch settings as JSON. |
| `game_launchers` | The launchers of a local game, primary first. |
| `game_files` | Files a plugin lists for a game. |
| `sources` | One row per source (local games, F95 Zone, itch.io, and so on). |
| `ignored_paths` | Paths you hid or blacklisted. |
| `checks` | One row per game check: when it ran (`checked_at`). |
| `deleted_games` | A short history of removed games. |
| `meta` | Small key and value settings, such as the last background run. |
| `http_cache` | ETag and Last-Modified values for web requests. |

### What `origin` means

| Origin | Set by | Shows as |
| :----- | :----- | :------- |
| `hand` | You added the game, or an old config was imported. | Custom Profiles on Home |
| `scan` | A scan of a watched folder found it. | A folder section on Home |
| `plugin` | A plugin source added it. | Library only |

See [Launching](launching.md) for how a row is started, and [Usage](usage.md#background-jobs) for the update check.

## Prefixes

Each prefix is one Wine folder: `prefixes/<name>/`. The default name is `Default`.

| Path | What it holds |
| :--- | :------------ |
| `prefixes/<name>/` | The Wine prefix (`drive_c`, `dosdevices` and Wine's own files). |
| `prefixes/<name>/light-launcher.json` | The prefix settings: a `LaunchOptions` JSON. Its `ProtonPath` is the prefix's default Proton. |
| `prefixes/<name>/light-launcher-drives.json` | The drive letters the launcher last linked into this prefix. |

The prefix folder can be moved with the `CustomPrefixDir` setting (`config.PrefixBaseDir`).

> [!NOTE]
> The folders `goproton.json` and `config_info` are not used by this code. They are not documented here because nothing writes them.

## Plugins folder

| Path | What it holds |
| :--- | :------------ |
| `plugins/<id>/<version>/` | One installed package. |
| `plugins/<id>/current` | The version in use. |
| `plugins/<id>/previous` | The version to roll back to. |
| `plugins/state.json` | Enabled flags and install sources. |
| `plugins/trusted_keys` | The ed25519 public keys that can sign packages. |

Secrets (sign-in values) are not in these files. They go to the system keyring or to an encrypted file. See [Security](security.md#secrets).

## Logs

| Item | Rule |
| :--- | :--- |
| Name | `<exe name>-<YYYYMMDD-HHMMSS>.log`, one per game run. |
| Content | The launcher's own lines and the game's output (stdout and stderr). |
| Trim at start | The current log is cut to its last 500 lines. |
| Old logs | Before a new run starts, the instance keeps 10 old logs and deletes the rest (`cleanupLogs`, oldest first). The new run's file is added after that. |

Code: `core/cmd/instance/main.go`, `core/internal/logger/logger.go`.

The launcher itself does not write a log file. Its lines go to the terminal.

## More

| Topic | Page |
| :---- | :--- |
| Where the flags and commands are | [Usage](usage.md) |
| How a game starts | [Launching](launching.md) |
| Moving data from an old version | [Migration](migration.md) |
| Security of these files | [Security](security.md) |
