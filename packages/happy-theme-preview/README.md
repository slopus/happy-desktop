# happy-theme-preview

Dev tooling, never shipped in the app. It shows a Happy Theme v1 theme (see happy-cluster
`docs/themes/README.md`) on Desktop, iPhone and Android side by side in one PNG, and audits the
contrast of every element on every screen (AA and AAA). Use it to check a theme before saving it
with `personal_save_theme`.

```bash
# From the repository root. Paths are relative to where you run the command.
pnpm --dir packages/happy-theme-preview shot theme.json --out .context/theme.png
```

That writes `.context/theme.png`, the contrast audit (`.context/theme.contrast.md` and `.json`,
and an annotated PNG per failing screen in `.context/theme.contrast/`), and prints each screen's
failures. Look at the PNG (an agent's image reader works), read the failures, adjust the theme
and run it again. The first run builds the page (about 30 seconds); a run takes about a minute
and a half, since every screen is rendered twice, under the theme and under its base.

A theme that is invalid under the contract (bad `id`, `name` or `base`, an unknown role, a
`permission-*`, `box-error-*` or `box-warning-*` role, a non-hex colour) renders nothing. The
command prints every problem as `file: path: message` and exits 1. Contrast failures do not
change `shot`'s exit code; `contrast` is the command that fails on them (see
[Contrast](#contrast)).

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
| `shot [theme.json] --out p` | Headless Chromium. Writes the PNG, after the contrast audit: `<p>.contrast.md`, `.contrast.json`, `.contrast/` (p without `.png`).            |
| `contrast [theme.json]`     | The contrast audit alone: every screen, every element. Exits 1 when the theme puts anything below the level. See [Contrast](#contrast).       |
| `contrast --references ios` | The same audit on the real apps' screenshots (`references/`), held against the harness's. `android` too. Exits 1 when the two disagree.       |
| `dev [theme.json]`          | Live page on `http://127.0.0.1:5199` (`--port`). Reloads when a named file changes. An invalid theme shows its problems in the error overlay. |
| `build [--out p.html]`      | One self-contained HTML file (`dist/index.html`) with a paste box for a theme or a settings snapshot.                                         |
| `bundle [--out dir]`        | `shot` and `contrast` as a folder that runs with only Node 22+ and a Chromium (below). Default `dist/standalone`.                             |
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
| `--level aa\|aaa`                                      | `contrast`, `shot`: the level that counts as failing (default `aa`).                                                                                 |
| `--platform desktop,ios,android`                       | `contrast`, `shot`: which panels to audit (default all three).                                                                                       |
| `--json out.json`                                      | `contrast`, `shot`: also write the JSON report there.                                                                                                |
| `--out-dir dir`                                        | `contrast`: where the reports and annotated PNGs go (default `.context/contrast/<theme id>/`).                                                       |

Each panel is labelled with the theme it shows, its `ui.theme`-style choice, and the level
that decided it: `theme <file>`, `--ios <file>`, `--base dark (defaults)`, or a settings level
(`devices[<id>]`, `platforms.ios`, `platforms.mobile`, `ui.theme`, `fallback (system)`). A
panel's own file beats `--settings`, and `--settings` beats the positional theme.

## What the panels are

- **Desktop**: the real `happy-desktop-ui` components (`AppShell`, `Sidebar`, `Message`,
  `Composer`, `FormRow`, `Switch`, `Button`, `CodeEditor`, `DiffSnippet`) inside a
  `ThemeScope` of the theme's base with its colours as `--<role>`, exactly as the app's Custom
  appearance paints.
- **Android**: a replica of the app's home, a conversation, a channel and Appearance at the reference
  device's size (411 × 891 dp, drawn at 70%), from the composables' own numbers and the
  app's fonts (`src/app/android/`). Its colours come from the theme through the app's map
  (`androidPalette.ts`); what the app keeps fixed (tile tints, the glass) is
  fixed there too. `compare android` holds it to the real app's pixels.
- **iPhone**: a replica of the app's home, a conversation, a channel and Settings › Appearance at the
  reference device's size (iPhone 17 Pro, 402 × 874 pt, drawn at 70%), from the app's view
  dumps (frames, baselines, fonts) in `references/ios/views/` (`src/app/ios/`). Its colours
  come from the theme through the app's map (`iosColors.ts`): each `ColorToken` the screens
  paint is the theme's colour for its role when the theme sets it, else the token's own light
  or dark value. What the app keeps fixed (UIKit switches, the settings tiles,
  bar glyphs) is fixed there too. `compare ios` holds it to the real app's pixels.

    Fonts: the app bundles Figtree and IBM Plex Sans / Mono (SIL OFL), and the replica uses the
    same files (Plex in `src/app/ios/fonts/` with its licence, Figtree from `happy-desktop-ui`),
    so the faces and metrics are the app's own. SF Pro is not redistributable and is not
    shipped: the few SF texts (the status bar, the bubble's time, the search placeholder) fall
    back to `system-ui`, and the status bar is masked in the comparison.

The channel, on all three, shows a person's incoming bubble, an agent's and the reader's own,
from `incoming-message-background`, `agent-message-background`, `channel-background` and the
`user-message-*` pair, or the roles they follow when a theme leaves them out (`channelColors`
and `ownBubbleColors`, `src/core/themeMap.ts`). It has no reference capture.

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
and Gruvbox Dark as it was then (`references/themes/gruvbox-dark.json`). `references.json` says the device, the fixture and each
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
Settings › Appearance, each in Light, Dark and Gruvbox Dark as it was then
(`references/themes/gruvbox-dark.json`; the example has changed since).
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

```bash
# Every screen of every panel at AA (the default); exits 1 when the theme puts anything below it.
pnpm --dir packages/happy-theme-preview contrast theme.json
pnpm --dir packages/happy-theme-preview contrast theme.json --level aaa --platform ios,android
pnpm --dir packages/happy-theme-preview contrast --settings s.json --json .context/contrast.json
pnpm --dir packages/happy-theme-preview contrast --base dark      # the app's own defaults
```

It renders every screen (Desktop's window; iPhone and Android home, a conversation and
Appearance) alone at its device's size and density, and measures every element against what it
is actually drawn on, not a list of role pairs:

- **Text** (WCAG 1.4.3 / 1.4.6). The text's computed colour, every opacity above it applied,
  laid over each pixel behind its line boxes in a second render with every text and icon
  hidden. That ground is whatever the screen paints there (a card, a bubble, glass, a gradient,
  the dock's glow); the worst pixel, less the worst 2% (stray edges), gives the ratio. The font
  size and weight decide large text (24 px, or 18.66 px at 700). **AA** 4.5, large 3; **AAA**
  7, large 4.5.
- **Non-text** (WCAG 1.4.11). Icons and glyphs (icon-font glyphs, SVGs, marks drawn with boxes
  such as the braille signal) against what they sit on, as text is. Control boundaries
  (buttons, fields, switches, the send button, badges) and state indicators (selected rows,
  switch thumbs, `aria-selected`, `aria-current`, `aria-checked`) against what is around them:
  the fill against the surroundings, or a border or rim all the way round, whichever is
  stronger. A control drawn exactly as its surroundings has no boundary at all and is
  identified by its label or icon, which are measured on their own. **AA** 3. WCAG has no AAA
  for these; the audit's **AAA** asks an enhanced 4.5 of its own, and says so in the report.
- **Panels**. Every surface against its parent surface: cards and rows on the floor, headers,
  sheets, the composer, bubbles, code blocks. WCAG asks nothing of surfaces, but a card the
  colour of what it stands on is not there: its rows float on the floor. Under **1.05** it
  **blends in** and fails **AA**; under **1.1** it is **indistinct** and fails **AAA**; a
  divider or border at 3 or more on some side passes either way. The apps' own steps are about
  1.08 to 1.2. This is the commonest mistake a theme makes, so every panel failure carries a
  `fix:` line: the role to move and a colour that gives 1.1, the way the base's step goes, or,
  when the card and what it stands on are painted from one role on that platform, that no value
  of the role can separate them and how to leave it to the base there. iOS paints the home
  screen's floor (`Palette.surface`) and its cards (`Palette.groupedCard`) both from `surface`,
  so any theme that sets `surface` makes the iPhone home cards vanish (1.00); until the app
  maps one of them to another role, give iOS a variant without `surface`
  (`ui.theme.overrides.platforms.ios`).

What the DOM says decides each element's kind. The phone replicas, whose screens are boxes and
spans laid out absolutely, name the rest with `data-audit` (`icon`, `control`, `panel`,
`indicator`, `floor`, `skip`), `data-audit-label` and `data-audit-group` (one mark drawn as
several boxes); `src/app/contrastCollect.ts` is the page's side, `src/core/audit.ts` the
measuring. Something painted over most of a text (a row scrolled under the dock) is left out.

### The base

Each screen is measured under the theme and again under its base's defaults (Light or Dark with
no colours). A level the base's defaults fail for the same element is the base's, not the
theme's: the app's own problem (iOS's glass header buttons stand 1.5 off the floor in Dark
already). It is listed apart, with a note when the theme made it worse, and does not change
the exit code. With `--base light|dark` there is nothing to compare: every failure is reported
as the app's, and the exit code says whether the defaults pass.

### Output

- The Markdown report: a table per screen (AA and AAA failures, indistinct panels, the base's
  own), then every failure the theme caused, numbered per screen, with the text, the element's
  readable path, both colours, the ratio, the minimum, the base's ratio, and the roles that
  painted each side (`text-secondary via Palette.rowText`; `(default)` when the theme leaves
  that role to its base; `fixed: UIKit.placeholder` for what the app does not theme). Change
  the role on the side that can move.
- The JSON report: the same, plus every element failing any level (`allFailing`).
- `<platform>-<screen>.png` for each screen with a failure at the level: the screen with every
  failure outlined and numbered as in the report, red for the theme's, grey dashed for the
  base's.

`contrast` writes them to `.context/contrast/<theme id>/` (`--out-dir`); `shot` next to its PNG,
and the PNG's sidebar shows each screen's counts and worst failures. `contrast` exits 1 when the
theme puts anything below the level (`--level aa|aaa`, default `aa`; AAA includes AA), 2 on bad
arguments.

### The workflow for agents

Before applying a theme (`personal_save_theme`):

1. Run `shot theme.json --out .context/theme.png` (or `contrast theme.json`).
2. Fix every AA failure the theme causes, on every platform and screen: change the role the
   report names for the side that can move (usually the text or the surface; a `fixed:` side
   can't). When the person asks for AAA, run with `--level aaa` and fix those too, including
   indistinct panels.
3. Run it again until it passes, then show the person the PNG (and the annotated screens, if
   anything is left in the base's list that they should know about).

### Checked against the apps

`contrast --references ios|android` runs the same rules on the real apps' screenshots in
`references/`. The elements come from the apps' own dumps (`references/ios/views/`, the
Android layout dumps): labels, the home rows' drawings, the chat's plans, glyph images, the
braille signals, the glass buttons, cards and switches. Natively there is no render without
the text, so the ink and the ground are read from the same pixels: the ground is the
commonest colour under the element, the ink its strongest 1% of pixels, and the ground pixels
those the ink reaches less than 2% of the way. Then the harness audits the same screens under
the same themes, and every element both find must fail the same levels (or, on a level's edge,
measure within 7%). It writes `report.md` (with the side-by-side tables) to
`.context/contrast/references-<platform>/` and exits 1 on any disagreement.

On all nine iOS and nine Android references the two agree on every matched element. On the
Gruvbox Dark iOS home as first captured (`references/themes/gruvbox-dark.json`), both find:

| Element                                | App  | Harness | Fails                                   |
| -------------------------------------- | ---- | ------- | --------------------------------------- |
| Header glass buttons, server picker    | 1.53 | 1.51    | AA (3), as in Dark's defaults: the base |
| Dock "Search" placeholder on its glass | 3.13 | 3.90    | AA (4.5)                                |
| Section titles (BOTS, TASKS, PROJECTS) | 5.30 | 5.30    | AAA (7)                                 |
| Every row title but the unread one     | 5.30 | 5.30    | AAA (7)                                 |
| Server picker's chevron                | 3.45 | 3.50    | enhanced AAA (4.5)                      |
| Cards on the floor (`groupedCard`)     | 1.00 | 1.00    | indistinct (AAA)                        |
| "+", braille signals, "?" badge        | 5.30 | 5.30    | pass (3 / 4.5)                          |

The "+", the braille signals and the "?" badge pass both levels: they are as dim as the row
text (all `text-secondary`), which only AAA's 7 for text catches; raising `text-secondary`
lifts them with it.

## Examples

`examples/` holds `gruvbox-dark.json`, `solarized-light.json` and `high-contrast-dark.json`,
and `settings-per-platform.json`, a snapshot with a different theme per platform and an `ios`
override that names a missing theme, so iOS falls through to `mobile`. Each example fails AA on
the iPhone home (its cards blend into the floor: both are `surface` on iOS, above) and on
Desktop's diff (`diff-context-bg` left on `surface`); everything else passes AA. None passes AAA everywhere: what is left is mostly
`text-secondary` and code colours between 5 and 7, and grouped cards that are the floor's own
colour (indistinct), which the themes keep for their character. The original Gruvbox, which
the iOS and Android references were captured with, is kept in `references/themes/`.

```bash
pnpm --dir packages/happy-theme-preview shot --settings packages/happy-theme-preview/examples/settings-per-platform.json --out .context/settings.png
```

## Files

- `happy-theme-v1.json`: byte-identical copy of happy-cluster `docs/themes/happy-theme-v1.json`.
  Replace it, never edit it (formatting skips it).
- `src/core/`: validation (`themeValidate.ts`), resolution (`themeResolve.ts`), palettes,
  maps, WCAG contrast (`contrast.ts`) and the audit's measuring (`audit.ts`). Shared by the CLI
  and the page.
- `src/app/`: the page; `contrastCollect.ts` is the audit's side of it.
- `cli/`: `shot`, `dev`, `build`, `compare`, `contrast`; `cli/contrast/` renders and measures
  the screens (`session.ts`, `audit.ts`), writes the reports (`report.ts`, `run.ts`) and reads
  the apps' dumps for `--references` (`native*.ts`).
- `references/themes/`: the themes the references were captured with, byte for byte. The
  examples have changed since (Gruvbox Dark failed the audit); `compare` and the Android
  replica's Appearance fixture read these, so the references stay comparable without a recapture.

## Standalone

`bundle` makes the harness a folder an agent can run without this repository: no checkout,
install or build. It is what the team skill `theme-preview` ships (`/skills/team/theme-preview`).

- `preview.html.br`: the built page, brotli'd (about 3 MB), unpacked on first run. Only what the
  screens load is kept: `bundle` serves the page with every large data URL turned into a request
  and every code grammar instrumented, renders every screen of every panel under Light, Dark
  and the per-platform example, and empties what nothing asked for.
- `cli/shot.mjs`, `cli/contrast.mjs`: the commands, bundled with esbuild, with Playwright
  replaced by `cli/standalone/playwrightCdp.ts`, a DevTools client over Node's own WebSocket
  that takes screenshots as Playwright does (whole-pixel clip, still animations, fonts ready).
- `maps/`: the apps' maps.

```bash
node <dir>/cli/shot.mjs theme.json --out .context/theme.png
```

Chromium is `HAPPY_CHROME` (or `CHROME_PATH`), else Playwright's cache, else a system Chrome or
Chromium. Every audit screen it renders is pixel-identical to `shot`'s, and the contrast reports
are the same; only labels that print a file's path differ. Run `bundle` again, and copy the
folder into the skill, when the page, the apps' screens or the maps change.

## Known gaps

- The single HTML file is large (about 27 MB): the UI package's renderers come along.
