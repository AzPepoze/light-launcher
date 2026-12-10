[Back to README](../README.md)

# Launching

This page explains what happens from the **Launch** button to the running game. It lists the commands, environment variables and wrappers that are set for each Extras toggle.

## Two programs

| Program | Role |
| :------ | :--- |
| `light-launcher` | Checks the launch, saves the config, and starts the instance program. |
| `light-launcher-instance` | Starts the game, shows the tray icon, and writes the run log. It stays running until the game exits. |

## Steps

```text
Launch button
   |
   v
light-launcher (runtimesvc/runner.go, runGame)
   1. prepareLaunch: pick the prefix, check the game file, pick Proton,
      check .NET (Linux)
   2. save the launch config to config/executables/<id>/config.json
   3. write the LSFG profile (when LSFG is on)
   4. check umu-run is on PATH (Linux)
   5. start light-launcher-instance with the flags (runner_args.go)
   6. record the launch in the activity file
   |
   v
light-launcher-instance (core/cmd/instance/tray.go, onReady)
   1. apply the drive setup and map the game's disk (Linux)
   2. build the command (executor/builder/builder.go)
   3. open the run log and start the game in its own folder
```

| Step | Code |
| :--- | :--- |
| Launcher flags | `core/internal/services/runtimesvc/runner_args.go` (`buildInstanceArgs`) |
| Launch checks and start | `core/internal/services/runtimesvc/runner.go` (`runGame`, `prepareLaunch`) |
| Prefix and Proton choice | `core/internal/services/runtimesvc/runner_resolve.go` |
| Instance flags | `core/cmd/instance/main.go` |
| Command and environment | `core/internal/executor/builder/builder.go` (`BuildCommand`, `protonCommand`) |
| Wrappers | `core/internal/utils/*/adapter.go` (one per tool) |

## Prefix and Proton choice

| Question | Rule | Code |
| :------- | :--- | :--- |
| Which prefix | The game's `PrefixPath`. Empty means `prefixes/Default`. A path from an old build is moved into the current prefix folder. The folder is created when missing. | `resolvePrefixPath` |
| Which Proton | A custom Proton (`UseCustomProton`) wins. Otherwise the prefix's default Proton (`light-launcher.json`). Otherwise the first Proton found. | `resolveProtonPath` |
| Missing Proton | If the chosen Proton is gone, the first found one is used and a warning is logged. If none is found, the launch fails. | `resolveProtonPath` |
| Missing umu-run | The launch fails with a message to install umu-launcher. | `requireUmuRun` |

## Command on Linux (Proton)

The game starts through `umu-run`.

| Part | Value |
| :--- | :---- |
| Program | `umu-run` |
| Target | The launcher file if set, otherwise the game file |
| Arguments | The game's **Custom args** (split on spaces) |
| Folder | The folder of the launcher file |

### Environment variables

These are set in this order. A later value wins.

| Order | Variable | Value |
| :---- | :------- | :---- |
| 1 | `WINEPREFIX` | The prefix folder. |
| 2 | `PROTON_VERB` | `run`. A second game joins the prefix's running `wineserver` instead of waiting for the first one to close. |
| 3 | `UMU_PROTON_PATTERN` | The file name of the Proton folder. |
| 4 | `PROTONPATH` | The Proton folder. |
| 5 | `DISABLE_LSFGVK` | `1`, only when LSFG is off. |
| 6 | `MANGOHUD` | `1`, only when MangoHud is on. |
| 7 | `WINEDLLOVERRIDES` | `mscoree=n`, when **Windows .NET** is on. |
| 8 | `PROTON_USE_XALIA` | `0`, when **Hide Xalia** is on. |
| 9 | `WAYLAND_DISPLAY` | Removed, when **Force X11** is on. |
| 10 | `PROTON_ENABLE_WAYLAND` | `1`, when **Wine Wayland** is on and **Force X11** is off. |
| 11 | Your **Environment variables** | Each `KEY=VALUE` pair. These come last, so they override the rest. |

`GAMEID` is not set by this code. A search of the repository found no use of it.

### Wrappers

Each tool can wrap the command. The wrappers are applied in this order. The last one applied is the outermost.

| Tool | Wrapper | Applied only when |
| :--- | :------ | :---------------- |
| Gamescope | `gamescope <size and filter flags> -- env <umu-run ...>` | Gamescope is on and the `gamescope` program is found. |
| GameMode | `gamemoderun <...>` | GameMode is on and `gamemoderun` is found. |
| Memory Protect | `systemd-run --user --scope -pMemoryMin=<value> -- <...>` | Memory Protect is on, a value is set, and `systemd-run` is found. |

MangoHud and LSFG-VK do not add a wrapper. They set environment variables and instance flags.

### Windows

On Windows the game file starts directly, with its **Custom args**. The launcher's environment is passed on, with your **Environment variables** added last. No wrappers are used. The folder is the folder of the game file.

## Extras toggles

These are the toggles in the **Extras** part of the Run page. The label is what you see on screen.

| Toggle | Setting | What it adds |
| :----- | :------ | :----------- |
| Windows .NET | `UseNativeDotNet` | `WINEDLLOVERRIDES=mscoree=n`. Instance flag `--native-dotnet`. |
| Hide Xalia | `DisableXalia` | `PROTON_USE_XALIA=0`. Instance flag `--disable-xalia`. |
| Force X11 | `ForceX11` | Removes `WAYLAND_DISPLAY`. Turns off Wine Wayland. Instance flag `--force-x11`. |
| Wine Wayland | `UseWineWayland` | `PROTON_ENABLE_WAYLAND=1`. Turns off Force X11. Instance flag `--wine-wayland`. |
| MangoHud | `EnableMangoHud` | `MANGOHUD=1`. Instance flag `--mangohud`. |
| GameMode | `EnableGamemode` | `gamemoderun` wrapper, when found. Instance flag `--gamemode`. |
| LSFG-VK | `Lsfg` | Frame generation. Instance flags `--lsfg` and its options. Writes a profile in `~/.config/lsfg-vk/conf.toml`. Sets `DISABLE_LSFGVK=1` when off. |
| Gamescope | `Gamescope` | `gamescope` wrapper, when found. Instance flags `--gamescope` and `--gs-*`. |
| Memory Protect | `Memory` | `systemd-run` wrapper, when found and a value is set. Instance flags `--memory-min` and `--memory-min-value`. |
| Show Logs | (instance flag) | `-logs`. Opens a terminal with the live log. |

> [!NOTE]
> The Proton toggles (Windows .NET, Hide Xalia, Force X11, Wine Wayland) only apply on Linux with Proton.

Check the Gamescope options in [Usage](usage.md#gamescope-flags) and the LSFG options in [Usage](usage.md#lossless-scaling-flags).

## Drive letters

A game on a separate disk (for example NTFS) needs a drive letter in the prefix. The launcher does this on Linux before the game starts.

| Step | What happens | Code |
| :--- | :----------- | :--- |
| Saved drives | Each drive in `drive-setup.json` is linked into the prefix (`dosdevices`). The applied letters are kept in `light-launcher-drives.json`. | `drives/setup.go` |
| Game disk | The disk that holds the game is found from the mount table. | `drives/drives.go` (`EnsureGameDrive`) |
| Free letter | If that disk has no letter yet, it gets the first free letter from `D:` to `Y:`. | `drives/drives.go` (`freeLetter`) |
| Kept | A disk that already has a letter keeps it. | `linkMount` |
| Skipped | Disks on the root filesystem are skipped. They are already `Z:`. | `mapPathDisk` |

`C:` is the prefix's own drive. A saved `C:` replaces it. See [Linux](linux.md#game-drives).

## Logs

Each run writes one log file in `logs/`. The name is `<exe name>-<time>.log`. The game's output is written to the same file. See [Data and config](data-and-config.md#logs) for how old logs are removed.

## More

| Topic | Page |
| :---- | :--- |
| Flags of the launcher and the instance | [Usage](usage.md) |
| Where config and logs live | [Data and config](data-and-config.md) |
| Linux setup and Proton fixes | [Linux](linux.md) |
| Game folders and launchers | [Game folders](game-folders.md) |
