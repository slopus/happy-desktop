# Custom themes

Happy Desktop shows System, Light, Dark and Midnight, plus each theme the
person saved on the server they are using. Saved themes are Happy Theme v1, the
same themes Happy on iOS and Android show. They are usually made by an agent
("make it warmer", "darker sidebar", "teal accents"). The window repaints as
soon as the server reports the change, with no reload or restart.

The contract is happy-cluster's `docs/themes/README.md`. Its role list with
each role's light and dark default is `happy-theme-v1.json`, copied byte for
byte to `packages/happy-desktop-state/src/appearance/happy-theme-v1.json`.

## Where themes live

Themes are the person's own user settings on each server, so switching servers
switches the theme too. Agents change them with the `personal_*_theme` tools,
not by editing files:

- `ui.themes` is the library, `{ "version": 1, "themes": [Theme, …] }`, with at
  most 24 themes. A theme is
  `{ "id": "gruvbox-dark", "name": "Gruvbox Dark", "base": "dark", "colors": { "surface": "#282828" } }`.
  `base` is `"light"` or `"dark"`. Every role not in `colors` takes that base's
  default, and the base also sets the color scheme of the window, browser tabs
  and previews. `colors` maps roles to `#rgb`, `#rgba`, `#rrggbb` or
  `#rrggbbaa`.
- `ui.theme` is the default for every device: `"system"`, `"light"`, `"dark"`
  or `"custom:<id>"`.
- `ui.theme.overrides` holds more specific choices of the same form:
  `platforms.desktop` for this app, `platforms.web` for the Cloud web app, and
  `devices["i-<installId>"]` for one installation. Desktop names its install ID
  as `deviceId` when it signs in, and the server lists it under that key.

The window resolves the most specific level first: its own device entry, then
its platform (on the web app, `web` and then `desktop`), then `ui.theme`, then
System. A level that is invalid or names a theme missing from the library is
skipped. The app reads tolerantly. It ignores an unknown role or a bad color on
its own and skips a theme with a bad id or base, so an older app still reads a
newer library. `permission-*`, `box-error-*` and `box-warning-*` are not roles,
so a theme cannot disguise permission choices or warnings.

## Before applying a theme

An agent shows a theme before it applies it. It renders the theme with
`packages/happy-theme-preview` (`shot`, see its README), fixes every contrast
`FAIL`, then shows the person the PNG and names which platforms (Desktop, web,
iOS, Android) and devices the change reaches. It saves the theme or makes it
the active choice only after the person agrees.

## Picking one

Settings → General → Theme, the theme menu in the status bar and the command
palette list System, Light, Dark and Midnight, then each saved theme by name.
A pick is written to the level that decides this device's theme: its device
entry if it has one, else the platform entry that applies, else `ui.theme`.
When a platform or device choice overrides the default, the Theme row says so.
On a build whose host reports an install ID, "Only on this device" moves the
choice into this device's entry, or removes it from there. The Cloud web app
has no install ID and no device level.

Midnight is Desktop's own deeper Dark. Picking it writes `dark`, and a server
choice of `dark` keeps Midnight showing.

## The old local custom theme

Older builds kept one hand-made theme as `customTheme` in
`~/.happy/desktop/config.json`. On first run with a non-empty one, the app
saves it once to each server's library as id `custom`, named "Custom", and
leaves the local field alone. A Midnight base becomes `"dark"`, with
Midnight's colours that differ from Dark written into `colors`. If that theme
was selected, it is selected on the server too. The config's `appearance` now
holds a saved theme's scheme, `"light"` or `"dark"`. An older `"custom"` there
means the saved theme `custom`.

The window frame the host paints around the page, and the Windows title bar,
use the base palette's colours, not a saved theme's.

## Roles worth knowing

The full list is `happy-theme-v1.json`, which `THEME_COLOR_ROLES` in
`packages/happy-desktop-state/src/appearance/customTheme.ts` must match
(`pnpm lint` in that package checks it). Each role is a CSS variable in
`packages/happy-desktop-ui/src/theme.css` (for example `surface` is `--surface`),
as `theme-map.desktop.json` beside it lists. The ones that shape the overall look:

| Role                                               | What it paints                                       |
| -------------------------------------------------- | ---------------------------------------------------- |
| `groupped-background`                              | The window floor: sidebar, rail, settings background |
| `surface`                                          | The main content panel, tabs, and cards              |
| `surface-high`                                     | Recessed areas such as code blocks                   |
| `surface-selected`, `surface-pressed`              | Selected and pressed rows                            |
| `header-background`                                | Panel headers; on Windows, also the title bar        |
| `divider`                                          | Hairlines between areas                              |
| `input-background`                                 | The composer and inputs                              |
| `user-message-background`                          | The person's own chat bubbles                        |
| `incoming-message-background`                      | Other people's bubbles in channels and DMs           |
| `agent-message-background`                         | An agent's bubbles in channels and DMs               |
| `channel-background`                               | The wallpaper behind channels and DMs                |
| `text`, `agent-message-text`, `user-message-text`  | Main text                                            |
| `text-secondary`, `groupped-section-title`         | Quieter text and section headings                    |
| `text-link`                                        | The accent: links, active states                     |
| `button-primary-background`, `button-primary-tint` | The main action button and its label                 |
| `composer-send-background`, `composer-send-icon`   | The round send button in the composer and its arrow  |
| `terminal-background`, `diff-context-bg`           | Terminal and diff backgrounds                        |

A theme that leaves out the bubbles' and wallpaper's roles still looks right:
people's bubbles take `surface` (on a dark base `surface-highest`, then
`surface`), an agent's take people's, and the wallpaper takes
`groupped-background`. Surfaces, fields, dividers and rows left out are tinted from the `surface` and `groupped-background` the theme sets (`themeTints.ts`). A theme that sets `user-message-background` without
`user-message-text` gets black or white words, whichever reads better on it. The
wallpaper's doodles are its ground mixed with `text`, and names keep their hues,
moved towards `text` only as far as they need to read (`ThemeScope.tsx`).

Surfaces should keep a visible step between them. On a dark base, raised areas
(`surface`, `input-background`) should be a little lighter than
`groupped-background`. Keep `button-primary-background` readable against the
surfaces around it.
