[Back to README](../README.md)

# Linux

This page covers what LightLauncher needs on Linux, and the Linux options for games. For install steps, see the [README](../README.md#install).

## What it needs

| Need                     | Why                                    | Arch package              |
| :----------------------- | :------------------------------------- | :------------------------ |
| umu-launcher (`umu-run`) | Starts Windows games with Proton.      | `umu-launcher`            |
| WebKitGTK 6.0            | Draws the launcher window.             | `webkitgtk-6.0`           |
| Ayatana AppIndicator 3   | Shows the tray icon while a game runs. | `libayatana-appindicator` |
| Bun and Git              | Build plugins from source.             | `bun`, `git`              |

Optional tools:

| Tool                         | What it adds                                                          |
| :--------------------------- | :-------------------------------------------------------------------- |
| Steam                        | Steam Proton versions.                                                |
| ProtonPlus                   | Manages Proton versions.                                              |
| lsfg-vk (Lossless Scaling)   | Frame generation. Install it in **Utils**.                            |
| MangoHud                     | Performance overlay.                                                  |
| Gamescope                    | Scales the game.                                                      |
| GameMode                     | Game performance tuning.                                              |
| 7-Zip (`7zz`, `7z` or `7za`) | Opens `.7z` files. RAR files use a slower built-in reader without it. |

## Game drives

A game on a separate disk, such as an NTFS partition, needs a drive letter inside the Wine prefix. LightLauncher does this before the game starts.

1. Open **Drive setup**.
2. Under **Detected disks**, click **Add as drive** on a disk.
3. Or, under **Add a folder**, pick a folder and a letter.
4. Click **Save**.

The saved drives apply to every prefix.

| Letter       | Use                                                                      |
| :----------- | :----------------------------------------------------------------------- |
| `C:`         | Replaces the prefix's own C: drive. Remove it to go back to the default. |
| `D:` to `Y:` | Any folder or disk.                                                      |
| `Z:`         | Not allowed. It is the Linux root.                                       |

If a game's disk has no letter, LightLauncher gives it the first free letter from `D:` to `Y:`. A letter you set yourself always wins.

The **Drives** tab on a prefix page shows the active drives. It is read-only.

## Window options

| Setting                | How it works                                                                                     |
| :--------------------- | :----------------------------------------------------------------------------------------------- |
| Wayland or X11         | GTK picks Wayland or X11 by itself.                                                              |
| Force X11              | Start with `GDK_BACKEND=x11 light-launcher`.                                                     |
| Window size            | Saved and restored on start.                                                                     |
| Window position        | Saved and restored on X11 only. Wayland does not allow it.                                       |
| Transparent background | A switch in **Settings**. The window closes and opens again to apply it. Downloads keep running. |

## Wine and Proton fixes

Four toggles are in the **Extras** part of a game's **Launch settings**. Each one adds an environment variable when the game starts. Your own **Environment variables** come last, so they win.

| Toggle           | Turn it on when                                    |
| :--------------- | :------------------------------------------------- |
| **Windows .NET** | A .NET mod needs the real .NET runtime.            |
| **Hide Xalia**   | Proton shows its accessibility popup.              |
| **Force X11**    | The cursor is invisible on Wayland.                |
| **Wine Wayland** | The mouse slips out of the game window on Wayland. |

Turn on only one of **Force X11** and **Wine Wayland**.

### Install .NET Framework for WPF games

The **Windows .NET** toggle does not install .NET. To install it:

1. Open **Prefix**.
2. Choose the prefix and the Proton version.
3. Open the **Quick setup** tab and click **Install** on **.NET Framework 4.8 (WPF)**.

The install takes several minutes and needs `winetricks` on your system. The tile shows **Installed** when it is done.

> [!NOTE]
> Wine may show popups like "uninstaller: The application with GUID ... was not found". They are safe to close with **OK**.

If a .NET game starts in a prefix without a working .NET, LightLauncher stops and offers **Install .NET 4.8**.

### Mouse leaves the game window

On Wayland, a game may lock the mouse and the cursor still slips out at the screen edge. Two fixes:

| Fix          | Steps                                                                                                                                            |
| :----------- | :----------------------------------------------------------------------------------------------------------------------------------------------- |
| Wine Wayland | Pick a Proton tagged **Wayland** on the **Versions** page. In the game's **Extras**, turn on **Wine Wayland**. Keep the game in real fullscreen. |
| Gamescope    | In the game's **Extras**, turn on **Gamescope**, set **Window Mode** to **fullscreen**, then turn on **Force Cursor Grab**.                      |

### Run several games at once

Games that share a prefix can run at the same time. A second game joins the running prefix instead of waiting for the first one to close. To get the old behavior for one game, set `PROTON_VERB=waitforexitandrun` in its environment variables.

## Why there is no AppImage

An AppImage would need to carry WebKitGTK and GTK4. The file would be much bigger than the other Linux files.

## More

| Topic                        | Page                            |
| :--------------------------- | :------------------------------ |
| Commands, flags and settings | [Usage](usage.md)               |
| Plugins                      | [Plugins](plugins.md)           |
| Game folders                 | [Game folders](game-folders.md) |
| Build and develop            | [Contributing](contributing.md) |
