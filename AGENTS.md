# Reuse existing components

- Before writing any Svelte component or helper, look for one that exists in `src/renderer/src/components/shared/` and the feature folder.
- Use the shared component (for example `Dropdown`, `Modal`, `AppMenu`, `SlideButton`, `RangeSlider`, `NumberField`, `BrowseInput`, `MenuTrigger`, `PageHeader`) instead of raw HTML or a copy.
- UI kit in `components/shared/`:
     - `Icon`: Material Symbols Rounded icon, use instead of `material-icons` spans.
     - `Button`: buttons with `variant` and `size`, spinner while `loading`.
     - `SearchInput`: search box with a search icon, a clear button and Esc to clear; use for every search field.
     - `GameGrid` (`components/games/`): virtualized grid or list of game cards, with sections, selection and marquee. Gets items from a `GridSource`.
     - `GameCard` (`components/games/`): one game card in grid or list layout. Build its model with `gameCard.ts` (`cardFromGame`, `cardFromGameInfo`); never read a game in the card.
     - `IconButton`: icon-only button with a required `label`.
     - `Notice`: tinted message box for info, warning, error or success.
     - `SourceProblemNotice`: a plugin/source error with its hint and one fix button (open account/settings, retry, open link).
     - `EmptyState`: centered icon, title, hint and action.
     - `LoadingState`: small spinner with a label.
     - `Badge`: small pill with a tone.
     - `Section`: card with a title, help line and actions.
     - `SettingRow`: title and help on the left, control on the right.
     - `ChoiceRow`: full-width selectable row for filter choices, with a tint when selected and an optional count.
     - `ProgressBar`: bar with a value, or indeterminate when `value` is null.
     - `TransferStages`: Download, Extract, Install steps for a transfer.
     - `TransferMeta`: speed, time left, size and percent of a transfer.
     - `Sparkline`: small line chart of recent samples.
     - `Tabs`: tab strip with a sliding indicator. `orientation` is `horizontal` (default) or `vertical`; `variant` is `pill` (default), `underline` or `rail` (icon-only tiles, `iconOnly` tabs). Pass children to get the shared content slide.
     - `TabPanel`: slides the active tab's content in by direction; use only when the content cannot sit inside Tabs.
     - `tabEnter`: slide for a tab panel that stays mounted while hidden (`use:tabEnter={{ active, direction }}` on its root element).
- Every tab strip must animate its content through `Tabs` children or `TabPanel`.
- Transient messages (a check failed, a download was added) go through the notification store (`@stores/notificationStore`), never as stacked Notice blocks; Notice is for page-blocking states only.
- Pages must not start network work on open unless the person asked for it.
- If no component fits, say so in the report and explain the gap. Do not add a near-duplicate.
- Game state (playing, downloading, installing) comes only from `stores/gameActivity` (`gameActivity.activityOf(game)`, `gameActivity.stop(game)`, `gameActivity.downloads`). Pages never poll sessions or create `DownloadsState`; mount with `gameActivity.acquire()`.

## Check Go changes for Windows

- After changing Go code, also run `GOOS=windows CGO_ENABLED=0 go vet ./core/...`: it catches Unix-only calls, tests included, before CI does.

## Track gaps in GitHub issues

- Open work (missing, unproven or planned) lives in GitHub issues, not in a doc file.
- When the owner asks for something or an agent reports a gap, search open and closed issues first, then open one or comment on the match.
- Before every final report, list the issues the batch opened or closed.
