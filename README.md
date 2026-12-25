# LightLauncher

LightLauncher keeps your games in one library and starts them. It runs on Linux and Windows.

Plugins add sources such as F95 Zone and itch.io.

> [!WARNING]
> LightLauncher is in early development. Some parts are not finished. Known problems are in [GitHub issues](https://github.com/AzPepoze/light-launcher/issues).

## What you need

| Item                     | Linux      | Windows                               |
| :----------------------- | :--------- | :------------------------------------ |
| umu-launcher (`umu-run`) | Required   | Not needed                            |
| WebKitGTK 6.0            | Required   | Not needed                            |
| WebView2 Runtime         | Not needed | Required. Windows 11 already has it.  |
| 7-Zip                    | Optional   | Optional. Needed to open `.7z` files. |

The Arch Linux command below installs what it needs for you.

## Install

### Arch Linux

1. Turn on the `multilib` repository in `/etc/pacman.conf`, if it is off. umu-launcher comes from there. See the [Arch Wiki](https://wiki.archlinux.org/title/Official_repositories#Enabling_multilib).
2. Run this one command. It downloads the code, installs everything that is missing, builds LightLauncher and installs it:

   ```sh
   sudo pacman -S --needed base-devel git && git clone https://github.com/AzPepoze/light-launcher.git && cd light-launcher/packaging/arch && makepkg -si
   ```

To update later, run this in the same `light-launcher` folder:

```sh
git pull && cd packaging/arch && makepkg -si
```

### Other Linux

There is no package for other distros. You install the tools and build it yourself.

1. Install these with your package manager or from their websites:

   | Tool                                                                          | Used for                                        |
   | :---------------------------------------------------------------------------- | :---------------------------------------------- |
   | Git, a C compiler and pkg-config                                              | Building                                        |
   | [Go](https://go.dev/dl/) and [Bun](https://bun.sh)                            | Building. Bun and Git also build plugins later. |
   | GTK 4, WebKitGTK 6.0 and Ayatana AppIndicator 3, with their development files | The window and the tray icon                    |
   | [umu-launcher](https://github.com/Open-Wine-Components/umu-launcher)          | Starting Windows games                          |

2. Download the code and build it:

   ```sh
   git clone https://github.com/AzPepoze/light-launcher.git
   cd light-launcher
   bun install
   bash scripts/build-linux.sh
   ```

3. The program is in `dist/linux`. Keep its three `light-launcher` files in the same folder.

### Windows

Pick one file from the [release page](https://github.com/AzPepoze/light-launcher/releases):

| File                                             | Use it when                                         |
| :----------------------------------------------- | :-------------------------------------------------- |
| `light-launcher-<version>-windows-x64-setup.exe` | You want a normal install with shortcuts.           |
| `light-launcher-<version>-windows-x64.zip`       | You want to unzip and run it. Nothing is installed. |

For the installer:

1. Run the `-setup.exe` file.
2. If it asks about WebView2, choose **Yes**. It needs an internet connection.
3. Choose the folder. The default is `Program Files`.
4. Finish. Start LightLauncher from the Start Menu or the Desktop.

For the zip, unzip it anywhere and run `light-launcher.exe`.

> [!NOTE]
> The files are not signed yet. Windows may show **Windows protected your PC**. Click **More info**, then **Run anyway**.

### Check the Windows download

Run this in Command Prompt, then compare the result with the line for that file in `SHA256SUMS` from the same release:

```text
certutil -hashfile light-launcher-<version>-windows-x64-setup.exe SHA256
```

## Start

Arch Linux: open LightLauncher from your app menu, or run:

```sh
light-launcher
```

Other Linux, in the `light-launcher` folder you built:

```sh
./dist/linux/light-launcher
```

Windows: open LightLauncher from the Start Menu, or run `light-launcher.exe`.

## Use

Add a game with **Add game**, then start it from the Library or from Home. Each game has its own launch settings. See [Usage](docs/usage.md).

## Plugins

Plugins add sources. Drop a plugin's repository folder or plugin file on the Plugins page, then manage it from the Plugins page or with `light-launcher plugin`. See [Plugins](docs/plugins.md).

## Uninstall

On Windows, open **Settings > Apps > Installed apps**, choose **LightLauncher**, then **Uninstall**. The uninstaller asks if you also want to delete your data.

On Arch Linux:

```sh
sudo pacman -R light-launcher
```

On other Linux, delete the `light-launcher` folder you built.

Your data stays in the folders listed in [Usage](docs/usage.md#file-locations).

## Help

Report a problem or ask a question on [GitHub issues](https://github.com/AzPepoze/light-launcher/issues).

## More

| Topic                                          | Page                                                               |
| :--------------------------------------------- | :----------------------------------------------------------------- |
| Commands, flags, settings, and where files are | [Usage](docs/usage.md)                                             |
| Plugins: install, update, sign in, remove      | [Plugins](docs/plugins.md)                                         |
| Linux: Proton, drives, window options, fixes   | [Linux](docs/linux.md)                                             |
| Game folders: how games and cards are found    | [Game folders](docs/game-folders.md)                               |
| Develop and build LightLauncher                | [Contributing](docs/contributing.md)                               |
| Open problems and plans                        | [GitHub issues](https://github.com/AzPepoze/light-launcher/issues) |

## License

MIT. See [LICENSE](LICENSE).
