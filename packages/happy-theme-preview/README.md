# happy-theme-preview

Dev tooling, never shipped in the app. It shows a Happy Theme v1 theme (see happy-cluster
`docs/themes/README.md`) on Desktop, iPhone and Android side by side in one PNG, with a
contrast report. Use it to check a theme before saving it with `personal_save_theme`.

```bash
# From the repository root. Paths are relative to where you run the command.
pnpm --dir packages/happy-theme-preview shot theme.json --out .context/theme.png
```

That writes `.context/theme.png` and `.context/theme.contrast.md`, and prints each panel's
pass count and every failing pair. Look at the PNG (an agent's image reader works), read the
failures, adjust the theme and run it again. The first run builds the page (about 30
seconds). Later runs reuse it until a source changes.

A theme that is invalid under the contract (bad `id`, `name` or `base`, an unknown role, a
`permission-*`, `box-error-*` or `box-warning-*` role, a non-hex colour) renders nothing. The
command prints every problem as `file: path: message` and exits 1. Contrast failures do not
change the exit code: they are a report, not a refusal.

## Before applying a theme

An agent never saves or switches to a theme the person has not seen. First:

1. Render it with `shot`, for each panel it will reach (`--settings` with the snapshot it
   would write shows each platform as it would resolve).
2. Fix every contrast `FAIL` and render again. Leave a `base` row alone: it is the app's own.
3. Show the person the PNG and say what it changes: which platforms (Desktop, web, iOS,
   Android) and which devices, and at which level (`ui.theme` for all, a
   `ui.theme.overrides` platform, or one device).
4. Save it, or make it the active choice, only after they agree. If they ask for changes,
   render again and show them again.

## Commands

| Command                     | What it does                                                                                                                                  |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `shot [theme.json] --out p` | Headless Chromium. Writes the PNG and `<p without .png>.contrast.md`.                                                                         |
| `dev [theme.json]`          | Live page on `http://127.0.0.1:5199` (`--port`). Reloads when a named file changes. An invalid theme shows its problems in the error overlay. |
| `build [--out p.html]`      | One self-contained HTML file (`dist/index.html`) with a paste box for a theme or a settings snapshot.                                         |
| `check:resolve`             | Checks the resolver against the contract's examples.                                                                                          |
| `compare android`           | Diffs the Android panel's screens against the app's own renders (below). Exits 1 over the threshold.                                          |
| `compare ios`               | Diffs the iPhone panel's screens against simulator captures of the app (below). Exits 1 over the threshold.                                   |

`shot` and `dev` take the same options:

| Option                                                 | Meaning                                                                                                                                              |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `theme.json`                                           | The theme every panel shows unless something more specific is given.                                                                                 |
| `--base light\|dark`                                   | No theme: render that base's defaults.                                                                                                               |
| `--desktop a.json`, `--ios b.json`, `--android c.json` | A theme for one panel. Each panel defaults to the positional theme.                                                                                  |
| `--settings s.json`                                    | A settings snapshot, `{"ui.themes", "ui.theme", "ui.theme.overrides"}`. Each panel is resolved as that platform would resolve it, with no device ID. |
| `--system light\|dark`                                 | What a `"system"` choice is drawn as (default light).                                                                                                |
| `--ios-map`, `--android-map`                           | The app's role → token map (default `maps/theme-map.<platform>.json`).                                                                               |
| `--scale 1\|2\|3`                                      | Device pixel ratio of the PNG (default 1).                                                                                                           |

Each panel is labelled with the theme it shows, its `ui.theme`-style choice, and the level
that decided it: `theme <file>`, `--ios <file>`, `--base dark (defaults)`, or a settings level
(`devices[<id>]`, `platforms.ios`, `platforms.mobile`, `ui.theme`, `fallback (system)`). A
panel's own file beats `--settings`, and `--settings` beats the positional theme.

## What the panels are

- **Desktop**: the real `happy-desktop-ui` components (`AppShell`, `Sidebar`, `Message`,
  `Composer`, `FormRow`, `Switch`, `Button`, `CodeEditor`, `DiffSnippet`) inside a
  `ThemeScope` of the theme's base with its colours as `--<role>`, exactly as the app's Custom
  appearance paints.
- **Android**: a replica of the app's home, a conversation and Appearance at the reference
  device's size (411 × 891 dp, drawn at 70%), from the composables' own numbers and the
  app's fonts (`src/app/android/`). Its colours come from the theme through the app's map
  (`androidPalette.ts`); what the app keeps fixed (its own bubble, tile tints, the glass) is
  fixed there too. `compare android` holds it to the real app's pixels.
- **iPhone**: a replica of the app's home, a conversation and Settings › Appearance at the
  reference device's size (iPhone 17 Pro, 402 × 874 pt, drawn at 70%), from the app's view
  dumps (frames, baselines, fonts) in `references/ios/views/` (`src/app/ios/`). Its colours
  come from the theme through the app's map (`iosColors.ts`): each `ColorToken` the screens
  paint is the theme's colour for its role when the theme sets it, else the token's own light
  or dark value. What the app keeps fixed (its own bubble, UIKit switches, the settings tiles,
  bar glyphs) is fixed there too. `compare ios` holds it to the real app's pixels.

    Fonts: the app bundles Figtree and IBM Plex Sans / Mono (SIL OFL), and the replica uses the
    same files (Plex in `src/app/ios/fonts/` with its licence, Figtree from `happy-desktop-ui`),
    so the faces and metrics are the app's own. SF Pro is not redistributable and is not
    shipped: the few SF texts (the status bar, the bubble's time, the search placeholder) fall
    back to `system-ui`, and the status bar is masked in the comparison.

## The maps

`maps/theme-map.ios.json` and `maps/theme-map.android.json` are byte-identical copies of the
apps' own exports (`packages/happy-ios/theme-map.ios.json` and
`packages/happy-android/theme-map.android.json` in the happy repository). Refresh them with:

```bash
packages/happy-theme-preview/scripts/sync-maps.sh [ios-branch] [android-branch]
```

It defaults to the branches the maps were made on (`happy/ios-custom-themes`,
`custom-themes-android`); pass `main main` once they merge. `--ios-map` / `--android-map`
point one run at another file. The shape:

```json
{
    "version": 1,
    "platform": "ios",
    "roles": {
        "surface": { "tokens": ["Palette.surface"], "light": "#ffffff", "dark": "#161616" },
        "text": {
            "tokens": [{ "name": "Palette.settingsText", "light": "#000000", "dark": "#ffffff" }]
        }
    }
}
```

A token may be a name (it takes the role entry's `light` and `dark`) or an object with its own.
A role the app has no token for yet (on iOS `agent-message-text`, for example) is drawn from
the role itself and listed in the panel label and the contrast report, never an error.

## Pixel comparison

`references/android/` holds the real Android app's screens: Robolectric renders of the
composables (`GraphicsMode.NATIVE`, the app's `PHONE` qualifier, 1233 × 2673 px at density 3,
no system bars) of a fixed fixture, home, a conversation and Appearance, each in Light, Dark
and `examples/gruvbox-dark.json`. `references.json` says the device, the fixture and each
file's theme; `layout/` holds each screen's semantics bounds and text lines, where the
replica's numbers were read.

```bash
pnpm --dir packages/happy-theme-preview compare android
```

renders each screen again with the same theme at the same size, diffs it with pixelmatch
(threshold 0.1, anti-aliasing left out), and writes `<screen>-<theme>.png` (reference |
replica | diff) and `summary.md` to `.context/compare/android/`. Over 1% of a screen's pixels
differing fails: what stays under it is glyph rasterisation, while a row out of place, a
wrong colour or a missing element costs more than that alone.

To capture the references again (after the app's screens change), on a Mac or an x86 machine
with the Android SDK, from a happy checkout on `custom-themes-android` or later:

```bash
packages/happy-theme-preview/references/android/capture/capture.sh <happy checkout> <out dir>
```

It runs `capture/ThemePreviewShots.kt` inside happy-android's unit tests (Robolectric has no
Linux ARM runtime) and writes the nine PNGs and the layout dumps.

### iOS

`references/ios/` holds the real iOS app's screens, captured from the `HappyChatHarness` on an
iPhone 17 Pro simulator (402 × 874 pt at 3x, status bar overridden): home, a conversation and
Settings › Appearance, each in Light, Dark and `examples/gruvbox-dark.json`.
`references.json` gives each file's launch arguments and the fixture, `notes.md` how they were
captured and the fonts in use, and `views/` the view dumps the replica's numbers were read
from.

```bash
pnpm --dir packages/happy-theme-preview compare ios
```

works as `compare android` does and writes to `.context/compare/ios/`, with the status bar's
clock and icons masked (SF, and they differ per capture). The threshold is the same 1%. To
capture again, run the harness on a Mac with the launch arguments in `references.json`
(happy branch `ios-reference-captures`).

## Contrast

The report measures the text-on-surface pairs each app paints (WCAG 2 ratio, translucent
colours laid over what is under them). The minimum is 4.5 for reading text and 3 for quiet
text (placeholders, comments, section titles, line numbers) and for controls against their
surroundings.

Every pair is also measured under the base's defaults. A pair the theme pushes below its
minimum is `FAIL`. A pair that already fails with no theme at all, and that the theme does
not make worse, is `base`: the app's own default, listed separately so you see only the
problems your theme caused.

## Examples

`examples/` holds `gruvbox-dark.json`, `solarized-light.json`, `high-contrast-dark.json`
(all pass every pair) and `settings-per-platform.json`, a snapshot with a different theme per
platform and an `ios` override that names a missing theme, so iOS falls through to `mobile`:

```bash
pnpm --dir packages/happy-theme-preview shot --settings packages/happy-theme-preview/examples/settings-per-platform.json --out .context/settings.png
```

## Files

- `happy-theme-v1.json`: byte-identical copy of happy-cluster `docs/themes/happy-theme-v1.json`.
  Replace it, never edit it (formatting skips it).
- `src/core/`: validation (`themeValidate.ts`), resolution (`themeResolve.ts`), palettes,
  maps and contrast. Shared by the CLI and the page.
- `src/app/`: the page. `cli/`: `shot`, `dev`, `build`.

## Known gaps

- The single HTML file is large (about 27 MB): the UI package's renderers come along.
