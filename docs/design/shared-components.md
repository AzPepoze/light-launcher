[Back to README](../../README.md)

# Shared components

The launcher's UI parts live in one place, so each job has one copy. This page lists the parts, what they do, and the parts that were removed in favour of them. Files are under `src/renderer/src/`.

## Rules

- Before you write a control, check this list. Use the shared part.
- If no part fits, add a generic one in `components/shared/` (or `components/games/` for game cards and grids). Do not add a near copy.
- Shared helpers live in `lib/`. One helper per job.

## Parts

| Part | File | What it does |
| :--- | :--- | :--- |
| Icon | `components/shared/Icon.svelte` | Material Symbols icon. Use it instead of icon spans. |
| Button | `components/shared/Button.svelte` | Buttons with `variant` and `size`. Shows a spinner while `loading`. |
| IconButton | `components/shared/IconButton.svelte` | Icon-only button. `label` is required for screen readers. |
| SearchInput | `components/shared/SearchInput.svelte` | Search box with a search icon, a clear button and Esc to clear. Use it for every search field. |
| Dropdown | `components/shared/Dropdown.svelte` | Pick one option from a list. Shows a badge per option when set. |
| NumberField | `components/shared/NumberField.svelte` | Number input with steps. `noLimit` shows a value as "No Limit". |
| Switch, Checkbox, Slider, RangeSlider | `components/shared/` | Form controls for toggles, checks and ranges. |
| SettingRow | `components/shared/SettingRow.svelte` | Title and help on the left, control on the right. Under 600px the control drops under the title. |
| Section | `components/shared/Section.svelte` | Card with a title, help line and actions. |
| SectionTitle | `components/shared/SectionTitle.svelte` | The heading of a section: icon, title and optional count badge. Same type as `Section`. |
| FolderHeader | `components/shared/FolderHeader.svelte` | Header of a scanned folder on Home: name, path, scan line, count and a folder menu. |
| ChoiceRow | `components/shared/ChoiceRow.svelte` | Full-width row for filter choices, with a tint when selected and an optional count. |
| PageHeader | `components/shared/PageHeader.svelte` | Header: row 1 has the icon, title and subtitle, the search centred, and `actions` and the status on the right. A `toolbar` snippet (tabs, filters) is row 2, left-aligned. `globalTools={false}` hides the search and status (used by the LSFG modal). Under 1000px the search is an icon. |
| GlobalSearchButton | `components/shared/GlobalSearchButton.svelte` | Wide search pill with Ctrl K, centred in the PageHeader. Opens the command palette. An icon under 1000px. |
| StatusChip | `components/status/StatusChip.svelte` | "● N running" or "Idle" pill. Opens a popover with the system status and cleanup actions. |
| PageToolbar | `components/shared/PageToolbar.svelte` | One row under the header with `start` and `end` snippets. Wraps on narrow widths. |
| SaveBar | `components/shared/SaveBar.svelte` | Sticky bar at the bottom, shown only when there are unsaved edits. Discard and Save. |
| SplitLayout | `components/shared/SplitLayout.svelte` | Two panes with `side` and `main` snippets. Under 1000px the side pane becomes a toggle drawer. |
| Tabs | `components/shared/Tabs.svelte` | Tab row with optional badges. |
| Notice | `components/shared/Notice.svelte` | Tinted message box for page-blocking states: info, warning, error or success. |
| EmptyState | `components/shared/EmptyState.svelte` | Centered icon, title, hint and action. `framed` draws the box. |
| LoadingState | `components/shared/LoadingState.svelte` | Small spinner with a label. |
| ProgressBar | `components/shared/ProgressBar.svelte` | Bar with a value, or indeterminate when `value` is null. |
| Badge | `components/shared/Badge.svelte` | Small pill with a tone: neutral, accent, success, warning or danger. |
| Marquee | `components/shared/Marquee.svelte` | Long text that scrolls on hover. Used for card titles. |
| CoverImage | `components/shared/CoverImage.svelte` | Game cover from the library or the media cache. |
| ConfirmDialog, Modal | `components/shared/` | Dialogs. |
| TransferStages, TransferMeta | `components/shared/` | Download, extract and install steps, and speed, time left and size of a transfer. |
| Sparkline | `components/shared/Sparkline.svelte` | Small line chart of recent samples. |
| GameGrid | `components/games/GameGrid.svelte` | Virtualized grid or list of game cards. Has sections, selection, marquee select and keyboard shortcuts. Reads its items from a `GridSource`. |
| GameCard | `components/games/GameCard.svelte` | One game card in grid or list layout. It reads a `GameCardModel`, never a game. |
| gameCard.ts | `components/games/gameCard.ts` | Builds the card model: `cardFromGame` for library games, `cardFromGameInfo` for Home games. |
| gridSource.ts | `components/games/gridSource.ts` | The `GridSource` contract and `arraySource` for a plain list. |
| gridWindow.ts | `components/games/gridWindow.ts` | Which rows and cards are drawn for the scroll position. |
| gridSelection.ts | `components/games/gridSelection.ts` | Selection state: click, Shift, Ctrl, marquee. |
| SelectionRect | `components/games/SelectionRect.svelte` | The marquee rectangle drawn while selecting cards. |
| AddGameDialog | `features/addgame/AddGameDialog.svelte` | The one Add game dialog, with File, Folder and Search or link tabs. Home and Library both open it. |

## Helpers in `lib/`

| Helper | File | What it does |
| :--- | :--- | :--- |
| `formatDuration(seconds, style)` | `lib/features/format.ts` | Time text in a short or clock style. Replaces the per-page elapsed formatters. |
| `bytes`, `speed`, `eta`, `playtime`, `ago` | `lib/features/format.ts` | Size, speed, time left, play time and "time ago" text. |
| `clamp(value, low, high)` | `lib/math.ts` | Keeps a number in a range. |
| `plainMessage(err, fallback)` | `lib/plainMessage.ts` | Turns an error into text for the user. |
| `rpc`, `listen` | `lib/features/rpc.ts` | Calls the Go core and listens to its events. |
| `createLatest` | `lib/latest.ts` | Keeps only the newest reply of a request. Used by the library overview so an old reply never wins. |
| `loadGameIcon`, `loadExeIcon` | `lib/iconService.ts` | Loads a custom icon, then the executable icon, through one queue. |

## Removed

These parts were replaced by the shared ones above. Nothing imports them now.

| Removed | Replaced by |
| :--- | :--- |
| `NumericInput` | `NumberField` with `noLimit` |
| `QuickLaunchHeader` | `PageHeader` and `PageToolbar` |
| `LibraryGrid`, `GameTile` | `GameGrid` and `GameCard` |
| Home grid cards (`GridCard`, `ListGridCard`, `GameCardGrid`) | `GameGrid` and `GameCard` |
| `EmptySectionPlaceholder` | `EmptyState` with `framed` |
| Home `Marquee` (selection box) | `SelectionRect` |
| Home add game modal and Library add dialog | `AddGameDialog` |
| Per-page elapsed text helpers | `formatDuration` |

## More

| Topic | Page |
| :---- | :--- |
| Page frame, toolbars, split panes and nav groups | [Page layout](page-layout.md) |
