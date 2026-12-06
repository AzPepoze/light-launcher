# Reuse existing components

- Before writing any Svelte component or helper, look for one that exists in `src/renderer/src/components/shared/` and the feature folder.
- Use the shared component (for example `Dropdown`, `Modal`, `AppMenu`, `SlideButton`, `RangeSlider`, `NumberField`, `BrowseInput`, `MenuTrigger`, `PageHeader`) instead of raw HTML or a copy.
- UI kit in `components/shared/`:
     - `Icon`: Material Symbols Rounded icon, use instead of `material-icons` spans.
     - `Button`: buttons with `variant` and `size`, spinner while `loading`.
     - `SearchInput`: search box with a search icon, a clear button and Esc to clear; use for every search field.
     - `AddGameDialog` (`features/addgame/`): the one Add game dialog with File, Folder and Search or link tabs. Home and Library both open it; do not build another.
     - `GameGrid` (`components/games/`): virtualized grid or list of game cards, with sections, selection and marquee. Gets items from a `GridSource`.
     - `GameCard` (`components/games/`): one game card in grid or list layout. Build its model with `gameCard.ts` (`cardFromGame`, `cardFromGameInfo`); never read a game in the card.
     - `IconButton`: icon-only button with a required `label`.
     - `Notice`: tinted message box for info, warning, error or success.
     - `EmptyState`: centered icon, title, hint and action.
     - `LoadingState`: small spinner with a label.
     - `Badge`: small pill with a tone.
     - `PageHeader`: page header with an icon, title, subtitle, `actions` on the right and a `toolbar` snippet on a second row; it sits under the app bar.
     - `GlobalSearchButton`: opens the command palette (Ctrl K), centred in the app bar in `App.svelte`; `StatusChip` (`components/status/`): running count pill with the status popover, also in the app bar.
     - `PageToolbar`: one row under the header with `start` and `end` snippets; wraps on narrow widths.
     - `SaveBar`: sticky bottom bar shown only when `dirty`, with Discard and Save; Ctrl/Cmd+S saves.
     - `SplitLayout`: two panes with `side` and `main` snippets; the side becomes a toggle drawer below the 1000px breakpoint.
     - `Section`: card with a title, help line and actions.
     - `SectionTitle`: section heading with icon and count badge; the same type as `Section` and the Home and folder headers.
     - `SettingRow`: title and help on the left, control on the right; under 600px the control drops under the title.
     - `ChoiceRow`: full-width selectable row for filter choices, with a tint when selected and an optional count.
     - `ProgressBar`: bar with a value, or indeterminate when `value` is null.
     - `TransferStages`: Download, Extract, Install steps for a transfer.
     - `TransferMeta`: speed, time left, size and percent of a transfer.
     - `Sparkline`: small line chart of recent samples.
- Transient messages (a check failed, a download was added) go through the notification store (`@stores/notificationStore`), never as stacked Notice blocks; Notice is for page-blocking states only.
- Pages must not start network work on open unless the person asked for it.
- If no component fits, say so in the report and explain the gap. Do not add a near-duplicate.

## Keep the gap list current

- `docs/known-gaps.md` is the single list of what is missing, unproven or planned.
- Add a row the moment the owner asks for something or an agent reports a gap. Tick it when it is done.
- Re-read it after every batch of agents and before every final report.
