[Back to README](../README.md)

# Known gaps and to-do list

This page lists what is missing, unproven or planned. Tick a box when it is done.

> [!NOTE]
> Status: `[ ]` open, `[x]` done.

## Windows

| Status | Item |
|---|---|
| [ ] | Run the WebView2 window on a real Windows machine. It has only been built, not run. |
| [ ] | Run the WebView2 `--assist` mode on real Windows or Wine. It is cross-compiled and its pure helpers are tested, but the COM capture path is unproven. |
| [ ] | Run the NSIS installer on Windows (`makensis` is not installed on the build machine). |
| [ ] | Code signing for the Windows binaries and installer. |
| [x] | Windows core and unit tests pass under Wine. |
| [x] | Download folders, install folders and file names follow Windows rules, so data made on Linux opens on Windows. |
| [ ] | Check old Windows 10 without WebView2 (the installer needs the bootstrapper). |

## Release and repos

| Status | Item |
|---|---|
| [x] | The SDK package is publishable: public metadata, `prepublishOnly`, and a tag-driven npm workflow with provenance. |
| [ ] | Publish the SDK to npm (needs the `@light-launcher` scope/token), then switch the plugin repos from the local `file:` dependency to the published version. |
| [x] | `actionlint` and `shellcheck -x` run clean on the workflows and `scripts/*.sh`; the few shellcheck findings were fixed. |
| [x] | Make the plugin SDK and plugin repos public and push them. |
| [x] | The launcher reads a versioned HTTPS `plugins.json` index and shows installable entries in the Community dialog; the URL is a setting. |
| [ ] | Host and publish a real `plugins.json` and its package URLs/digests; until then the Community dialog says the list is not configured. |
| [x] | Plugin packages can be signed (`llp keygen` / `llp sign`); the app lists trusted key fingerprints and can add/remove keys. |
| [ ] | Publish the project's public signing key and a community registry host; no release URL or key is published yet. |

## Home page

| Status | Item |
|---|---|
| [ ] | Check the Home status line (library load and folder scan) and the "No games yet" empty state by eye in the real window. Only typecheck, tests and build so far. |
| [x] | Skeleton tiles on the first library load. Built and tested, not seen in a window. |
| [x] | The scan status shows the folder being scanned ("Scanning Library... 3 of 5"). Built and tested, not seen in a window. |
| [x] | Game cards show a neutral skeleton while an icon is pending, share in-flight loads, and use the rocket only when the icon is truly missing or failed. Grid and list views match. |
| [ ] | Home header: one toolbar row (search, prefix, view toggle | select, help), Add game as the primary action, and the live scan line in the subtitle. Built and tested; check by eye at 1600x900 and 1000x700. |
| [ ] | Home scan progress: the bar under the toolbar and the folder header bar show while a scan runs. The "Scanning <folder> · 40%" state was not reproduced on the data copy (no scan ran), so it is tested by unit test only. |
| [ ] | Home sidebar view uses the shared split layout; under 1000px the folder list is a toggle drawer. Measured sizes only; check by eye. |
| [x] | Home grid keeps its last row clear of the closed System Status drawer: the bottom reserve is the drawer's peek height (98px) plus 16px. Measured in the browser. |
| [x] | Home scroll height: 336 games are drawn in full (about 10.1k px at 1600 wide). The old grid's 3660 px was a partial list: it stopped at 69 of 336 cards because its chunked sentinel never loaded the rest. Measured. |
| [ ] | Home at 390x844: no element past the edge and no sideways scroll. Checked by overlap scan and one screenshot. Check by eye in the real window. |
| [ ] | Grid card shows the game path on hover; long paths truncate. Check by eye in the real window. |
| [ ] | Larger gear button on grid cards. Check by eye in the real window. |
| [ ] | Home: the System Status drawer moved here from Game Manager, and the grid fills the space above it. Measured in the browser; check by eye in the real window. |
| [ ] | Home: duplicate game folder path logic is replaced by the shared `getGamePath`, and Home's order now matches the shared order. Check that Home open-location and remove still use the right path. |
| [ ] | Home: remove and blacklist still use the profile's launcher path, not the shared path. Decide whether to switch. |
| [ ] | Drag an `.exe` (or a folder) onto Home to add it. Built and unit-tested; the path comes from `text/uri-list`. Unproven on WebKitGTK (Linux shell) and WebView2 (Windows): check that the drop gives a path and the overlay shows, by eye in the real window. |
| [ ] | Drop does nothing if the platform gives no `text/uri-list` path. Then the user gets an error toast; a shell-side drop bridge would be the fix. |

## Plugin system

| Status | Item |
|---|---|
| [x] | Consent screen on install and update. |
| [x] | Drag and drop install (zip or folder). |
| [ ] | Install several plugins at once from one drop or picker. Each gets its own consent. Only typecheck, tests and build so far: check the "Plugin 2 of 3" dialog and the grouped site list by eye in the real window. |
| [ ] | Plugin screens: the consent ledger, queue bar, list rows and motion. Only typecheck, tests and build so far: check them by eye in the real window. |
| [ ] | A folder that holds several plugin folders is skipped with a hint, not expanded. Drop each plugin folder on its own. |
| [x] | Plugin updates from GitHub Releases: `repository` field, manual "Check for updates", update screen with consent, release `SHA256SUMS` check, and rollback when a new version does not start. |
| [x] | The scheduler runs a daily `plugins.update-check` job; the startup check and "Check now" remain. |
| [x] | Release workflow in each plugin repo (not yet run on GitHub). |
| [x] | The scheduler rebuilds its jobs when a plugin is installed, updated, enabled or its settings change; no restart. |
| [x] | Dropping a newer local package updates the installed plugin in place through `PluginInstallOrUpdate`; data/secrets survive, failed starts roll back, same version gives a clear error. GitHub updates stay strict. |
| [ ] | The install dialog still says "Install plugin" when the same package will update an installed plugin. Use the preview's manifest id and the installed list to switch the title/confirm copy. |
| [x] | Settings form built from each plugin's `settings.schema.json`. |
| [x] | Nested objects in a settings schema are not drawn (only top-level fields). |
| [x] | SDK docs for the `settings.changed` notification and the `x-ll-*` schema extensions. |
| [ ] | Check the settings form by eye in the real window (only typecheck, tests and build so far). |
| [x] | Host options for a download folder, a subfolder per game, install after download and delete archive, including the optional `source.prepareDownload` result hints. |
| [ ] | The game file download button is wired to `source.prepareDownload` but only tested with fakes and the fixture plugin. Click it in the real window with a plugin that opens the browser step. |
| [x] | A plugin game's detail has a "Refresh files" action that calls `LibraryRefreshFiles`, replaces old file rows/plugin ids, and updates the displayed detail. RPC/mapping tested; button visibility is typechecked only. |
| [ ] | Closing the browser window during a file download is covered by a unit test only. Check the error text in the real window. |
| [ ] | The Download button's busy text ("Finish the step in the browser window") is checked by typecheck and build only. Look at it in the real window. |
| [x] | The launcher never calls `source.sync` and never schedules update checks. Plugin sync and interval settings have no effect until a scheduler exists. |
| [x] | A running plugin gets a `settings.changed` notice when settings are saved (no restart; plugins must read settings per call). |
| [x] | Embedded browser assist on Linux (GTK): ready, download (filename, size, Cookie, Referer, User-Agent), closed and persistent profile cookies verified against a local test page in a real window. |
| [ ] | Check the GTK shell's external-link opening and transparent window by eye. The link rules and flags are unit-tested only. |
| [ ] | F95 now uses the host `browser.assist` service. A real F95 download through the embedded window is untested. |
| [ ] | Embedded browser assist on Windows (WebView2) is untested on Windows. |
| [x] | If the request that started a browser step ends first, the host cancels `browser.assist` and closes the window. |
| [x] | Removing a plugin deletes every secret for it, including keys saved before the per-key tracking existed; keyring stores fall back to recorded keys when they cannot enumerate. |
| [x] | Stop plugins that stay idle for 5 minutes, with `pluginIdleTimeoutMinutes` to change or disable it. |
| [ ] | Check the "Sleeping" plugin badge by eye in the real window (only typecheck, tests and build so far). |
| [x] | The idle-stop tests timed out under load: the watcher armed its timer for "wait N seconds" a moment after it computed N, so a clock step in between moved the deadline. It now arms the timer for an absolute deadline (240 stress runs, no failures). |
| [ ] | Plugin dev mode UI: the **Link folder** button, the **Dev** badge and **Unlink**. Unit-tested only; check them by eye in the real window. |
| [ ] | Plugin dev mode folder watcher (restart on save, 300 ms debounce) is not tested on Windows. |

## F95 plugin

| Status | Item |
|---|---|
| [x] | MEGA downloads work: F95 1.0.2 returns an `aes-128-ctr` key/nonce and the host decrypts the finished file before install. Limitations: AES-CTR has no MAC (a wrong key on a non-install download is undetected), and the key is stored in plaintext in the downloads row. |
| [ ] | Ask F95 Zone staff for written permission. Until then the README says it is not approved. |
| [x] | Contact line in the README (an issue on the now public repo). |
| [ ] | Cannot set: patch-over-full, skip extras, include pre-releases (the parser does not keep that information). |
| [x] | Delete the F95 plugin's own CDP code once the host browser assist service is used. |

## itch.io plugin

| Status | Item |
|---|---|
| [ ] | Favourites-only import and bundle-or-key filter (the itch API does not expose them). |
| [ ] | Upload type preference (only `default` is documented). |
| [x] | Default request delay is 1000 ms (it was 0). |

## Library and UI

| Status | Item |
|---|---|
| [x] | Covers are cached and shown through the cover route. |
| [x] | Covers that older builds stored in another app's folder are copied into the media cache once on start, and missing ones are downloaded again. The cover route sends `Cache-Control: no-cache`. |
| [x] | Library page groups local games and plugin games. |
| [x] | Cached screenshots are served through the media route and shown in the detail panel. |
| [ ] | Covers behind a login (F95) may fail because media fetches send no cookies. |
| [x] | Remove the old `/api/cover/{id}` route (the media route replaced it). |
| [x] | `bun run build:launcher` embeds the UI, so the launcher starts without `--ui`. |
| [x] | The NativeWayland setting now sets `GDK_BACKEND=wayland` (or `x11`) for the GTK shell, so the toggle takes effect after restart. |
| [x] | The GTK shell remembers the window position and size between runs. |
| [ ] | The GTK shell can only restore the window position on X11; Wayland does not let a client place a toplevel. |
| [x] | Cover and screenshot images are evicted from memory least-recently-used first (200 entries). |
| [x] | Source filter shows labels from the library instead of raw ids. |
| [x] | The game detail can link an existing install folder. |
| [x] | The Updates page shows the update-check history with paging. |
| [ ] | Check the new Library page and drop zone by eye in the real window. |
| [ ] | Middle-click autoscroll is checked by typecheck, tests and build only; try it in the real window. |
| [x] | Home card per game folder: the backend is done, but the "Choose launcher" menu on the card is not in the UI yet. |
| [x] | Long game names scroll on hover on Home cards and Library tiles. The marquee code is copied in two places (see the shared marquee row below). |
| [ ] | Helper programs are found by name only. A helper with another name still shows as a launcher. |
| [x] | A forced scan of 2,000 executables takes about 80 ms, which is acceptable. |
| [x] | Each scan folder has an editable depth (`-1` for no limit) and ignore patterns; the automatic grouping heuristic still applies inside those bounds. |
| [x] | The Library UI reads sources, tags and stats from `LibraryOverview` and pages `LibraryList`. |
| [x] | `LibrarySyncSource` accepts sync-only sources (`sync:games` / `sync:index`) and saves games returned by `source.sync`. |
| [x] | Scheduled sync uses `Library.SyncSource`, so sync-only sources save their games on the timer just like a manual sync. |
| [x] | The Library sidebar for plugin sources: the overview carries each source's `sidebar`, and the page browses it through `LibraryBrowse` and `LibraryFilters`. Fixed groups, dynamic choices and a sort with direction are drawn. |
| [ ] | Check the plugin Library sidebar by eye in the real window with the fixture plugin (only typecheck, tests and build so far). |
| [ ] | Plugin browse grid in a source group: picked choices show the plugin's results. Built and unit-tested; not seen in a window. |
| [x] | Browse results open the add dialog with their link. Retry asks the failed source again. A plugin group stays visible while its browse is on. Built; not seen in a window. |
| [ ] | Check the browse grid against a real plugin that sends no total count (the grid grows one page at a time). |
| [ ] | Home: scanned games use the cover from the Go payload (`cover`, `coverLocal`) before the exe icon. Built and tested; not seen in a window. |
| [ ] | Home: a folder group shows its header and skeleton before the scan ends, then fills as each folder finishes. Not seen in a window. |
| [ ] | Home: the folder count shows "..." while the folder loads. Not seen in a window. |
| [ ] | Library: the local exe-icon fallback for coverless games needs a real window check. |
| [ ] | Home now uses the shared GameGrid and GameCard. Built and tested; the grid, sections, sticky folder headers, selection and card menus need a check by eye in the real window. |
| [ ] | Home visual changes from the old grid: the folder box border and padding are replaced by a section gap; the mouse-follow spotlight is replaced by a dominant-colour tint. Not yet accepted; the coordinator decides. |
| [x] | Home grid cards show a play sign on hover and keyboard focus again (`GameCard` `playOverlay`, CSS only). Built; check by eye. |
| [ ] | Home skeleton tiles are the shared GameGrid placeholder cards, so HomeSkeleton is gone. Check the first-load look by eye. |
| [ ] | Add game is one dialog with File, Folder and "Search or link" tabs, used by Home and Library. The old Home modal and Library dialog are deleted. Folder search with no result stays on the config step so the depth can change. Built and tested; check each tab by eye. |
| [ ] | Home: the selection box is now `SelectionRect`, and EmptySectionPlaceholder is removed; empty sections use the framed EmptyState. |
| [ ] | Library: local games ignore the sort direction. `toLibraryFilters` does not send `order`, so the list always uses the sort's own order. |
| [ ] | Library: one source at a time. Check by eye in the real window. |
| [ ] | Library grid now uses the shared GameGrid and GameCard: covers, badges, the running dot on running games, the skeleton and the local exe icon. Check by eye in the real window. |
| [ ] | Library grid and header scroll: check by eye in the real window. Checked by code and tests only: grid spacing, sticky title and tabs, rail and sidebar placement, no horizontal scroll at phone width. |
| [ ] | Library narrow width and update count: check by eye in the real window. |
| [x] | Updates tab at 390x844: the Notes and Update buttons sit under the title, and none are clipped. Checked by measurement; check by eye in the real window. |
| [ ] | `MarkSeen` has no callers, so the unseen update checks never clear. The Updates badge now uses the game count from the header instead. |
| [ ] | Library card size slider in the View popover beside the tabs saves `LibraryCardSize` and sizes the grid. Landscape covers get 1.6 times the width, so 16:9 tiles stay large. Check by eye in the real window. |
| [ ] | Game drawer redesign: full-bleed cover with the title on it, facts grid, tags and description with "Show more", notes box with scroll, wider drawer (640px), fade and slide in and out. Check by eye in the real window. |
| [x] | Settings sections scroll in their own column; the side nav stays put at 1600x900 and becomes a drawer under 1000px, closed after a pick. Checked by measurement and screenshots; check by eye in the real window. |
| [x] | Settings at 390x844: the scan depth stepper was 29px wider than the sections column. Fixed; no element passes the column edge now. Checked by measurement. |
| [x] | The plugin SDK docs describe `sidebar`, the `browse:filters` capability, `source.browse` and `source.listFilters`. |
| [x] | itch implements `source.browse`/`source.listFilters` with a search sidebar. It scrapes itch.io's public search HTML; there is no stable search API or pager, and sort is best-effort. |
| [ ] | Library card size is in the View popover beside the tabs (Games tab only) and landscape covers scale up. Check by eye in the real window. |
| [ ] | Library game drawer redesign: full-bleed cover, facts grid, tags with show all, description with show more, notes box with scroll, 640px width, and fade and slide in and out. Check by eye in the real window. |
| [ ] | Library drawer actions are icons with tooltips (Play, Open page, Refresh files, Open folder location); Play is a white round button and actions are 36px. Check by eye in the real window. |
| [ ] | Library image viewer for drawer screenshots has zoom, pan, minimap, previous and next, and a thumbnail strip; only the viewer math is tested. Check by eye, and check that Escape closes only the viewer. |
| [ ] | Library drawer has a Launch executable row that changes the exe through the update call. Check by eye in the real window. |
| [ ] | Library drawer has an open folder location button that uses `OpenFileLocation`. Check by eye in the real window. |
| [ ] | Library tile corner badges are solid: update is yellow and install is green. Check the light theme contrast. |
| [ ] | Library files grouped by platform use full-width headers, and the counts line up with the download buttons. Check with a game that has Windows and Android files. |
| [ ] | Library sidebar Engine and tag options come from owned games, and picking one filters the owned list; checked only with injected test data. Restart the core and check the real counts. |
| [ ] | Library sidebar has an owned Tags group for plugin sources that have no tag group. Check with real counts. |
| [ ] | Library sidebar choices load when a source opens, are cached in memory, and each group has a refresh control; checked in the browser. Check by eye in the real window. |
| [ ] | Core: owned-game engine filter and per-source engine and tag counts in the library overview; tests pass. Engine names are stored under one known spelling: a one-time start-up cleanup rewrites old rows and clears unknown ones. Check after the core restart. |
| [ ] | Library drawer stored paths moved from the Game♥ folder to Games in the library database (backup taken). Check Play on a few games. |
| [x] | Core: a saved launch path that is missing gives a misleading "no executable found" message; it should name the stored path. Fix the message in `core/internal/library/launch.go`. |
| [ ] | Exe icons on Windows are not read yet: `icon_windows.go` returns no icon. The Go PE icon reader and its disk cache are Linux only. |
| [ ] | The Go exe icon reader is tested with synthetic PE files and 30 real games. Icon frames with 1, 4 or 8 bit palettes have no unit test. Icons it cannot read still go through `icoextract` and ImageMagick. Check more games. |

## Library, Updates and Downloads UI

| Status | Item |
|---|---|
| [x] | Shared UI kit: Icon, Button, IconButton, Notice, EmptyState, LoadingState, Badge, Section, SettingRow, ProgressBar, TransferStages, TransferMeta, Sparkline and ChoiceRow. |
| [x] | Library with a source rail, a filter sidebar and tag search. |
| [x] | Plugin-provided card cover ratio, card actions and sidebar. |
| [x] | Card size and blur settings. |
| [x] | Downloads and Updates redesign with progress, speed and time left. |
| [x] | Update-check settings, global and per source, with a due time per game and a 15 minute scheduler. |
| [x] | Notification center with history. |
| [x] | Plugin errors shown as notifications. |
| [x] | `AuthRequired` error code: a missing API key gives one notice instead of hundreds of errors. |
| [x] | The API token is kept in `sessionStorage`, so it survives a reload. |
| [ ] | Nothing has been seen in a running window for the latest UI work: Library tabs, right side game panel, grouped Files, choice rows, notification center and Updates settings. |
| [x] | Updates and Downloads are top tabs in Library, and the game detail is a right sidebar. |
| [x] | Home loading and scan status: status line, skeleton tiles, folder name in the scan line, empty state instead of endless rocket tiles. Built and tested, not seen in a window. |
| [x] | Game detail is a right sidebar panel (about 420 px, overlay with backdrop on narrow windows). Built and tested, not seen in a window. |
| [x] | Game files are grouped by platform with icons. Built and tested, not seen in a window. |
| [x] | Updates (with one sub-tab per source) and Downloads are Library tabs and gone from the nav. Built and tested, not seen in a window. |
| [x] | Update history rows carry `source`; the source tab filters and pages on the server, so its pages stay full. |
| [x] | Downloads sampling is owned by the long-lived library state; it continues while the Downloads tab is closed and stops when no transfer is active. |
| [x] | F95 file kinds are `full`, `patch`, `mirror` and `attachment`; Full/Patch badges are intentional and other kinds stay unbadged. |
| [x] | The Library overview carries `kind`, `capabilities`, `sync` and `updateCheck`; the Updates page reads them from the overview instead of `PluginsList`. |
| [x] | Updates, Downloads and Incoming mount lazily on first visit and then stay mounted but hidden; in-flight and expanded state survives tab switches. Per-tab scroll still uses the shared page scroller. |
| [x] | Library sidebar and rail have no background or divider; choices are rows with a tinted selected state, no checkbox. |
| [x] | Library cards: no Installed badge, name and version in a hover overlay on the cover, denser 12 px grid. |
| [x] | Updates page shows "Last checked X ago · Next check in Y" from `nextRunAt`. |
| [x] | Notification center as a full page, with its bell at the bottom of the left rail. Built and tested, not seen in a window. |
| [x] | Rebuilt `bin/light-launcher` and `bin/light-launcher-instance` with the embedded UI. |
| [x] | Folder-scanned and hand-added games are imported into the library SQLite database as the local source; F95 and itch rows live in the same list and the overview lists all sources. Home and Library read the same rows. Migrated a copy of the real 258-local/106-F95/39-itch database. Not seen in a window. |
| [x] | F95 1.0.1 and itch 0.1.0 rebuilt against the current SDK, packed, installed, and `source.listFilters` answered through the host with real engine options. |
| [x] | Windows plugin binaries rebuilt and both `.llplugin` packages repacked; each Windows `.exe` now contains `source.listFilters`. The installed Linux copies are unchanged; a Windows install uses the new packages. |
| [ ] | Local games are now library rows with launch settings, but launching one from the Library and its prefix/Proton/playtime behavior has only been unit-tested. Check in the real window. |
| [x] | Plugin commands are covered in the command palette: entries carry the plugin/command ids, running one calls `PluginCall`, and a plugin without commands adds none. |
| [ ] | The plugin command palette entries are unit-tested only; check the badge, labels and result toast in a running window. |
| [x] | One-time cleanup removes the stale itch "API key is not configured" history rows (including the `(code -32603)` form); real failures stay. |
| [x] | Per-source "Check every" now sets a minimum gap before that source's games are due again. |
| [x] | The overview sends the `sync` flag; `canSyncGames` reads it and local games never show Sync now. |
| [x] | The first enabled plugin that claims a source id owns it; later plugins with a colliding id are marked broken with a clear error. |
| [x] | `pages`, `hooks`, `launchAdapters`, `importers` and `themes` are rejected in apiVersion 1 with a clear error; the SDK schema and docs no longer advertise them. |
| [x] | F95's initialize-time `settings.get` no longer times out: the supervisor held its state mutex across the handshake, so the host service blocked until the plugin gave up. Starts now use a separate start lock, and a regression test covers host calls during initialize. |
| [x] | The shared Dropdown has an optional search box for lists over 8 choices; select-type Library sidebar groups pass the plugin's `searchable` flag. |
| [x] | Sources expose the plugin games folder; scan-folder rows show a non-blocking warning when a folder overlaps it. Path matching is unit-tested. |
| [x] | Plugin update checks carry `not_found`, `rate_limited` or `untrusted_host`; the UI no longer matches error text. |
| [x] | IPC errors carry a stable `code`; `method_not_found`, `auth_required` and the plugin RPC codes reach `InvokeError`. |
| [x] | No `.btn` buttons remain in the plugin screens. PluginRow's full-row button and the sites disclosure stay raw on purpose: Button cannot express their layout/aria structure without neutralizing the kit. |
| [x] | The text marquee is one shared component used by GameCard. |
| [x] | A test scans every renderer `.svelte` file and fails on new `class="btn` or `material-icons` spans; the one external-link anchor is explicitly allowed. |
| [x] | The remaining `material-icons` spans and `.btn` controls moved to `Icon`/`Button`/`IconButton`; only the GameDetail external-link anchor stays raw. |
| [x] | The Updates settings source list no longer calls `PluginsList`; it reads one local library overview and shows each source icon and label. |
| [x] | `SettingRow` has an optional icon slot; the Updates settings source rows use it instead of local row markup. |
| [x] | `Checkbox` is intentionally kept for `PluginConsent` only. |
| [ ] | Library right-click menu with play, favorite, page, folder, launch settings, refresh files and remove. Built and tested; not seen in a real window. |
| [ ] | Remove asks first and offers hide/blacklist or delete folder; the delete guards are unit-tested. Not seen in a real window. |
| [ ] | Game drawer remove icon in the action row. Built and tested; not seen in a real window. |
| [ ] | Plugin games have no blacklist: removing one deletes its row, so a later plugin sync can add it again. Local games are blacklisted by path. |
| [x] | Library header: the title comes from the route list (`routeTitle`), the counts line, and one Add game button. Screenshots at 1600x900 and 1000x700. |
| [x] | Library toolbar is one row: tabs on the left, and on the Games tab a View popover with the card size slider on the right. Screenshots at both sizes. |
| [x] | Library filters are a split pane beside the grid. Under 1000px they are a toggle drawer. Screenshot at 1000x700; not seen in a real window. |
| [x] | Source rail: each icon has a name flyout on hover and focus, and an aria-label "Name (count)". This was already in place before the redesign. |
| [x] | Updates covers: a cover that fails or is missing shows the placeholder icon (shared `CoverImage`). The cause is in the Go cache and in Chromium: the remote covers are blocked (`ERR_BLOCKED_BY_ORB`), and 21 of the 27 update games have no cached cover file (`coverLocal` is null). |
| [x] | Covers that failed were never retried: a sync with the same version skipped the game, so its cover stayed empty. Now a sweep at start and after each sync queues every game with a `cover_url` and no `cover_path`, and a failed URL waits 1 hour, doubling up to 7 days (`cover_retry.go`). On a copy of the library, 20 reset covers came back (122 to 142) and startup stayed at about 108 ms. Still open: one itch cover URL returns 403 (dead object), and one F95 GIF (14.7 MB) takes 41 s, over the 30 s fetch timeout and the 12 MiB cap. Cap and timeout are now settings (default 32 MB, 120 s). The 70 games in the old note did not reproduce: that copy had 2 games with a `cover_url` and no `cover_path`. |
| [ ] | Downloads: the paste-a-link bar is a second row of tools under the toolbar. Decide whether to move it into the toolbar. |
| [ ] | Downloads and Incoming: check the states by eye in the real window. Incoming now has a loading state, an error with Retry, and a "Nothing waiting" empty state. |
| [x] | Download messages (such as the 7-Zip warning) go through the notification store, not a Notice above the list. |
| [x] | Library scroll: 0 long tasks in the Library in 3 runs before and after the redesign (data copy, 1600x900). |

## Versions, Prefix, Utils and Plugins pages

| Status | Item |
|---|---|
| [x] | Versions, Utils and Plugins at 390x844: no sideways scroll and no element past the edge. Header buttons wrap, the Utils table stacks. Checked by measurement; check by eye in the real window. |
| [ ] | Versions: check the Steam and External badges, the legend info tooltip and the ProtonDB, ProtonPlus and ProtonUp icons by eye in the real window. |
| [ ] | Prefix: check the Wine tools, Settings and Advanced tab strip, the "Choose a Proton version" placeholder with its disabled message, and the tools grid columns by eye in the real window. |
| [ ] | Prefix Manager: setup runs in order (runtime, location, tools), tools are disabled with a reason, tabs sit in one card, and the selected prefix has its own state. Browser checked at 1440 and 390; check the no-Proton notice and its Versions button by eye. |
| [ ] | Prefix Manager: a "Save changes" / "Discard" bar appears under the summary line when the Proton version or a Settings option differs from the saved config. Leaving the page, or picking another prefix, asks Stay / Discard / Save and leave. Built and unit-tested (`stores/leaveGuard.ts`); check the bar and the dialog by eye in the real window. Browser close is not guarded. |
| [ ] | Utils: check the status badges, the install hints and the single LSFG-VK card filling the row by eye in the real window. |
| [ ] | Utils: Vulkan-Tools and Lossless.dll have no install hint, because neither `docs/linux.md` nor the PKGBUILD names a package for them. |
| [ ] | Plugins: check the Unsigned note, the Details cue and the "Add plugin" button by eye in the real window. |
| [ ] | Plugins: the install dialog title still says "Install plugin". Align it with "Add plugin". |
| [ ] | Plugins: "Add plugin" is a menu (Choose files, Choose folder, Community, From link). "From link" is an addition to the three items asked for, so it keeps the link and Link folder dialog reachable. Confirm it stays. |
| [ ] | Plugins: the plugin manifest has no icon field, so every plugin keeps its letter avatar. Add an icon field to the manifest to show real icons. |
| [ ] | Versions: the empty state with "Scan again" and the shortened paths (full path in the tooltip) are not seen with real data. Check by eye with zero installs and with a long path. |
| [ ] | Utils: the install bar fills from the install events. The remove bar is indeterminate because removal sends no progress. Check both by eye in the real window. |
| [ ] | Notifications: the filter tabs sit left and "Mark all read" and "Clear all" right in one toolbar. Check by eye at 1000x700. |

## Browser mode

| Status | Item |
|---|---|
| [ ] | The `RestartApp` call emits a `restart-app` event that no code handles (`core/internal/services/appsvc/register.go` line ~85), so the restart after the transparency and display platform toggles does nothing. Fix or remove the event later. |
| [ ] | `SettingsState.setOpenInBrowser` has no test. `vitest.config.ts` has no Svelte plugin and no `@stores` alias, so the class cannot be imported in tests. Add both to test the setter. |
| [ ] | Check that `PickFile` and `PickFolder` work in a plain browser tab on Linux and on Windows. The renderer falls back to invoke when `window.llShell` is missing (`src/renderer/src/lib/transport.ts` around line 151). |
| [ ] | The `--web` flag opens the Windows default browser with `rundll32 url.dll,FileProtocolHandler <url>`. Confirm that the `#t=` token in the URL survives on Windows. Not tested from Linux. |

## Migration

| Status | Item |
|---|---|
| Won't do | Moving old Electron-era data on first start. The only user chose a clean start, so v2 may break old data. |
| Won't do | Reading the old Electron flags file and rewriting old config paths. |
| Won't do | Import of old interesting-launcher data. v2 starts clean. |
| [ ] | Keep schemas of new data versioned from now on, so later releases can migrate. |
| [x] | Cover paths are stored relative to the media folder, so a moved or copied data folder keeps its covers. A one-time migration rewrites old absolute paths when the file is there. Tested with a copied data folder, not on an installed build. |

## Code quality

| Status | Item |
|---|---|
| [x] | Duplicate config and activity code in `appsvc` and `runtimesvc`. |
| [x] | `llp validate` checks that the settings file exists. |
| [x] | The itch `parseRef` is as strict as the F95 parser. |
| [x] | Update flow downloads a package twice (once to preview, once to install). |
| [x] | Failed plugin installs leave their upload folder until the next start. |
| [x] | The downloads restart test failed under load with `SQLITE_BUSY`: its SQLite helper had no busy timeout. The opener is now `downloads.OpenSQLite`, shared with the launcher. 300 runs under load with `-race` pass. |

## Product choices still open

| Status | Item |
|---|---|
| [ ] | Update the launcher itself from its GitHub Releases (separate install step on each OS). Not now. |
| [ ] | Optional auto-update for plugins when permissions do not change. Not wanted for now: updates are always manual. |
| [ ] | Deep links (`lightlauncher://`). |
| [ ] | Thai and English text, and accessibility checks. |
| [ ] | macOS support (out of scope for now). |

## Game Manager and Run

| Status | Item |
|---|---|
| [ ] | Game Manager page header added. Check by eye in the real window. |
| [ ] | Game Manager at 390x844: no element past the edge and no sideways scroll. The heatmap shrinks to fit. Checked by overlap scan and one screenshot. Check by eye in the real window. |
| [ ] | Last Game Manager rows clear the status drawer when collapsed. Check by eye in the real window. |
| [ ] | Last Game Manager rows clear the status drawer when expanded. The drawer height depends on its content, so the padding may not be enough. Check by eye in the real window. |
| [ ] | Heatmap legend shows level text. Check by eye in the real window. |
| [ ] | Stale tab chip has a tooltip. Check by eye in the real window. |
| [ ] | Run page redesign (two columns, launch order strip, grouped settings) is typechecked and unit tested only. Check by eye in the real window at 1440x900 and 390x844: no field under the fixed action bar on narrow screens. |
| [ ] | Empty "Launcher executable" hint is not done. It needs `components/run/ExecutableSelector.svelte`, which is outside this slice. |
| [ ] | Library "Launch settings" button opens the Run page with the game's saved config or defaults. Check by eye in the real window. |
| [ ] | Run page labels and toggles are sentence case, but the Prefix page shares `ConfigForm`, so its labels changed too. Check by eye there. |
| [ ] | Run page settings keep a gap from the scrollbar and the game executable field no longer overflows its card at narrow widths. Check by eye at 1440x900 and 390x844. |
| [ ] | Prefix > Quick setup > .NET Framework 4.8 (WPF) replaces the prefix's DLL symlinks with real files, clears stale `dotnet40`/`dotnet48` lines from `winetricks.log`, then runs `winetricks -q dotnet48` with Proton's own wine. The same steps run by hand made Insult Order start; the in-app button is unit-tested only. Check: click Install on a fresh prefix, status goes Installing then Installed, game starts. |
| [x] | Tell the user before a .NET install that Wine may show "uninstaller: The application with GUID ... was not found" popups (winetricks removing Wine Mono that Proton set up differently), and that they should click OK. Done in the component description. Still open: remove Mono in the launcher so the popups never show. |
| [ ] | Before launch, a .NET exe in a prefix that forces native `mscoree` without real .NET shows a clear message with an "Install .NET 4.8" action instead of "exit status 53". Built and unit-tested. Installed (non-local) library games and Run page profiles with an empty or bare-name prefix show the message without the Install button, because the UI does not know their prefix path. |
| [x] | The pre-launch .NET check also requires a real `system32/mscoree.dll` (not a symlink into Proton). Checked against a broken and a fixed prefix. |
| [ ] | `winetricks` missing from the launcher's PATH shows a clear error. Check on a machine without winetricks. |
| [ ] | The .NET Framework install's log file is written under the launcher logs folder. Check the file after a real install. |
| [ ] | Game Manager fits the screen; on desktop the left and right columns scroll inside their own boxes. Measured in the browser; check by eye in the real window. |
| [ ] | Gamescope **Force Cursor Grab** toggle passes `--force-grab-cursor`, so a game's mouse lock stays inside the window on Wayland. Unit-tested; check in the real window that the pointer no longer escapes at the screen edge. |
| [ ] | The Versions page and the Proton pickers on Run and Prefix tag each build as **Wayland** or **X11 only**, and the **Wine Wayland** toggle sets `PROTON_ENABLE_WAYLAND=1`. Unit-tested; check the tags against the installed builds and the mouse lock in the real window. |
| [ ] | Run page left column is flat (no card), with the game icon and profile name in one row. Typechecked and built; check the spacing by eye at 1440x900 and 390x844. |

| [ ] | Game Manager redesign: the Recent, Interest and Stale tabs sit in the header toolbar (the Tabs and Scroll toggle was removed), Playtime holds Today and the heatmap, and a load failure shows a Retry notice. Screenshots at 1600x900 and 1000x700 only; check by eye in the real window. |

## Wine prefix drives

| Status | Item |
|---|---|
| [x] | Game disks are mapped to a free drive letter in the prefix before launch, automatically. Built and tested with the real mount table; check a game launch by eye. |
| [ ] | Drive setup page: set up disks and folders once for every prefix, including C:. Backend and unit tests pass; the page is not checked in a real window yet. Check by eye, then add a disk and launch a game. |
| [ ] | GTA V says "Please run Grand Theft Auto V using Rockstar Games Launcher". The Rockstar Launcher is on the Windows disk. Set that disk as C: in Drive setup, then launch and check whether the dialog is gone. |
| [ ] | GTA V on Linux stayed running past 30 seconds after the fix that starts Proton games in the game's folder. Built and unit-tested; the game was not launched. Check by launching through the launcher and confirming `ScriptHookVDotNet.log` appears in the game folder. |
| [x] | Several games run at once in one prefix: Proton games start with `PROTON_VERB=run`, so a second game no longer waits for the first to close (`wineserver -w`). Checked: Insult Order and Aurora Crystal ran together for 90 s through the instance binary, sharing one wineserver. Not tested: two games on one prefix with different Proton builds. |
| [ ] | OpenIV still shows CEP-001 when its `Core.xml` path (C:) differs from the letter it runs from. The drive mapping does not change that path. |

## Recent UI batch

| Status | Item |
|---|---|
| [ ] | Settings search is a bar above the sections: typing lists matching sections and Enter jumps to one. Checked by measurement; check by eye in the real window. |
| [ ] | Settings marks the active section with an accent bar. Checked in the browser; check by eye in the real window. |
| [ ] | Settings Wine prefix location is a row with an editable path, a Save button and a browse icon. Checked in the browser at 1440 and 390; check by eye in the real window. |
| [ ] | Settings Downloads number fields use the shared number stepper with custom arrows. Checked in the browser for Retries; check by eye in the real window. |
| [ ] | All shared number inputs (NumberField, RangeSlider value box) use the shared number stepper. Only RangeSlider's Card size was checked in the browser; check the scan depth field (NumberField). |
| [ ] | Dialogs, dropdown, app menus and toasts animate in and out. Only Dropdown was checked in the browser; check Modal, AppMenu and toasts by eye. |
| [ ] | Native `title` tooltips are replaced by the shared tooltip action across the app, and the Stale tab keeps its accessible name. The browser check was partly blocked (Versions and Game Manager not reached); check by eye. |
| [ ] | Folder menu items (FolderHeader, LauncherMenu) are raw buttons styled by AppMenu `.menu-item`. No shared MenuItem exists yet; add one and move them to it. |
| [ ] | Search boxes (SearchInput), the Quick Launch header buttons and the Home sidebar now use the shared Button and IconButton. Check by eye at 1440x900 and 390x844. |
| [ ] | Run, Prefix, Drive setup and the LSFG editor use the new page frame (header, toolbar, save bar, split layout). Checked in the browser at 1600x900 and 1000x700 with no cut-off or horizontal scroll; check by eye in the real window. |
| [ ] | Prefix install progress is an indeterminate bar with a status text and elapsed time. The backend sends text only, no percent, so a real bar needs a percent field on `PrefixComponent`. |
| [ ] | LSFG editor: Apply is now the Save bar with Discard, and the Save bar appears only after a change. Check by eye in the real window. |
| [ ] | Run page: the Save bar and the leave prompt follow unsaved settings. Check by eye in the real window. |

## Settings page redesign

| Status | Item |
|---|---|
| [x] | Settings uses the shared page frame: header title from `routeTitle("settings")`, a short subtitle, `SplitLayout` with the grouped section nav, and a toolbar search. The no-match state is an `EmptyState`. Checked at 1600x900 and 1000x700 by screenshots and measurement (no horizontal scroll). |
| [x] | Every section uses `Section`, `SettingRow` and the new `ToggleRow` (`Switch` with On/Off). Section titles match the nav labels. |
| [x] | Auto-saved changes show one "Saved" notice at most every 2.5 seconds (`features/settings/savedNotice.ts`), so a slider drag does not spam. Saves that already show their own message keep it. |
| [ ] | Four fields keep their own Save button: Discord application ID, community plugin index, Wine prefix folder and each game folder's settings. The page has no `SaveBar` because most settings save as you change them. Say if you want these four on one `SaveBar`. |
| [ ] | The side nav drawer and the section jump at 1000x700 were checked by measurement and screenshots only. Check by eye in the real window. |
| [ ] | `SettingRow` stacks its control under its text only through Settings page CSS (under 600px). Move that rule into the shared `SettingRow` so other pages get it too. |
| [ ] | `SettingsTextField` lives in `components/settings`. Move it to `components/shared` when a second page needs a plain text input. |
| [ ] | The "Saved" notice is in `SettingsState`, which the test setup cannot import (see the Browser mode section). Only the throttle rule is unit tested. |
