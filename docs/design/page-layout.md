[Back to README](../../README.md)

# Page layout

Every page uses the same frame, so a person learns one layout. The look (dark theme, colours, fonts, corners) is the same as before. This page says how the pages are built. The parts are listed in [Shared components](shared-components.md).

## The frame

```
+------+-----------------------------------------------------------+
| nav  | PageHeader   icon  Title          subtitle       [actions] |
| rail +-----------------------------------------------------------+
|      | PageToolbar  [tabs or filter]              [search, view] |
|      +-----------------------------------------------------------+
|      | SplitLayout  side pane  |  main content                   |
|      |                         |                                 |
|      +-----------------------------------------------------------+
|      | SaveBar (only when there are unsaved edits)               |
+------+-----------------------------------------------------------+
```

1. **Header.** `PageHeader` shows the icon, the title and one line of subtitle (for example a count or a status). Page actions go on the right. The primary action is last.
2. **Toolbar.** `PageToolbar` is one row under the header. Tabs or the main filter go on the left. Search and view tools go on the right. It wraps on narrow widths.
3. **Two panes.** `SplitLayout` puts a side pane beside the main content. The side pane is 280px (`--side-pane-width`). Under 1000px it becomes a drawer that opens from a toggle.
4. **Save bar.** `SaveBar` sticks to the bottom and shows only when a page has unsaved edits. It has Discard and Save. Ctrl+S saves.
5. **States.** Long work shows a `LoadingState` or a `ProgressBar` with live counts. An empty list shows `EmptyState`. A failed load shows a `Notice` with a Retry button.

## Breakpoints

| Width | What changes |
| :---- | :----------- |
| Under 1000px | `SplitLayout` side pane becomes a toggle drawer. |
| Under 600px | `SettingRow` stacks the control under the title. |

## Navigation

The nav rail groups the pages with dividers. The groups come from the `group` field in `src/renderer/src/app/routes.ts`.

| Group | Pages |
| :---- | :---- |
| Play | Home, Library, Game Manager |
| Setup | Run, Versions, Prefix, Drive setup, Utils |
| System | Plugins, Settings |

Pages marked `bottom` in `routes.ts` (Notifications) sit at the bottom of the rail. The page title comes from the same `routes.ts` label.

## Pages

| Page | Shared parts used |
| :--- | :---------------- |
| Home (`features/home/`) | `HomeHeader` (PageHeader, PageToolbar, SearchInput), `SplitLayout` for the folder sidebar, `GameGrid` and `GameCard` for the cards, `AddGameDialog` |
| Library (`features/library/`) | PageHeader, PageToolbar with `Tabs` (Games, Updates, Downloads, Incoming), `SplitLayout` for the filters, `GameGrid`, `AddGameDialog`, `LoadingState`, `Notice` with Retry, `EmptyState` |
| Game Manager (`pages/GameManager.svelte`) | PageHeader, PageToolbar |
| Run (`pages/Run.svelte`) | PageHeader, `SaveBar` |
| Edit LSFG (`pages/EditLsfg.svelte`) | PageHeader, `SaveBar` |
| Versions (`pages/Versions.svelte`) | PageHeader, PageToolbar |
| Prefix (`pages/Prefix.svelte`) | PageHeader, PageToolbar, `SplitLayout`, `SaveBar` |
| Drive setup (`pages/DriveSetup.svelte`) | PageHeader, `SaveBar` |
| Utils (`pages/Utils.svelte`) | PageHeader |
| Plugins (`features/plugins/PluginsPage.svelte`) | PageHeader |
| Notifications (`features/notifications/NotificationsPage.svelte`) | PageHeader, PageToolbar |
| Settings (`features/settings/SettingsPage.svelte`) | PageHeader, PageToolbar, `SplitLayout` for the section nav, `SearchInput`, `SettingRow` |

Settings has no `SaveBar`. Each change saves at once. A "Saved" notice shows, and a new one waits at least 2.5 seconds (`features/settings/savedNotice.ts`).

## Writing a new page

1. Start with `PageHeader`. Take the title from `routeTitle` in `routes.ts`.
2. Add a `PageToolbar` only when the page has tabs or tools.
3. Use `SplitLayout` for two panes. Do not write your own side drawer.
4. Use `SaveBar` only for pages that save on Save. Settings saves each change, so it has no bar.
5. Draw loading, empty and error states with the shared parts.
