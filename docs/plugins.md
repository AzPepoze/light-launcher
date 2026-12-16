[Back to README](../README.md)

# Plugins

A plugin adds a source to LightLauncher. A source is a website or service that lists games, such as F95 Zone or itch.io.

## What a plugin is

A plugin is a separate program with a small `plugin.json` file. LightLauncher starts the program and talks to it. If the program crashes, LightLauncher keeps running.

```text
  LightLauncher  <---- messages ---->  Plugin program
  (asks for games,                     (reads the website,
   downloads, sign-in)                  returns games)
```

Plugins are packed in a `.llplugin` file. That file is a zip archive with the program, the manifest and checksums.

## Install a plugin

| Source              | Command                                                             |
| :------------------ | :------------------------------------------------------------------ |
| A file on your disk | `light-launcher plugin install /path/to/plugin.llplugin`            |
| An `https://` link  | `light-launcher plugin install https://example.com/plugin.llplugin` |

The install dialog shows the plugin's permissions. The command line prints them after the install.

> [!NOTE]
> The launcher has no built-in plugin catalog. Install plugins from sources you trust.

### Install several plugins at once

On the Plugins page, drop several items together, or use **Choose files** and pick several `.llplugin` or `.zip` files.

| You drop                                     | Result                                       |
| :------------------------------------------- | :------------------------------------------- |
| A `.llplugin` or `.zip` file                 | One plugin.                                  |
| A folder with `plugin.json` directly inside  | One plugin. Only that folder's files are used. |
| A loose file, such as `notes.txt`            | Skipped. The page shows its name.            |
| A folder without `plugin.json`               | Skipped. The page shows its name.            |
| A folder that holds plugin folders inside it | Skipped. Drop each plugin folder on its own. |

Each plugin then opens its own consent screen, one after another, labelled "Plugin 2 of 3".

| Button | Effect                                                    |
| :----- | :-------------------------------------------------------- |
| Install plugin | Installs this plugin and moves on to the next one.  |
| Cancel | Skips this plugin only. The next one opens.               |
| Close (X) | Same as Cancel.                                        |

Every plugin needs its own tick in the consent box. A single tick does not cover several plugins. When the queue ends, the page shows a line such as "Installed 2 of 3 plugins".

> [!TIP]
> If one plugin fails to upload, the page shows its error. Press **Dismiss** and the next plugin opens.

## Update, turn off, or remove

| Task                         | Command                                           |
| :--------------------------- | :------------------------------------------------ |
| See installed plugins        | `light-launcher plugin list`                      |
| Update                       | `light-launcher plugin update <id>`               |
| Turn off                     | `light-launcher plugin disable <id>`              |
| Turn on                      | `light-launcher plugin enable <id>`               |
| Go back one version          | `light-launcher plugin rollback <id>`             |
| Remove                       | `light-launcher plugin remove <id>`               |
| Remove and delete saved data | `light-launcher plugin remove <id> --delete-data` |

`update` checks the place the plugin came from. A plugin installed from a file updates from that file path.

> [!WARNING]
> `remove --delete-data` deletes the plugin's data folder, with its settings and stored data. This cannot be undone.
>
> Removing a plugin also deletes its saved secrets, such as sign-in cookies and API keys.

## Dev mode

Dev mode runs a plugin from its source folder while you build it. You do not pack or install it again after each change.

| Task | In the app | Command |
| :--- | :--- | :--- |
| Link a folder | Install, then **Link folder** | `light-launcher plugin dev <path>` |
| Unlink | Open the plugin, then **Unlink** | `light-launcher plugin unlink <id>` |

The folder needs a `plugin.json`. A linked plugin shows a **Dev** badge in the list.

| | Installed plugin | Linked folder |
| :--- | :--- | :--- |
| Version bump | Needed for an update | Not needed |
| Reinstall after a change | Yes | No, the launcher restarts it on save |
| Checksum and signature | Checked | Not checked |
| Permission consent | Shown on install | Not shown |
| Stopped when idle | Yes, after 5 minutes | No |

> [!WARNING]
> A linked plugin is not signed, and its files are not checked. Link only folders you wrote or trust.

> [!NOTE]
> - Installing over a linked plugin is refused. Unlink it first.
> - Entry programs must be executable on Linux and macOS (`chmod +x`).
> - Unlink hands the plugin back to its installed copy. With no installed copy, the plugin is removed.

## Updates

A plugin can name its update source in `plugin.json`:

```json
{ "repository": "github:owner/repo" }
```

| Where it came from | How it updates                                                                   |
| :----------------- | :------------------------------------------------------------------------------- |
| A GitHub release   | The Plugins page shows "Update available (x.y.z)". Press the button and confirm. |
| A file or folder   | No update badge. Install the new package again.                                  |

Updates are always manual. The launcher checks for releases once shortly after start, once a day, and when you press "Check for updates". It never installs an update by itself, and there is no auto-update setting.

The update opens the same consent screen as an install. New permissions are listed first. A package that names a different repository than the installed version shows a warning, so an update cannot quietly move a plugin to another repository.

The check and the download only use GitHub hosts. The launcher ignores releases without a `.llplugin` asset and verifies the release `SHA256SUMS` file when one is attached. A version that does not start after the update is rolled back to the previous one.

## Trust levels

The launcher checks each package before it installs it.

| Result                  | What it means                                                  | Installs?                    |
| :---------------------- | :------------------------------------------------------------- | :--------------------------- |
| Signed by a trusted key | The signature matches a key you trust.                         | Yes                          |
| Unsigned                | The package has no signature file.                             | Only with `--allow-unsigned` |
| Bad signature           | A signature file exists, but no trusted key matches it.        | No                           |
| Bad checksum            | A file does not match its checksum.                            | No                           |
| Not compatible          | The plugin needs a newer launcher or another protocol version. | No                           |

### Trusted keys

Trusted keys are public keys. You add one by putting it in this file, one key per line:

```text
<base folder>/plugins/trusted_keys
```

Lines that start with `#` are comments.

You can also manage keys in **Settings > Trusted plugin keys**. It lists each key's fingerprint and lets you add or remove one.

> [!IMPORTANT]
> A package with a signature file is refused when no matching key is in `trusted_keys`. Add the key first.

> [!WARNING]
> `--allow-unsigned` installs code that nobody has checked. Use it only for code you trust.

## Permissions

Each plugin lists what it may use in its `plugin.json`. The launcher shows this list before install.

| Permission | What it lets the plugin do through the launcher                                                         |
| :--------- | :------------------------------------------------------------------------------------------------------ |
| `network`  | Make web requests to the listed sites only. The consent screen groups `*.example.com` and `example.com` into one line. |
| `fs`       | Read and write files in named folders, such as `$GAMES` or `$DOWNLOADS`.                                |
| `secrets`  | Save and read secrets, such as sign-in cookies, in a secure store. See [Security](security.md#secrets). |
| `browser`  | Open a built-in browser window for a manual step and catch the download link.                          |
| `exec`     | Start other programs. See the note below.                                                               |

> [!WARNING]
> `exec` is listed in the permission list, but no launcher service checks it yet. A plugin program can still run other programs by itself. See [Security](security.md#honest-limits).

## Browser assist

Some sites need a normal browser step: sign in, wait for a timer, solve a challenge and press the download button. A plugin with the `browser` permission can ask the launcher to open a window for that step.

The launcher starts the same `light-launcher-shell` program it uses for its own window, in assist mode. The window is a normal embedded browser window about 1000x720. No external browser is needed.

> [!IMPORTANT]
> You do everything in the window by hand: sign in, wait, solve any challenge and press the download button. Nothing is automated. The launcher does not click, type, fill forms, solve CAPTCHAs, spoof fingerprints or hide that the window is embedded. There are no stealth flags.

The shell only watches for the download the page starts. It cancels that download, so the browser writes nothing to disk, sends the launcher its address, file name, size and the request headers it knows (such as `Cookie`), then closes. The launcher downloads the file through the plugin with the normal download checks.

The window keeps its cookies and logins in a profile folder for each plugin:

```text
<base folder>/browser-profiles/<plugin id>
```

Sign in once and the site remembers you until its session ends. To forget the login, close the window and delete that folder. See [File locations](usage.md#file-locations).

## Accounts and settings

Some sources need you to sign in.

| Source          | What you give                                                    | Where it is kept                                       |
| :-------------- | :--------------------------------------------------------------- | :----------------------------------------------------- |
| F95 Zone plugin | Your F95 Zone session cookie.                                    | The secret store. See [Security](security.md#secrets). |
| itch.io plugin  | Your itch.io API key. You can copy it from the itch desktop app. | The secret store.                                      |

To sign in, open the plugin's accounts section, then paste the value. The plugin checks it and saves it.

> [!WARNING]
> A session cookie gives full access to your account. Do not share it. Sign out of the site to end the session.

Plugin settings are a form the plugin defines. Your values are saved in `plugin-data/<id>/settings.json` in the base folder. See [File locations](usage.md#file-locations).

## Setup guide and field help

A plugin can show a setup guide on its page. Its author writes the guide in the `guide` field of `plugin.json`. It holds an optional `intro`, numbered `steps` and optional `account` steps. Each step has a `title`, a `body` and an optional `link` that opens a page in your browser. Only https links are allowed.

```json
"guide": {
  "intro": "You need a demo account first.",
  "steps": [{ "title": "Open the site", "body": "Sign up, then come back here.", "link": "https://demo-site.test" }]
}
```

The `account` steps show on the plugin's Account tab. Its `intro` shows above the steps. Its `actions` is a list of up to 4 command ids from the plugin's own `commands` list. The tab shows one button per action, and each button runs that command. An action id that is not a command of the plugin drops the whole guide, as other guide errors do.

```json
"guide": {
  "account": {
    "intro": "Fastest way: if the demo app is signed in here, press Import key first.",
    "actions": ["import-key"],
    "steps": [{ "title": "Paste it here", "body": "Paste the key into the settings form." }]
  }
}
```

A settings field can also have longer help. The author sets `x-ll-help` on the field. Click the (?) button next to the field to read it.

```json
"apiKey": { "type": "string", "title": "API key", "x-ll-help": "Create a key in the site's account page, then paste it here." }
```

See [Writing plugins](writing-plugins.md) for the rules.

## Sleeping plugins

A plugin that nobody has called for 5 minutes is stopped to free its memory. The plugin shows "Sleeping" in the plugin list. The next request starts it again, and the result is the same as if it had stayed open.

Change the wait in `settings.json` in the base folder. Add `pluginIdleTimeoutMinutes` to the settings object:

```json
{ "pluginIdleTimeoutMinutes": 15 }
```

| Value   | Effect                                           |
| :------ | :----------------------------------------------- |
| `0`     | Never stop a plugin for being idle.              |
| `1`-`1440` | Minutes without a call before the plugin sleeps. |
| Missing | Use the default of 5 minutes.                    |

A plugin with a call in progress, an open browser step, or a running progress job keeps running.

## Known plugins

These two plugins are built as separate projects. They are not in the launcher.

| Plugin   | What it does                                                                              |
| :------- | :---------------------------------------------------------------------------------------- |
| F95 Zone | Reads forum threads with your account, finds download links, and checks for new versions. |
| itch.io  | Searches itch.io, reads the games you own, finds downloads, and checks for new uploads.   |

## Legal notice

> [!IMPORTANT]
>
> - Use plugins only with accounts you own.
> - Download only content you have the right to get.
> - Plugins do not bypass paywalls or access control.
> - Plugins from other authors are not part of the LightLauncher project.

## More

| Topic                    | Page                                  |
| :----------------------- | :------------------------------------ |
| Command list             | [Usage](usage.md#plugin-commands)     |
| Trust, checks and limits | [Security](security.md)               |
| Write your own plugin    | [Writing plugins](writing-plugins.md) |
