# Full-screen onboarding steps

Desktop's mapping of the layout rules all three apps follow for a step drawn
on the onboarding sky with no app chrome (`docs/full-screen-steps.md` in the
`happy` repository). The chat has its own numbers, in
`docs/onboarding-step-cards.md`.

Code: `SetupPage` (C-252) and `WelcomeScreen` (C-250) in
`packages/happy-desktop-ui/src`. Every number below is a `--step-*` property at
the top of `styles/setup-page.css`, and nowhere else. A step picks a template;
it never overrides a line, a gap or a control's size.

## Templates

| Template | Code                                       | Steps                                                                                                                      |
| -------- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| Hero     | `WelcomeScreen`                            | The first screen, Happy Cloud's welcome and sign-in, adding a server                                                       |
| Form     | `SetupPage template="form"`                | Email, code, create your server, profile, the waitlist, the card offer                                                     |
| List     | `SetupPage template="list"`                | Your servers, connect your AI, tools, connect a machine, invite your team, payment, the phone's codes                      |
| Status   | `SetupPage template="status"`, the default | Use this Mac, setting up, connecting, invitations, waiting, errors, notifications, the sandbox, the Chief of Staff's intro |

The waitlist is the Letter variant of Form: a centred title over the founder's
words, set from the field's left edge, with his name under them.

The card offer is a Form with nothing to type: its action follows what the
credit buys, which has a list's measure so each thing keeps one line.

## Lines

Measured from the window's top, so nothing a step holds moves them. Each is a
share of the window's height between two limits.

| Line                         | Where                     | 670 | 792 |
| ---------------------------- | ------------------------- | --- | --- |
| Hero: the art's top          | 12%, 64 to 144            | 80  | 95  |
| Form: the title's top        | 36%, 264 to 360           | 264 | 285 |
| Status: the title's top      | 40%, 264 to 440           | 268 | 316 |
| List: the title's top        | 14%, 96 to 160            | 96  | 110 |
| Bottom: the last slot's foot | 24 from the window's foot |     |     |

Form and Status are measured to the title rather than the art, because the art
of a step that asks for a picture carries its button under it. The art stands on
the title and reaches up; with a caption or button under it, the 24 is from the
foot of those words. A Form's 264 is what a profile photo with its button
needs under the step bar.

In a Form the actions follow the last field. On every other template they stand
on the bottom line: the primary's foot is 72 over the window's foot, with a 44
slot under it whether or not the step has a quiet way out.

## Gaps

| Gap                                     | Value               |
| --------------------------------------- | ------------------- |
| Side padding                            | 40                  |
| Art to title                            | 24                  |
| Title to words                          | 12                  |
| Words' room                             | 48, two lines, kept |
| Words to field / to list                | 32 / 24             |
| Field to field                          | 12                  |
| Field to status line                    | 8                   |
| Status line                             | 20, kept            |
| Status line or last field to primary    | 24                  |
| List's last row, at its end, to primary | 16                  |
| Primary to another filled button        | 12                  |
| Primary to a text action's slot         | 4                   |

## Controls and measures

- **Words** 520 at most, **Form** 440, **List** 560. Title 32/40, words 16/24,
  status line 13/20.
- **Primary**: a pill 44 tall and `max(280, its words)` wide, centred. Busy, the
  spinner takes the words' place; the pill keeps its size.
- **Text actions** are 44 slots centred under it, side by side when there are
  two.
- **Field** 56 tall, radius 12, words 20px.
- **Framed rows and panels** have the chat cards' 20 corner.
- **Art** 96 for Form and Status, 160 for Hero.
- **Corners**: Help and Back 24 from both edges at the foot; the marks at the top
  12 from the top.

Where Desktop's value differs from the phones' (padding 40 for 24, a list 560
for 440, a pill 44 for 50, a field 56 for 58, Hero art 160 for 128) it is sized
for a window and a pointer, and is one value on every step.

## A window too short for a step

The lines stay. What stands between the words and the actions scrolls in its
own scrollport and fades through 16px at each end. A List's is gone by the top of
the button, or of the note over it. A Form's core keeps at least 96, a whole
field; under that the page scrolls. At 760×670 this is the case for the joined
waitlist (20px) and for signing in to a test account.

## Between two steps

One transition: the old words, art and body fade out in 140ms, the new ones fade
in over 200ms, both ease-out, in place. The sky, the step bar and the corners
stay mounted. Between two steps of one template the title, the art and the
primary stand where they were. It is a fade and nothing
else, so reduced motion keeps it.
