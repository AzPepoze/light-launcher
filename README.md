# LightLauncher

LightLauncher keeps your games in one library and starts them. It runs on Linux and Windows.

Plugins add sources such as F95 Zone and itch.io.

> [!WARNING]
> LightLauncher is in early development. Some parts are not finished. Known problems are in [GitHub issues](https://github.com/AzPepoze/light-launcher/issues).

## What you need

| Item                     | Linux        | Windows                                    |
| :----------------------- | :----------- | :----------------------------------------- |
| umu-launcher (`umu-run`) | Required     | Not needed                                 |
| WebKitGTK 6.0            | Required     | Not needed                                 |
| WebView2 Runtime         | Not needed   | Required. Windows 11 already has it.       |
| 7-Zip                    | Optional     | Optional. Needed to open `.7z` files.      |

On Arch Linux, install the two Linux packages:

```sh
sudo pacman -S umu-launcher webkitgtk-6.0
```

## Install

Get the files from the [release page](https://github.com/AzPepoze/light-launcher/releases).

### Linux

1. Download `light-launcher-<version>-linux-x64.tar.gz`.
2. Extract it into a folder:

   ```sh
   mkdir -p ~/apps/light-launcher
   tar -xzf light-launcher-<version>-linux-x64.tar.gz -C ~/apps/light-launcher
   ```

3. Keep `light-launcher`, `light-launcher-instance` and `light-launcher-shell` in the same folder.

### Windows

Pick one file:

| File                                             | Use it when                                  |
| :----------------------------------------------- | :------------------------------------------- |
| `light-launcher-<version>-windows-x64-setup.exe` | You want a normal install with shortcuts.    |
| `light-launcher-<version>-windows-x64.zip`       | You want to unzip and run it. Nothing is installed. |

For the installer:

1. Run the `-setup.exe` file.
2. If it asks about WebView2, choose **Yes**. It needs an internet connection.
3. Choose the folder. The default is `Program Files`.
4. Finish. Start LightLauncher from the Start Menu or the Desktop.

For the zip, unzip it anywhere and run `light-launcher.exe`.

> [!NOTE]
> The files are not signed yet. Windows may show **Windows protected your PC**. Click **More info**, then **Run anyway**.

### Check the download

Check the file against `SHA256SUMS` from the same release.

Linux:

```sh
sha256sum -c SHA256SUMS
```

Windows (Command Prompt):

```text
certutil -hashfile light-launcher-<version>-windows-x64-setup.exe SHA256
```

Compare the result with the line for that file in `SHA256SUMS`.

## Start

Linux:

```sh
~/apps/light-launcher/light-launcher
```

Windows: open LightLauncher from the Start Menu, or run `light-launcher.exe`.

## Use

Add a game with **Add game**, then start it from the Library or from Home. Each game has its own launch settings. See [Usage](docs/usage.md).

## Plugins

Plugins add sources. Install a plugin file, then manage it from the Plugins page or with `light-launcher plugin`. See [Plugins](docs/plugins.md).

## Uninstall

On Windows, open **Settings > Apps > Installed apps**, choose **LightLauncher**, then **Uninstall**. The uninstaller asks if you also want to delete your data.

On Linux, delete the folder you extracted. Your data stays in the folders listed in [Usage](docs/usage.md#file-locations).

## Help

Report a problem or ask a question on [GitHub issues](https://github.com/AzPepoze/light-launcher/issues).

## More

| Topic                                            | Page                                    |
| :----------------------------------------------- | :-------------------------------------- |
| Commands, flags, settings, and where files are   | [Usage](docs/usage.md)                  |
| Plugins: install, update, sign in, remove        | [Plugins](docs/plugins.md)              |
| Linux: Proton, drives, window options, fixes     | [Linux](docs/linux.md)                  |
| Game folders: how games and cards are found      | [Game folders](docs/game-folders.md)    |
| Develop and build LightLauncher                  | [Contributing](docs/contributing.md)    |
| Open problems and plans                          | [GitHub issues](https://github.com/AzPepoze/light-launcher/issues) |

## License

MIT. See [LICENSE](LICENSE).
