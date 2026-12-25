[Back to README](../README.md)

# Contributing

This page is for people who change the code or build LightLauncher. For using it, see the [README](../README.md).

Bug reports, ideas and pull requests are welcome: [GitHub issues](https://github.com/AzPepoze/light-launcher/issues).

## Parts

| Part                                 | Written in   | What it does                                                                                                        |
| :----------------------------------- | :----------- | :------------------------------------------------------------------------------------------------------------------ |
| Launcher (`light-launcher`)          | Go           | Serves the UI on `127.0.0.1`, keeps the library and settings, starts the window.                                    |
| Instance (`light-launcher-instance`) | Go           | Runs one game and shows the tray icon until it exits.                                                               |
| UI                                   | Svelte 5     | The screens. Runs in the window page.                                                                               |
| Shell (`light-launcher-shell`)       | Go           | The window program. GTK (WebKitGTK 6.0) on Linux, WebView2 on Windows.                                              |
| Plugin                               | Any language | A separate program that adds a source. See the [plugin SDK](https://github.com/AzPepoze/light-launcher-plugin-sdk). |

The launcher starts the shell with the page address. The UI talks to the launcher over HTTP, with a token from the URL fragment.

## Folders

| Folder              | What is in it                                                      |
| :------------------ | :----------------------------------------------------------------- |
| `core/cmd/launcher` | The launcher program.                                              |
| `core/cmd/instance` | The game runner.                                                   |
| `core/internal`     | Shared Go code: library, downloads, plugins, API, config, logging. |
| `shell/gtk`         | The Linux window program.                                          |
| `shell/webview2`    | The Windows window program.                                        |
| `shell/common`      | Code shared by both window programs.                               |
| `src/renderer`      | The Svelte UI. Vite serves it in development.                      |
| `src/shared`        | TypeScript types shared by the UI.                                 |
| `scripts`           | Build scripts for the Linux and Windows files, and dev helpers.    |
| `packaging/arch`    | Arch packaging (`PKGBUILD`).                                       |
| `docs`              | User docs and images.                                              |

## Prerequisites

| Tool                             | Needed for                       | Notes                                                                    |
| :------------------------------- | :------------------------------- | :----------------------------------------------------------------------- |
| Go                               | Everything                       | Version from `go.mod` (1.25.6).                                          |
| Bun                              | The UI and all `bun run` scripts |                                                                          |
| GTK4 and WebKitGTK 6.0 dev files | The Linux window                 | Arch: `gtk4 webkitgtk-6.0`. Ubuntu: `libgtk-4-dev libwebkitgtk-6.0-dev`. |
| Ayatana AppIndicator 3 dev files | The tray icon (Linux)            | Arch: `libayatana-appindicator`. Ubuntu: `libayatana-appindicator3-dev`. |
| umu-launcher                     | Running Proton games             | Not needed for tests.                                                    |
| NSIS (`makensis`)                | Windows installer                | Optional. Without it the installer is skipped.                           |
| zip                              | Windows files                    | Usually installed.                                                       |

On Windows, run the local build scripts from Git Bash or WSL. `bun run dev` works in a normal terminal.

## Set up

```sh
git clone https://github.com/AzPepoze/light-launcher.git
cd light-launcher
bun install
```

## Run from source

| Command               | What it does                                                                                               |
| :-------------------- | :--------------------------------------------------------------------------------------------------------- |
| `bun run dev`         | Detects the OS and opens the native window on the Vite page.                                               |
| `bun run dev:linux`   | Same, with the GTK window (Linux).                                                                         |
| `bun run dev:windows` | Same, with the WebView2 window (Windows).                                                                  |
| `bun run dev:browser` | Runs the UI, the launcher API and the plugin watcher in one terminal. Open `http://localhost:9245/#t=dev`. |
| `bun run dev:web`     | Same as `dev:browser`, and opens the browser for you.                                                      |
| `bun run dev:vite`    | Starts only the Vite UI.                                                                                   |
| `bun run dev:server`  | Starts only the launcher API.                                                                              |

Each dev script also builds and links the sibling `light-launcher-plugin-*` folders, and rebuilds them when their `src/` files change. To undo a link, run `./bin/light-launcher plugin unlink <id>`.

The plugin SDK comes from GitHub, at the commit in `bun.lock`. To use a local SDK checkout beside this repo instead:

```sh
(cd ../light-launcher-plugin-sdk && bun install && bun link)
bun link @light-launcher/plugin-sdk
```

`bun install --force` goes back to the GitHub version.

## Build

```sh
bun run build
./bin/light-launcher
```

`bun run build` writes `bin/light-launcher` (with the UI built in) and `bin/light-launcher-instance`. On Linux, `bun run build:linux` also builds the GTK window.

Files to install or publish:

```sh
bash scripts/build-linux.sh
bash scripts/build-windows.sh
```

Linux has no release: users build it with the `PKGBUILD` or this script. The Windows script cross-compiles from Linux. The version comes from `git describe --tags --always` with a leading `v` removed.

| File                                                  | Made by                         |
| :---------------------------------------------------- | :------------------------------ |
| `dist/linux/` (the three programs)                    | `build-linux.sh`                |
| `dist/light-launcher-<version>-windows-x64.zip`       | `build-windows.sh`              |
| `dist/light-launcher-<version>-windows-x64-setup.exe` | `build-windows.sh` (needs NSIS) |
| `dist/SHA256SUMS`                                     | `build-windows.sh`              |

### Build one part

| Part                     | Command                        |
| :----------------------- | :----------------------------- |
| Launcher with UI         | `bun run build:launcher`       |
| Instance                 | `bun run build:instance`       |
| GTK shell (Linux)        | `bun run build:shell:gtk`      |
| WebView2 shell (Windows) | `bun run build:shell:webview2` |
| UI only                  | `bun run build:renderer`       |

Remove build output with `bun run clean`.

### Test the Arch package

Build from your committed work:

```sh
cd packaging/arch
rm -rf light-launcher src
LIGHT_LAUNCHER_SRC="git+file://$(git rev-parse --show-toplevel)#branch=$(git branch --show-current)" makepkg -si
```

## Tests and checks

Run these before a pull request. CI runs the same checks.

```sh
bun run lint
bun run format:check
bun run typecheck
bun run test
bun run e2e
```

| Command                 | What it runs              |
| :---------------------- | :------------------------ |
| `bun run test:ui`       | Vitest tests of the UI.   |
| `bun run test:go`       | Go tests.                 |
| `bun run test:coverage` | UI tests with coverage.   |
| `bun run test:watch`    | UI tests in watch mode.   |
| `bun run lint`          | `oxlint` and `go vet`.    |
| `bun run format`        | Formats with `oxfmt`.     |
| `bun run typecheck`     | `tsc` and `svelte-check`. |

The window programs have their own checks:

```sh
(cd shell/common && go test ./...)
(cd shell/gtk && go vet ./... && go test ./... && go build -o ../../bin/light-launcher-shell .)
(cd shell/webview2 && GOOS=windows GOARCH=amd64 go vet ./...)
```

The WebView2 check only compiles for Windows. It cannot run on Linux.

## Coding rules

- Keep handlers thin. Put the logic in services and packages.
- Avoid `any` in TypeScript. Keep Go structs and `src/shared` types in step.
- Log with the project loggers: `core/internal/logger` in Go and `src/renderer/src/lib/logger.ts` in the UI. Do not call `console` directly.
- Run `bun run format` before you commit.
- Update the docs in the same change as the code.

## Commit messages

Use [Conventional Commits](https://www.conventionalcommits.org/): `type(scope): short summary`.

| Type       | Use it for                              |
| :--------- | :-------------------------------------- |
| `feat`     | A new feature.                          |
| `fix`      | A bug fix.                              |
| `perf`     | A speed or memory change.               |
| `refactor` | A change that does not change behavior. |
| `docs`     | Documentation only.                     |
| `test`     | Tests only.                             |
| `build`    | Build files or dependencies.            |
| `ci`       | CI workflows.                           |
| `chore`    | Other maintenance.                      |

- Lowercase, imperative summary, no period, under about 72 characters.
- Add `!` after the type, or a `BREAKING CHANGE:` footer, for a breaking change.
- One commit per logical change.

## Pull requests

1. Fork the repository and create a branch.
2. Make the change and run the checks above.
3. Open a pull request with a short body: a summary, the main changes, and what you ran.

## Release

Only the Windows files are released. Linux users build the default branch from source.

Versions are picked by hand from the commits since the last tag.

| Commit                                  | Version change                     |
| :-------------------------------------- | :--------------------------------- |
| `fix:`                                  | Patch, such as `1.0.0` to `1.0.1`. |
| `feat:`                                 | Minor, such as `1.0.0` to `1.1.0`. |
| `feat!:` or a `BREAKING CHANGE:` footer | Major, such as `1.0.0` to `2.0.0`. |

To publish:

1. Merge the changes to the default branch.
2. Tag the release and push the tag:

   ```sh
   git tag v1.1.0
   git push origin v1.1.0
   ```

3. The **Release** workflow (`.github/workflows/release.yml`) builds the Windows files, makes `SHA256SUMS` and publishes a GitHub Release. GitHub writes the release notes. Check the body after the first run.

To test the build without publishing, open **Actions**, pick **Release**, click **Run workflow**, and keep **dry-run** checked.

The CI workflow (`.github/workflows/ci.yml`) runs the checks above on every pull request and on pushes to `main`.

Check a release file before you run it. See the [README](../README.md#check-the-windows-download).

## Notes

- The Windows files are not signed yet.
- Plugin authoring is in the [plugin SDK](https://github.com/AzPepoze/light-launcher-plugin-sdk).

## More

| Topic                 | Page                   |
| :-------------------- | :--------------------- |
| Use LightLauncher     | [README](../README.md) |
| Commands and settings | [Usage](usage.md)      |
| Plugins               | [Plugins](plugins.md)  |
