[Back to README](../../README.md)

# Page layout

Every page uses the same frame, so a person learns one layout. The look (dark theme, colours, fonts, corners) is the same as before. This page says how the pages are built. The parts are listed in [Shared components](shared-components.md).

## The frame

```
+------+-------------------------------------------------------------------+
| nav  | AppBar                  [ Search games, pages, and actions... ]  [● 2 running] |
| rail +-------------------------------------------------------------------+
|      | PageHeader  icon Title · subtitle                      [actions] |
|      | toolbar (tabs, filters)                                          |
|      +-------------------------------------------------------------------+
|      | SplitLayout  side pane  |  main content                           |
|      |                         |                                         |
|      +-------------------------------------------------------------------+
|      | SaveBar (only when there are unsaved edits)                       |
+------+-------------------------------------------------------------------+
```

1. **App bar.** A thin bar (48px) above the page content, the same on every page. `GlobalSearchButton` is centred and `StatusChip` is on the right. It is hidden on the full-screen LSFG editor. Under 1000px the search is an icon.
2. **Header.** `PageHeader` belongs to the page and sits under the app bar: the icon, the title (title case) and a small subtitle on the left, and the page `actions` on the right. An optional `toolbar` snippet (tabs, filters, page search) is a second row under it, left-aligned. Under 1000px the actions take a row under the title and the toolbar goes below.
3. **Toolbar.** `PageToolbar` is a row under the header. Tabs or the main filter go on the left. Search and view tools go on the right. It wraps on narrow widths. Pages move these tools into the header `toolbar` snippet over time.
4. **Two panes.** `SplitLayout` puts a side pane beside the main content. The side pane is 280px (`--side-pane-width`). Under 1000px it becomes a drawer that opens from a toggle.
5. **Save bar.** `SaveBar` sticks to the bottom and shows only when a page has unsaved edits. It has Discard and Save. Ctrl+S saves.
6. **States.** Long work shows a `LoadingState` or a `ProgressBar` with live counts. An empty list shows `EmptyState`. A failed load shows a `Notice` with a Retry button.

## Breakpoints

Page content fills the window width, with the same page padding on every page. Pages do not set their own width, and grids add columns to use the space.

| Width | What changes |
| :---- | :----------- |
| Under 1000px | `PageHeader` wraps: the search becomes an icon, the tools and the toolbar each take a row.  `SplitLayout` side pane becomes a toggle drawer. |
| Under 600px | `SettingRow` stacks the control under the title. |

## Navigation

The nav rail is 64px wide and shows icons. Hovering it does not widen it, so it never covers the page. Each icon has a tooltip with its name. The sidebar toggle at the top of the rail (under the logo, or beside it when open) opens the rail to 200px with the labels. A pinned rail is a column beside the page, so it pushes the content. The pin is saved in `localStorage` under `ll.nav.pinned`.

The nav rail groups the pages with dividers. The groups come from the `group` field in `src/renderer/src/app/routes.ts`.

| Group | Pages |
| :---- | :---- |
| Play | Home, Library, Game Manager |
| Setup | Run, Versions, Prefix, Drive setup, Utils |
| System | Plugins, Settings |

Pages marked `bottom` in `routes.ts` (Notifications) sit at the bottom of the rail. The page title comes from the same `routes.ts` label.

## Search and status

- The app bar holds `GlobalSearchButton`, which opens the command palette (Ctrl K also works). The palette has its own search box.
- `StatusChip` shows "● N running" or "Idle". A click opens a popover with the system status and the cleanup actions. The popover reads the system only while it is open.

## Pages

| Page | Shared parts used |
| :--- | :---------------- |
| Home (`features/home/`) | `HomeHeader` (PageHeader with search, prefix filter and view toggle in `toolbar`), `SplitLayout` for the folder sidebar, `GameGrid` and `GameCard` for the cards, `AddGameDialog` |
| Library (`features/library/`) | PageHeader with `Tabs` (Games, Updates, Downloads, Incoming) in `toolbar`, and the filter toggle and View in `actions`; the filters fold beside the grid (folded by default under 1000px); `GameGrid`, `AddGameDialog`, `LoadingState`, `Notice` with Retry, `EmptyState` |
| Game Manager (`pages/GameManager.svelte`) | PageHeader with `Tabs` in the toolbar |
| Run (`pages/Run.svelte`) | PageHeader, `SaveBar`. Launch and Run in background sit in the left game panel (`RunActions`), under the launch order; under 1000px they sit under the profile block |
| Edit LSFG (`pages/EditLsfg.svelte`) | PageHeader, `SaveBar` |
| Versions (`pages/Versions.svelte`) | PageHeader, `IconButton` legend tooltip |
| Prefix (`pages/Prefix.svelte`) | PageHeader (tabs in `toolbar`, New prefix in `actions`), `PrefixSummary`, `SplitLayout`, `SaveBar` |
| Drive setup (`pages/DriveSetup.svelte`) | PageHeader, `SaveBar` |
| Utils (`pages/Utils.svelte`) | PageHeader with `Tabs` in the toolbar |
| Plugins (`features/plugins/PluginsPage.svelte`) | PageHeader, `AppMenu` for Add plugin (`PluginAddMenu`) |
| Notifications (`features/notifications/NotificationsPage.svelte`) | PageHeader with `Tabs` in the toolbar and actions |
| Settings (`features/settings/SettingsPage.svelte`) | PageHeader with `SearchInput` in `toolbar`, a group nav (5 groups, `SettingsNav`) that becomes a `Dropdown` under 1000px, `SettingRow` |

Settings has no `SaveBar`. Each change saves at once. A "Saved" notice shows, and a new one waits at least 2.5 seconds (`features/settings/savedNotice.ts`).

## Writing a new page

1. Start with `PageHeader`. Take the title from `routeTitle` in `routes.ts`.
2. Add a `PageToolbar` only when the page has tabs or tools.
3. Use `SplitLayout` for two panes. Do not write your own side drawer.
4. Use `SaveBar` only for pages that save on Save. Settings saves each change, so it has no bar.
5. Draw loading, empty and error states with the shared parts.
