# iOS reference captures

Captured from the `HappyChatHarness` (happy `packages/happy-ios`, branch
`ios-reference-captures`, commit `b7867eb573297d47678d8b30a0c5a48a357187dc`) on an iPhone 17 Pro simulator,
iOS 27.2 (no iOS 26.x runtime is installed on the Macs), 402×874 pt at 3x.
See `references.json` for every file's launch arguments and the fixture.

## Fonts

`-fontMetrics` (Documents/font-metrics.txt), size 17, string `0123456789`:

```
Figtree-Medium size=17.0 xHeight=8.5 capHeight=11.9 ascender=16.15 descender=-4.25 lineHeight=20.4 digits=(0.714, -0.221, 94.873, 12.342)
Figtree-Bold size=17.0 xHeight=8.5 capHeight=11.9 ascender=16.15 descender=-4.25 lineHeight=20.4 digits=(0.595, -0.221, 96.468, 12.342)
.AppleSystemUIFontMonospaced-Medium size=17.0 xHeight=9.031 capHeight=11.978 ascender=16.187 descender=-4.101 lineHeight=20.287 digits=(1.079, -0.274, 102.963, 12.518)
.AppleSystemUIFontMonospaced-Medium size=12.064 xHeight=6.409 capHeight=8.5 ascender=11.486 descender=-2.910 lineHeight=14.396 digits=(0.766, -0.194, 73.066, 8.883)
```

(`digits` is the ink bounds x, y, width, height of `0123456789`; the last line
is `SidebarLineChanges.font`, the home rows' +/- line counts, which these
shots don't show.)

Faces in these screens (`Sources/HappyUI/Agents/Fonts.swift`):

- Interface text, nav titles ("Appearance", "Landing page copy"), the
  server picker, rows, section headers, messages, the composer: **Figtree**
  (`Figtree-Regular` / `-Medium` / `-SemiBold` / `-Bold`), bundled from
  desktop's woff2.
- Code blocks, the "Hide traces · 1 tool" control and the file name in
  "Edit theme.ts +2 −1": **JetBrains Mono** (`JetBrainsMono-Regular` /
  `-Bold`).
- System font (SF Pro, `.SFUI`): only the status bar (9:41, signal, battery),
  drawn by iOS. Nothing in the app's own UI in these shots falls back to SF.

## Determinism

- Every file was captured in two separate passes and compared pixel for
  pixel; 8 of 9 are byte-identical.
- `home-light`: repeat launches alternate between two renderings differing by
  1/255 on 136 pixels inside the header's glass buttons (y 184–349 px). Each came
  up in 2 of 4 runs; the committed one is the first pass's.
- Made deterministic for this: the braille "working" loader on home rows now
  holds still under `-shimmerPhase` (it animated before), and the chat's
  times are fixed at 9:40 AM. The Dynamic Island's black pill sometimes shows
  in a screenshot right after launch; captures retry until two shots 3 s
  apart are identical, and none of the committed files show it.

## Observations for the preview

- With Gruvbox Dark the person's bubble stays the app's blue, the markdown
  link is underlined in text colour (not `text-link`) and Appearance's
  toggles keep iOS green: that is the app as built, not a capture artefact.
- The diff tool call shows as one line ("Edit theme.ts +2 −1"); tapping it
  pushes a separate tool screen, so no inline open-diff state exists.
