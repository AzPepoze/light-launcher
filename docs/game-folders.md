[Back to README](../README.md)

# Game folders

LightLauncher scans the folders you watch and finds games in them. Each game folder becomes one card on **Home**. You add watched folders in **Settings** > **Library** > **Game folders**.

## One card per game folder

LightLauncher looks for `.exe` files under each watched folder, down to the depth you set. Files in the same game folder make one card.

```text
Games/                       <- watched folder
├── MyGame/                  <- one card: MyGame
│   ├── MyGame.exe
│   └── Binaries/Win64/MyGame-Win64-Shipping.exe
└── Solo.exe                 <- one card: Solo
```

An `.exe` directly inside a watched folder is its own game.

## Categories

A folder that only holds several game folders is a category. It makes no card. The games inside get their own cards.

| Folder                                                    | Result                                           |
| :-------------------------------------------------------- | :----------------------------------------------- |
| Has no `.exe` of its own and holds 3 or more game folders | Category. No card.                               |
| Has an `.exe` of its own                                  | One card.                                        |
| Holds fewer than 3 game folders with `.exe` files         | One card, even with several `.exe` files inside. |

> [!WARNING]
> A game folder with no `.exe` of its own and 3 or more sub-folders with `.exe` files looks like a category. Put a launcher `.exe` directly in that folder to keep it as one game.

## Which file starts the game

The first rule that applies wins.

| Order | Rule                                                                              |
| :---- | :-------------------------------------------------------------------------------- |
| 1     | The launcher you chose before, if the file still exists.                          |
| 2     | An Unreal Engine shipping build: `<Game>-Win64-Shipping.exe` in `Binaries/Win64`. |
| 3     | A 32-bit file loses. A name with `32`, `x86` or `Win32` counts as 32-bit.         |
| 4     | The name closest to the folder name.                                              |
| 5     | The bigger file.                                                                  |
| 6     | The shorter path, then alphabetical order.                                        |

Other `.exe` files of the folder stay on the card as alternatives. Each one keeps its own settings. Starting another launcher never uses the settings of the first one.

## Card names

The card takes the first name it finds:

| Order | Name source                            | Example                                      |
| :---- | :------------------------------------- | :------------------------------------------- |
| 1     | The name you saved for the game.       | `My Game`                                    |
| 2     | The product name inside the `.exe`.    | `Hollow Knight`                              |
| 3     | The folder name, cleaned.              | `Hollow_Knight_v1.2` becomes `Hollow Knight` |
| 4     | The launcher file name without `.exe`. | `Hollow.exe` becomes `Hollow`                |

Generic names are skipped in steps 2 and 3. Examples: engine names such as `Unity` or `Godot Engine`, launcher names such as `game`, `launcher` or `start`, and Windows names.

Folder names are cleaned like this:

- `_` and `.` become spaces.
- Version endings such as `-v1.2.3` are removed.
- Platform endings such as `-win` or `-pc` are removed.

## Helper programs

Helper programs never show as launchers. These are removed from each game folder:

- Crash handlers, such as `*CrashHandler*.exe`.
- Setup and uninstall programs, such as `*setup*.exe`, `*installer*.exe` and `unins*.exe`.
- Redistributables, such as `*redist*.exe`.
- Other helpers, such as `*notification*.exe`.

## Choose a different launcher

Open the game and pick another `.exe` as its launcher. Your choice is saved in `launcher-preferences.json` in the base folder. See [Usage](usage.md#file-locations).

If that file cannot be read, it is copied to `launcher-preferences.json.bak`, and the choices start empty. Keep the `.bak` file if you want the old choices back.

## More

| Topic                        | Page                  |
| :--------------------------- | :-------------------- |
| Commands, flags and settings | [Usage](usage.md)     |
| Linux setup                  | [Linux](linux.md)     |
| Plugins                      | [Plugins](plugins.md) |
