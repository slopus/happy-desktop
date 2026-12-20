# happy-desktop-i18n

Every word Happy Desktop shows, in thirteen languages: the ten of the Happy
phone apps (`en`, `ru`, `pl`, `es`, `it`, `pt`, `ca`, `zh-Hans`, `zh-Hant`,
`ja`) and `de`, `fr`, `ko`.
English is the source; every other language is checked against it by `tsc`.

## Reading words

```tsx
import { t } from "happy-desktop-i18n";

function DeleteButton(props: { name: string; files: number }) {
    const words = t().shell.fileMenu;
    return (
        <Button aria-label={words.deleteNamed({ name: props.name })}>
            {words.deleteFiles({ count: props.files })}
        </Button>
    );
}
```

`t()` returns the active language's catalog: a message without parameters is
a string, a message with parameters is a function taking them, and its types
come from English, so a missing parameter does not compile.

Call `t()` where the words are shown — in a component, a function, an event
handler — never at module scope: a module constant keeps the language it was
first evaluated in. Turn `const OPTIONS = [{ label: "Never" }]` into
`function options() { return [{ label: t().ns.never }]; }`. ESLint's
`happy-i18n/no-module-scope-messages` enforces it.

The active language is module state, not React context, so a language change
remounts the window's tree once (the renderer keys its root by
`localeCurrent()`). Components need no hook and no subscription.

## Writing messages

Catalogs live in `src/catalog/<language>/<namespace>.ts`, one namespace per
area of the app. English:

```ts
import { plural, select, source } from "../../message.js";

export default source({
    fileMenu: {
        deleteNamed: "Delete {name}?",
        deleteFiles: plural({ one: "Delete {count} file", other: "Delete {count} files" }),
        renameKind: select("kind", { file: "Rename file", folder: "Rename folder" }),
    },
});
```

Every other language:

```ts
import { plural, select, translation } from "../../message.js";
import type en from "../en/shell.js";

export default translation<"ru", typeof en>()({
    fileMenu: {
        deleteNamed: "Удалить «{name}»?",
        deleteFiles: plural({
            one: "Удалить {count} файл",
            few: "Удалить {count} файла",
            many: "Удалить {count} файлов",
            other: "Удалить {count} файла",
        }),
        renameKind: select("kind", { file: "Переименовать файл", folder: "Переименовать папку" }),
    },
});
```

`tsc` fails when a translation:

- lacks a key English has, or has one English lacks;
- gives a plural other than exactly its language's CLDR categories —
  `ru`/`pl`: `one few many other`; `es`/`it`/`pt`/`ca`/`fr`: `one many other`
  (French `one` covers 0 and 1); `zh-Hans`/`zh-Hant`/`ja`/`ko`: `other`;
  `en`/`de`: `one other`;
- gives a select other cases than English's, or names another parameter;
- uses other `{placeholders}` than English. In a plural, every form of a
  translation has exactly the placeholders of English's `other` form
  (English's `one` may say "One file" without `{count}`; no other language may).

Numbers interpolated into a message are formatted in the active language;
pass a string for a number that must stay as it is (a year, a port, an ID).
Messages contain no literal braces.

### Style

- Sentence case, as `DESIGN.md` asks; the product's tone, not a literal gloss.
- Happy, Happy Agent, Happy CLI, Happy Cloud, Claude, Codex and other product
  names stay as they are.
- We store no gender for anyone. Phrase every language so neither a third
  person nor the reader needs one: in Russian, Polish, Spanish, Italian,
  Portuguese and Catalan, prefer nouns and impersonal or passive forms over a
  past-tense verb or adjective agreeing with a person ("Приглашение отправлено",
  not "Он пригласил"; "Nuevo miembro: {name}" over "{name} se ha unido").
- Words an agent or model reads (prompts, tool text) stay English and stay out
  of the catalog.

## Dates and numbers

Use the helpers — `formatNumber`, `formatCompactNumber`, `formatPercent`,
`formatCurrency`, `formatBytes`, `formatDate`, `formatTime`,
`formatRelativeTime`, `formatList`, `compareText` — or pass `formatLocale()`
to `Intl` yourself. Never name a locale (`"en-US"`) and never let `Intl` or
`toLocaleString()` fall back to the operating system's: ESLint's
`happy-i18n/no-fixed-locale` refuses both. A fixed machine format (an ISO date
in a file name, a log line) does not use `Intl` at all.

`formatLocale()` is the chosen language, in the person's own regional variant
when their system prefers one (English on an `en-GB` system formats dates as
`en-GB`).

## The language

`LocaleStore` in `happy-desktop-state` holds the choice (`system` or one of
the thirteen); `system` follows `navigator.languages`, matched to the nearest
of them, else English. The renderer keeps the choice in window storage, loads its
catalog before the first frame, and Settings → General → Appearance offers it.
Non-English catalogs are loaded on demand, one chunk per language.
