[Back to README](../README.md)

# Plugins

A plugin adds a source to LightLauncher. A source is a website or service that lists games, such as F95 Zone or itch.io.

Plugins are separate programs. If a plugin crashes, LightLauncher keeps running.

> [!NOTE]
> The launcher has no built-in plugin list. Install plugins only from sources you trust.

## Install

A plugin can be a ready-made file (`.llplugin`) or the plugin's source code. LightLauncher builds source code for you.

### From the Plugins page

1. Open **Plugins**.
2. Drop a plugin's repository folder or a `.llplugin` file on the page. You can also click **Choose folder** or **Choose files**.
3. Read the permissions in the consent screen.
4. Tick the box and click **Install plugin**. For source code, the button is **Build and install**.

Each plugin in a batch has its own consent screen, labelled "Plugin 2 of 3". Every plugin needs its own tick. **Cancel** skips only that plugin.

| You drop                                    | Result                                      |
| :------------------------------------------ | :------------------------------------------ |
| A `.llplugin` or `.zip` file                | One plugin.                                 |
| A folder with `plugin.json` directly inside | One plugin. A source folder is built first. |
| Any other file or folder                    | Skipped. The page shows its name.           |

### From the command line

From a Git repository:

```sh
light-launcher plugin install https://github.com/AzPepoze/light-launcher-plugin-f95 --allow-unsigned
light-launcher plugin install https://github.com/AzPepoze/light-launcher-plugin-itch --allow-unsigned
```

From a folder, a file or a link to a file:

```text
light-launcher plugin install /path/to/plugin-folder --allow-unsigned
light-launcher plugin install /path/to/plugin.llplugin
light-launcher plugin install https://example.com/plugin.llplugin
```

### How source code is built

- The build needs [Bun](https://bun.sh). A Git address also needs Git. The Arch package installs both.
- Nothing from the plugin runs before you agree. After that, LightLauncher runs `bun install` and the plugin's build script.
- The build stops after 5 minutes.
- A plugin built from source is always unsigned.

> [!WARNING]
> Building runs the plugin's own code on your computer. Do it only for code you trust.

## Update, turn off or remove

| Task                         | Command                                           |
| :--------------------------- | :------------------------------------------------ |
| See installed plugins        | `light-launcher plugin list`                      |
| Update                       | `light-launcher plugin update <id>`               |
| Turn off                     | `light-launcher plugin disable <id>`              |
| Turn on                      | `light-launcher plugin enable <id>`               |
| Go back one version          | `light-launcher plugin rollback <id>`             |
| Remove                       | `light-launcher plugin remove <id>`               |
| Remove and delete saved data | `light-launcher plugin remove <id> --delete-data` |

Updates are manual. The Plugins page shows **Update available** when a newer GitHub release exists. Press the button and confirm. The launcher checks for releases at start, once a day, and when you press **Check for updates**. It never installs an update by itself.

A plugin installed from a Git address or with a folder path updates from there: `light-launcher plugin update <id> --allow-unsigned` builds it again. For a plugin you dropped on the page, drop the new folder or file. The new code needs a new `version` in its `plugin.json`.

> [!WARNING]
> Removing a plugin also deletes its saved sign-in values, such as cookies and API keys. `--delete-data` also deletes its settings and data. This cannot be undone.

## Sign in

Some sources need your account.

| Source   | What you give                                                    |
| :------- | :--------------------------------------------------------------- |
| F95 Zone | Your F95 Zone session cookie.                                    |
| itch.io  | Your itch.io API key. You can copy it from the itch desktop app. |

Open the plugin's **Account** tab, paste the value, and save. The plugin checks it and stores it in the secure store.

> [!WARNING]
> A session cookie gives full access to your account. Do not share it. Sign out of the site to end the session.

## Settings

Each plugin shows its own settings form on its page. The values are saved in `plugin-data/<id>/settings.json` in the base folder. See [Usage](usage.md#file-locations).

Some settings have a **(?)** button with more help.

## Permissions

Each plugin lists what it may use. The consent screen shows this list before install.

| Permission | What it lets the plugin do through the launcher                               |
| :--------- | :---------------------------------------------------------------------------- |
| `network`  | Web requests to the listed sites only.                                        |
| `fs`       | Read and write files in named folders, such as the games or downloads folder. |
| `secrets`  | Save and read sign-in values in the secure store.                             |
| `browser`  | Open a browser window for a manual step. See below.                           |
| `exec`     | Start other programs. Not checked yet, see below.                             |

> [!WARNING]
> `exec` is listed, but the launcher does not enforce it yet. A plugin program can still start other programs.

## Browser step

Some sites need a step only you can do: sign in, wait for a timer, solve a challenge or press the download button. A plugin with the `browser` permission opens a window for that step.

- The window is a normal browser window, about 1000x720. No external browser is needed.
- You do everything in the window by hand. The launcher does not click, type or fill forms.
- Only one browser window runs at a time.
- When you press the site's download button, the window hands the file link to the launcher, then closes. The launcher downloads the file.

Logins stay in `browser-profiles/<plugin id>` in the base folder. To forget a login, close the window and delete that folder.

## Trust and safety

The launcher checks each package before it installs it.

| Result                  | What it means                          | Installs?                    |
| :---------------------- | :------------------------------------- | :--------------------------- |
| Signed by a trusted key | The signature matches a key you trust. | Yes                          |
| Unsigned                | The package has no signature file.     | Only with `--allow-unsigned` |
| Bad signature           | The signature matches no trusted key.  | No                           |
| Bad checksum            | A file does not match its checksum.    | No                           |
| Not compatible          | The plugin needs a newer launcher.     | No                           |

A checksum shows that the files match the package list. Only a signature shows who made the package.

### Trusted keys

Add a public key to `plugins/trusted_keys` in the base folder, one key per line. Lines that start with `#` are comments.

You can also open **Settings** > **Trusted plugin keys** to add or remove keys.

> [!WARNING]
> `--allow-unsigned` installs code nobody has checked. Use it only for code you trust.

### What is protected

| Area             | What the launcher does                                                                                                 |
| :--------------- | :--------------------------------------------------------------------------------------------------------------------- |
| Local connection | Only your own computer can reach the launcher. Each start uses a new token.                                            |
| Downloads        | Plugin downloads use `https` only.                                                                                     |
| Sign-in values   | Stored in the system keyring (Linux with `secret-tool`) or Windows Credential Manager. Otherwise in an encrypted file. |

### Limits

- A plugin runs as you. It is not an OS sandbox. It can read and write any file you can.
- Plugins can open their own network connections.
- Anything that runs as your user can read the files of the launcher and the encrypted fallback.

### Good habits

- Install plugins only from sources you trust.
- Sign out of a site before you remove its plugin.
- Keep `launcher.lock` private.

## Community list

The community list shows plugins from a plugin index. The index only lists plugins. It installs nothing, and every install still asks for consent and checks the signature.

1. Open **Settings** > **Community plugins**.
2. Type the index address in **Community plugin index**.
3. Press **Save**. An empty field turns the list off.

Only `https` addresses are accepted. The index is read when you open the Community list. If it fails, press **Retry** in that dialog.

## Sleeping plugins

A plugin that nobody has used for 5 minutes stops to free memory. It shows **Sleeping** in the list. The next use starts it again.

Change the wait with `pluginIdleTimeoutMinutes` in `settings.json`, in minutes:

```json
{ "pluginIdleTimeoutMinutes": 15 }
```

`0` means never stop. A plugin with a running task or an open browser step keeps running.

## Known plugins

These two plugins are separate projects. They are not part of LightLauncher.

| Plugin   | What it does                                                                             |
| :------- | :--------------------------------------------------------------------------------------- |
| F95 Zone | Reads forum threads with your account, finds download links and checks for new versions. |
| itch.io  | Searches itch.io, reads the games you own, finds downloads and checks for new uploads.   |

## Legal notice

- Use plugins only with accounts you own.
- Download only content you have the right to get.
- Plugins do not bypass paywalls or access control.
- Plugins from other authors are not part of the LightLauncher project.

## Write a plugin

Plugin authoring docs are in the SDK repository: [light-launcher-plugin-sdk](https://github.com/AzPepoze/light-launcher-plugin-sdk).

## More

| Topic             | Page                              |
| :---------------- | :-------------------------------- |
| Commands          | [Usage](usage.md#plugin-commands) |
| Linux setup       | [Linux](linux.md)                 |
| Build and develop | [Contributing](contributing.md)   |
