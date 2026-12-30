# Onboarding step cards

The onboarding chat asks for setup steps (pair a computer, connect an AI
account, connect code, invite the team, get the phone app, and the rest of the
server's gates). Each one is a card under the agent message that asked for it.
This is the design contract for those cards and for the chat they stand in.

Code: `OnboardingStepCard` and its parts in
`packages/happy-desktop-ui/src/OnboardingStepCard.tsx` (C-410), composed per
step in `CloudOnboardingChatStep.tsx` (C-409), placed by `CloudOnboardingChat.tsx`
(C-405). Blueprint: `onboarding-step-card` (the anatomy),
`cloud-onboarding-chat-steps` (the cards in a chat) and
`cloud-onboarding-chat-themes` (the theme picker).

The full-screen steps around the chat follow `docs/onboarding-steps.md`.

## The one rule

**A card is one height in every state of its step.** Not by holding a measured
height from script: every band of the card has one height whatever it holds.
A step that starts, works, fails, finishes or is left for later changes what
its card says and never how tall it is, so nothing above or below it moves.

Anything that would make a card grow opens over the chat instead: the command
for another machine, the other AI providers, a step's own form.

The AI card lists sign-ins found on this computer under the row that looked
for them. The card grows by 56px for each. The rows band glides to its new height (280ms, the chat's own curve) and
uncovers them; the chat's box follows it, and the chat scrolls on just far
enough to keep the card's foot in sight. Once found, they stay to the end of
the card's life, so the card grows once.

"Connect this Mac" has no rows: its words say why, in full, in a band of 54px
that holds three lines (`whyFull`). It is 186px in every state.

**The status line always says something.** It stands over the buttons, so an
empty one would be a gap, and one that opened only when it had something to
say would push them down under the person's pointer. A step with nothing under
way says its standing note, a payment step's card (a card, credit) and a card
still waiting for its server included.

## Anatomy

One frame, four bands, always in this order: whatever a card says comes before
its buttons, which are the last thing in it. Two columns run through all of
them: the **marks** (40px) and the **words** (12px after it).

| Band               | Height     | Holds                                                                                                                                                                                                                                                                                                                                                             |
| ------------------ | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Header             | 40         | A 40×40 tile (radius 12) with one 20px glyph; the title, 17/22, weight 600; one line of why, 13/18, muted; up to three lines with `whyFull` (76 in all). The same words in every state.                                                                                                                                                                           |
| Rows               | n × 56 + 1 | `StepCardRows`, reserved by count (`reserve`). Each `StepCardRow`: a mark in the marks column (glyph up to 24px), a label 14/20 weight 600, a detail 13/18, and an end box 96×28 that is always there. A rule over each row and one under the last.                                                                                                               |
| Status             | 18         | `StepCardStatus`, one line, 13/18, over the actions. It always says something.                                                                                                                                                                                                                                                                                    |
| Actions or summary | 36         | Open: `StepCardActions`, every way on or out at the card's right edge: Skip, words alone with no outline, the secondary, outlined, and the primary, the only filled one, always last (168px). No longer open: `StepCardSummary` in the same box. On the AI and code cards the status line stands in this box, left of the buttons (`note`), with no band over it. |

- Frame: 1px edge (`--onboarding-panel-edge`) plus 15px padding, so content is
  16px from every side; radius 20, and 6 on the corners that join its run in
  the chat. Fill `--onboarding-panel`: an agent bubble's own surface, edge,
  shadow and corners, read from the chat's `--chat-*` properties.
- 12px between bands. The words column starts 68px from the frame's edge
  (16 + 40 + 12).
- A step that is not rows (the phone's and notifications' two lines) uses
  `StepCardBody` with its own fixed height in the rows' place, and no rules.
- Heights: no rows with `whyFull` 186px, one row 219px, the phone and
  notifications cards 198px, a payment step's 150px. Every card, payment and
  credit included, is as wide as the agent's side of the column, 560px at
  most: 556px in the chat (the 640px column, less its 24px insets and the
  face's 36px).
- What a card says cross-fades in 200ms; its rows' room glides in 280ms.
- Colour: onboarding roles only (`--onboarding-foreground`, `-muted`,
  `-panel`, `-panel-edge`, `-panel-shadow`, `-positive`, `-problem`, `-tag`,
  `-action-label`). No new colours. Rules are the foreground at 10%.
- Icons are font glyphs (`Ionicon`, `Icon`) and the providers' own marks.

### The row's end

One 96×28 box at the right of every row, whatever it holds: a small button
(`Import`, `Connect`, `Try again`), a state (`Looking` with a spinner, `✓
Connected`, `Stopped`), a note, or nothing. Because the box is always there,
the row's text never reflows when the end changes.

### Where the summary stands

The summary's mark (check, skip, arrow, spinner) is in the marks column and
its words are in the words column, on the centre line of the 36px box, which
is the buttons' centre line. A step with nothing to press says what it waits
for the same way: "Moving on…" is the summary itself with a spinner for its
mark, and "Waiting for your phone…" (`waiting`) is a spinner in the marks
column with its words in the words'. So open → moving on → done changes the
words in place and nothing drops.

## States

| State                      | Rows                                                                                                                          | Actions box                                                           | Status line                                           |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ----------------------------------------------------- |
| waiting for its server     | The step's opening lines, quiet                                                                                               | Nothing yet                                                           | The step's standing note                              |
| `idle`                     | Live, each with its action                                                                                                    | The step's buttons and Skip                                           | Optional or required, or what the step still needs    |
| `loading`                  | "Looking" in each row's end                                                                                                   | Buttons (those that work already)                                     | Spinner, what is being looked for                     |
| `working`                  | The row at work shows it in its end; its button spins in place                                                                | Primary busy; others disabled                                         | Spinner, how far it is                                |
| `failed`                   | The row says what stopped, in the problem colour                                                                              | "Try again" in the primary's box                                      | Why, in the problem colour                            |
| done, waiting for the chat | As they are: "✓ Connected" and the account                                                                                    | Spinner, "Moving on…"                                                 | "The chat continues by itself."                       |
| `done`                     | **As they were at completion**: the connected row keeps "✓ Connected" and its account, the others go quiet with what they had | ✓ and the server's words, such as "Imported Claude Max (Claude Code)" | "You can change this any time in Settings."           |
| `skipped`                  | As they were, quiet                                                                                                           | Skip mark, "Skipped", muted                                           | "Left for later. You can do it any time in Settings." |
| `superseded`               | As they were, quiet, the card at 72%                                                                                          | Arrow, "Continued below"                                              | "This step is offered again further down."            |

A card waits for its server only for the moment the chat connects it in this
window, behind the chat: it stands open, `loading`, with its opening lines and
nothing to press, and turns live in place. The chat shows only on a shell that
supports it (`onboardingChat` on the happyCloud bridge: `serverConnect` keeps
the account session while the server's onboarding chat is open, so the chat
goes on after its server connects). On any other shell the chat is off, and the
usual onboarding screens show instead.

Done is a state of the same frame, not a collapse: the header, the rows and
the status line stay where they were; only the action box changes from
buttons to the summary.

### One node for a card's whole life

A card is one DOM node (`section.happy-step-card`) from the frame its message
asks for it to the end of the chat. Waiting for its server, live, working,
moving on, done, skipped and superseded are states of that node
(`data-state`), changed in place, so its focus, its measurements and the
dialogs it opened survive every one of them.

- In the app the card is always the same element, `AppCloudOnboardingChatCard`,
  in every state of its step and of its server. It reads the server's stores
  only while its step is the one the setup is on
  (`useAppCloudOnboardingStep`), and always draws the one
  `CloudOnboardingChatStep`.
- `CloudOnboardingChatStep` takes `live` in every state: the chat hands the
  app's card `result` and `superseded` too, instead of swapping it for a
  finished card of its own.
- `gym:electron:onboarding-chat` numbers every card's node as it first sees
  it and fails a recording in which a card's number changes.

### Moving on

When a step has what it needs the server counts its gate done. For the computer
and the phone app the server then writes the result into the chat by itself;
for the other steps the app sends it (`installed`), hidden, as soon as it sees
the gate done. The agent's next message follows. So a card does not ask for
Continue: once its gate is done (`complete`) it says "Moving on…" and then
becomes the done card. The step's own primary (Use this Mac,
Show command, Invite people, Add credit) keeps the 168px box.

**The AI card and the code card end with Continue** (`happyAgentOnboardingGateStands`,
`proceed` on the card): a person may have more than one account, and code on
more than one host. Continue appears at the foot once one is connected, and
every row keeps its button, so more can be imported and connected first.

**Nothing in a card waits for another row.** No button is disabled while
something else is under way. An import pressed during another is queued by the
app (`queued`), as the server runs one at a time per computer. ChatGPT's
browser sign-in has an add of its own (`signInApart`, the view's `signIn`), so
it waits in its row while another provider is added in the dialog. Continue
and Happy credits let go of a sign-in still waiting.

**The AI card has no Skip, and is never a dead end.** Its last row, Happy
credits, is the way on for someone with no plan or key: it answers the card as
skipped, and the chat asks for a card next. It loses its button once an account
is connected.

**Accounts stand under what holds them.** ChatGPT, Claude and Something else
each keep Connect, and every account they hold is a nested row under them, so
each press adds one more. A ChatGPT sign-in under way takes the next such row
at once, with Cancel at its end, and the account then stands in that place.
One that came from this computer stays under Find and is not listed twice.
These rows open and close in one glide, as the findings do.

The account works a step's result out as a chat read starts and as an answer
is sent, not while a read waits. So when the window hears from the chat's
server that a gate turned done or skipped (the same signal the card shows its
done state from), the chat lets its waiting read go and starts a new one from
the same place (`gateChange` on the chat's store, told by
`desktopCloudChatGatesFollow`): once per change, with no timer of its own.

The window hears of a gate from the server's events, on a reconnect and when
it comes back to the front. The setup screens also read the step again every
4s for the computer, phone, card and credit steps; a step shown as a card in
the chat does not (`onboardingChatShow`), because a server that sends its
steps to the chat announces every change of a gate.

The setup behind the chat moves on by itself too: while a step's card is
drawn from the connected server, `AppCloudOnboardingChatCard` leaves any step
the server counts done or skipped, but never the one its AI or code card stands on, so the setup is on the step the agent asks
for next by the time that card is drawn.

### Connecting this computer first

On a Mac or Linux, where the app connects the computer itself, the computer
step comes before the AI step and says what connecting is for: "Connect this
Mac" ("Connect this computer" on Linux). On Windows, where agents cannot work
yet, and in a shell without the runner, it is "Pair your computer", as before.

A server counted the step done as soon as the app read the chat, so nobody was
asked. One that knows better says `linked` on the gate. The app then tells it,
once per connection, that it connects its computer (`PUT
/v0/onboarding/desktop`, `linksComputer` on the onboarding store), and the step
waits for a computer that connected. Until that call is answered a step done
only by reading the chat stands open here (`linkAwaited`), or the card would
answer itself. The server refuses it to someone with no profile, which reading
the chat makes: the app then calls again. Where the call is refused otherwise,
or fails three times, the step ends as it did before. A server that sends no
`linked` is told nothing: its computer step ends by itself, and the AI card
offers Connect.

The chat's reads wait for that call, on the server's own API and on the
account's alike (`onboardingChatRead`, `desktopCloudChatHold`), for 10 seconds
after the first of them at most. They wait for nothing where the app connects
no computer, and no longer once the server cannot be told: its sign-in failed,
it is waitlisted, or it sends no `linked`.

### Looking at this computer for AI

The AI card's first row, "Find AI sign-ins on this computer", is the one place
for the look, in every state; what it found is listed under it, and ChatGPT's
and Claude's own sign-in come after.

**The first look starts by itself** (`searchOnce`), before the card's message is
shown ("The message waits for its card's look"), or else when all of these hold: the
card is live, drawn and in a window that shows (`cloudOnboardingChatCardShown`),
this computer is connected, the step is not done, and no sign-in is under way.
Where the computer is not connected the row offers Connect, and the look starts
once it is, if the card is still there. It starts once for a computer: not on a
new render or card, not after a denial or a failure, and not where the server
already has a look to show. After that a look starts only when the person
presses the row's button. Connecting a computer never starts one by itself, and
none starts once the card is gone.

A look is what may bring up the computer access sheet, moments after the card
appears. The app never answers that sheet or passes it by.

| The look                      | The row's end               | The row's detail                                            |
| ----------------------------- | --------------------------- | ----------------------------------------------------------- |
| This computer isn't connected | Connect, or Try again       | What connecting is for, or why it failed. It only connects. |
| Connecting                    | Connecting                  | Waiting for this computer to connect                        |
| Ready                         | Find                        | Happy asks for access before it looks                       |
| Running                       | Looking                     | Allow access if Happy asks                                  |
| Found something               | Import all, for two or more | Choose what to import below                                 |
| Found nothing, or failed      | Try again                   | Which of the two                                            |
| Not possible here             | Nothing, the row quiet      | Why                                                         |

The server may count the computer step done as soon as the app signs in,
before anything is connected, so the row offers Connect whenever nothing is
connecting this computer. Each provider's own sign-in stays open throughout.
Where access to this computer was denied, every look fails until it is reset in
the Happy menu under Computer access, so the row says that instead.
Once an account is connected and nothing was found, the row is quiet, with no
button.

What the look found never changes the providers' rows: ChatGPT's and Claude's keep
their own Connect. Each finding, for whichever provider, is a row of its own
under Find, set in the words' column (`nested`): the provider's mark, the
account or key, where it was kept (and that importing it signs that app out,
where it does), and its own Import, then Connected. One that is refused says
why and offers Try again, also after a restart; one no longer on this computer
leaves the list. The findings are in the card alone, not in
"Something else". Importing one connects the step and moves the chat on; the rest can
still be imported.

**What was found stays listed through an import and through a new look.** The
server clears its own list as either is asked for, and waits before it runs;
the card does not follow that. An import, waiting, running or failed, is said
in its own row and never in Find's, and a provider's row says nothing of an
imported account while the gates are read again for it. Only a new look that
finished with other findings changes the rows, in one glide.

### The message waits for its card's look

The agent's message that brings the AI card is held back, the
agent shown typing, while that card's own look runs (`useAppCloudChatHold`,
`cardWaits` and `cardLook` on the computer's store), so the card comes with
what was found already in it. It waits for 3 seconds at most, and only where
the look can run: this computer is connected and has not answered it yet.
After that the card shows whatever the look is doing.

### A saved account that doesn't work

A row says Connected only for an account whose provider the server's gate
counts (`signedIn`, by the same IDs as a credential's `vendor`). One that is
saved but not counted leaves the row with Connect and says it isn't working,
and Find stays. Every read of the connections reads the gates with it
(`connectionsRecheck`), without waiting for the server's event; until the gates
answer (`rechecking` on the onboarding store) such a row says it is being
checked, so a fresh sign-in never shows as broken. A server that sends no
`signedIn` leaves every saved account Connected. The gate counts
providers, not accounts: with two accounts of one provider, one working is
enough for both to show.

### Signing in to ChatGPT

Connect in ChatGPT's row starts its sign-in and opens its page in the browser
by itself, once, as soon as the server gives the address (`browserOpen` on the
provider store's `signInStart`). "Try again" does the same; "Open again" opens
the same page another time. The setup screens and Settings show a dialog with
its own button for the page, so nothing opens by itself there.

### What a finished card remembers

A card that finishes on this device keeps the rows it last drew
(`CloudOnboardingChatStepMemory`, held for as long as the chat is on screen).
A device that never drew the step open knows only the transcript: the card's
opening rows, quiet, and the server's words in the summary. Marking the
connected row there needs the server to say which row it was; a label is not
parsed for it.

## The cards

| Step                    | Rows                                                                                                                                                                                                                                    | Primary                                 | Secondary                | Over the chat                          |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- | ------------------------ | -------------------------------------- |
| Connect this Mac        | none: what connecting is for, in full. On a Mac or Linux whose app connects it itself                                                                                                                                                   | Use this Mac / Try again                | Connect Server, bordered | The command for another machine        |
| Pair your computer      | 1: this computer, or the machine joined by command                                                                                                                                                                                      | Use this Mac / Try again / Show command | Connect Server, bordered | The command for another machine        |
| Connect your AI         | 5, and one for each sign-in found: Find AI sign-ins on this computer, and what it found under it; then ChatGPT, Claude (their own sign-in), Something else, Happy credits, the agent's focus (the AI they said) first, none highlighted | none: each row acts                     |                          | Other providers; a provider's own form |
| Connect your code       | 2: GitHub and GitLab, the agent's focus first, none highlighted                                                                                                                                                                         | none: each row acts                     |                          | none                                   |
| Get Happy on your phone | none: two lines of why in a 36px body                                                                                                                                                                                                   | none: "Waiting for your phone…"         |                          |                                        |
| Notifications           | none: two lines of why in a 36px body                                                                                                                                                                                                   | Turn on mobile notifications (240px)    |                          |                                        |
| Profile, team, unknown  | 1: what the step is and where it stands                                                                                                                                                                                                 | Opens the step's form                   |                          | The step's form                        |

A card and credit have no rows: the title, one line of why, the status line,
then Not now and, at the right, Add a card or Add credit. Not now is these
cards' Skip, words alone like it, in the agent's words where it gives some. The card is as wide as every other.

Every open card but the computer's and the AI's has Skip, on every step
whatever it requires, except that the code card's asks first in a dialog, and
gives its place to Continue once something is connected. It is there from the
card's first frame: it comes from the chat alone, never from the step's gate,
so nothing appears and then goes. Skip answers the card in the chat
(`stepSkip`, `option_id: "skip"`); the server writes the step's skipped
result, and records the skip where the step is optional. A required step
stays open, and the agent may offer it again: a newer card for the same step
is live, and the earlier one says "Continued below". On the setup screens,
Skip (`gateSkip`) records an optional, open step's skip, and otherwise only
passes the step; one that still holds the reader back comes back once none
other is left.

Notifications are the same card on every device: its words, Turn on mobile
notifications and Skip. Turning them on records the reader's consent on the
server (`PUT /v0/notifications/consent`, `notificationsConsentGrant`), shared
by every device they use it on; the phone asks for its permission the next
time Happy comes to the front there, and nothing is asked of this computer.
The gate is done once consent is granted. Desktop's setup never stands on
notifications unless they hold the reader back; then the setup shows the
same words with the same action.

## The chat's numbers

One set of properties, `--chat-*` on `.happy-cloud-chat`
(`styles/cloud-onboarding-chat.css`), read by the bubbles, the cards, the
options, the theme picker, the attachments and the field. iOS and Android use
the same numbers.

|                              |                                                                                                                                                        |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Column                       | 640 at most, centred, 24 inset                                                                                                                         |
| Leading edge                 | one, for everything the agent says, shows or offers: the column's edge + the face's 28 + 8. No room is kept where the chat has no face                 |
| Bubble                       | radius 20, 6 where it joins its run on the sender's side; 10 over and under, 16 at each side; type 15/22, so one line is 42; 82% of the column at most |
| Gaps                         | 4 in a run, 16 between turns, 12 to what is offered                                                                                                    |
| Face                         | 28, beside the first row of the agent's turn, centred on its first line                                                                                |
| Typing dots                  | the agent's bubble, 64×42; three 8px dots, 6 apart. The message grows out of that box                                                                  |
| Options                      | pills 44 tall, 8 apart, wrapping, as wide as their label; a longer label wraps inside                                                                  |
| Picture options, themes      | tiles 8 apart, radius 20                                                                                                                               |
| Attachments                  | as wide as a card, in the run's corners; a link's or file's row is 64 tall                                                                             |
| Complete, Continue, Use Dark | one accent button, 240×44                                                                                                                              |
| Field                        | 48 at one line, radius 24, across the column; Send is a 36 circle 6 inside its end                                                                     |

A step's card ends a turn: what the agent says after it is a new one, 16 under
it, with its own face.

## The lane and the field

**The lane** stands inline in the transcript, under the agent's last message,
and lines up with its bubbles (the face's room, then the bubbles' edge): what
the agent offers or does now, options to tap, Complete, the theme picker. It is
not there while a step's card waits in the transcript, or when only words are
asked for. What it holds fades in where it stands; its height glides like any
entry's. The typing dots are a row of the transcript, where the message they
become will stand.

**What the agent offers comes after its words.** Options, the theme picker,
Complete, a step's card and the text field fade in, in 200ms, only once the
agent's arriving words are typed out (`typingAfter` in
`CloudOnboardingChat.tsx`). Their room is there from the start, so nothing
moves when they come.

**The text field** stands inline too, 12px under the message that asks.

- **It is there only when the agent's question takes typed words**: asked for
  alone (input `text`), or beside options the person may tap instead
  (`options` with `text`). The server says so with `text_open`. The first basic
  questions are options only. Once an answer is sent the field goes, with the
  options, until the agent offers it again.
- Its placeholder is the agent's where it gives one; otherwise "Type your
  answer", or "Or type your own answer" under options.
- The field grows to five lines, then scrolls.

### Where the transcript rests

What shows of the transcript is the window under its 40px band of window
controls. `transcriptRest` in `CloudOnboardingChat.tsx` is the one place that
works out where it stops.

- **A new batch of the agent's messages** (its rows after the person's, or
  its words after a step's card, which come once the step is done) comes to
  rest with the top of its first row **30% down** what shows: 265px on a 792px
  window, 229px on a 670px one. The first message of a chat stands there from
  the start.
- **Where its foot would be out of sight**, what it offers included, the
  transcript goes on just far enough to show the foot and 16px under it, and
  never so far that the batch's top is less than 12px from the top of what
  shows.
- It scrolls there in 420ms on the chat's one curve,
  `cubic-bezier(0.2, 0, 0, 1)` (`scrollOn`), only ever forward, starting with
  the glide of the room it goes to.
- **Room is added beneath** where the transcript is too short to scroll
  that far, and **room once added is never taken away**
  (`--happy-cloud-chat-floor`, raised to every extent the chat has shown),
  so nothing that goes or shrinks ever pulls the transcript back.
- The person's answer and the dots after it land in room already there, so
  nothing above them moves.
- A chat returned to (one that already holds an answer or a finished step)
  opens at that same resting place on its first frame, whether the transcript
  was there or is read later, and the rows above it only open upwards
  (`scrollHold`).
- A server left while its chat scrolls comes back with it where it was going.
- The person's own scroll (wheel, touch, scrolling keys) stops the chat's
  scroll at once, and is left alone until the next batch. A click or typing is
  not a scroll.
- The scrollbar's room is kept on both sides from the start
  (`scrollbar-gutter: stable both-edges`), so the column stands on the same
  centre before and after the bar comes.

### Motion

| What                                                                                    | How long            | Curve                        |
| --------------------------------------------------------------------------------------- | ------------------- | ---------------------------- |
| Room opening or closing, a card's rows, the dots growing into a message                 | 280ms               | `cubic-bezier(0.2, 0, 0, 1)` |
| A bubble or card arriving: opacity from 0, scale from 0.92 at its sender's lower corner | 280ms               | the same                     |
| The scroll to a batch                                                                   | 420ms               | the same                     |
| Options, the field, Complete, the face appearing                                        | 200ms fade          | ease-out                     |
| A card's words, the theme's ring, press states                                          | 200ms cross-fade    | ease-out                     |
| Anything leaving                                                                        | 140ms fade in place | ease-out                     |

Nothing overshoots; only the dots hop. With reduced motion everything fades,
nothing scales, and the transcript is at its resting place at once.

### Nothing jumps

Every message, card and hint, the lane and the field, is a box whose height
only ever glides (`Glide` in `CloudOnboardingChat.tsx`, 280ms on
`cubic-bezier(0.2, 0, 0, 1)`). A message that comes opens its room, one that
goes closes it, and whatever stands above or below moves in that one glide or
not at all. A step's card is one height in every state by its own design, so
its box has nothing to do once it has opened. `CloudOnboardingChat.chaos.test.tsx`
enforces it on every frame of a seeded random chat.

A reconnecting or error line is keyed by the message it stands under: one
that comes back under a later message opens there while the old one closes
in place.

A message on its way and the item it becomes are one row: the store gives
each answer a row key and hands it to the item the server makes of it
(`rowKeys` in the chat's snapshot), so the bubble settles in place instead of
one closing while another opens.

The caret is in the text field from the moment it comes, and a character
typed with nothing focused lands in it, so nobody has to click the field
first, whatever else is offered.

## The theme picker

The agent may end a turn with the theme picker (`{"kind": "theme"}` on the
wire; the server lists the looks as `themes: [{id, label}]`). It stands in the
lane, where options do. Code: `CloudOnboardingChatThemes.tsx` (C-411);
Blueprint: `cloud-onboarding-chat-themes`.

- A radio group of tiles, one per look, each a miniature of Happy painted from
  that look's own theme roles (sidebar, the person's bubble, the agent's
  words, the composer). System is the light and the dark miniature, half
  each. Under them, one button that keeps the chosen look: "Use Dark".
- One size whatever is chosen: tiles 136×104, 8px apart; the row 104; 12px;
  the button 240×44; 160px in all. Choosing moves only the ring, the dot and
  the button's words inside its fixed width.
- **Moving the choice rethemes the whole window, and the text stays
  readable on every frame.** The new look spreads over the old one from the
  tile that was chosen: a circle with a soft 96px edge that grows until it
  covers the window, in 420ms (`themeCrossfade(apply, from)`, a same-document
  view transition; the old picture stays whole under the new one, which is
  masked by the circle). Each part of the window is in one look or the other,
  and only the edge passing over it is a blend. Nothing is laid out again and
  nothing moves.
- It spreads rather than fades because dark text on a light ground and light
  text on a dark one meet halfway as grey on the same grey, however they are
  layered: a plain cross-fade to Dark showed nearly all of the text at under
  30% of its contrast for about 50ms.
- A change asked for while one is being drawn waits for it and is then made;
  none is cut short. With reduced motion the change is made at once.
- No element leaves the document for it: the chat, its cards and the picker
  are the same nodes before, during and after, so focus and selection stay.
  While the look spreads the browser hit-tests none of them (it is showing
  pictures of the window), so a press in those 420ms is not taken; it is
  also kept from moving focus to the page or clearing the selection.
- Moving the choice is a preview (`AppearanceStore.appearancePreview`):
  nothing is saved yet. The button saves it as the person's theme
  (`appearanceSelect`, which writes the synced `ui.theme`, and
  `connectionThemeUpdate` for the chat's server, which is not the active one
  while its chat is on screen), and answers the agent with the look's id as
  an option. The bubble on its way reads as the item the server writes:
  "Picked the Dark theme".
- Arrow keys move the choice; Tab reaches the button. There is no text field
  with it.
- The looks are System, Light and Dark, the ones the theme setting keeps on
  every device. Any other id the server lists is left out, and where it
  lists none these three are offered.

## Links

An agent message may carry Markdown links, such as a ready post on X. They
open in the browser (`onLinkOpen`), never in the app's window, and read as
links: the handle colour, weight 600, underlined. What the person pastes
back, such as the post's address, is a plain message in their own bubble and
wraps anywhere.

## After Complete

Tapping Complete makes it spin in its place, as on iOS; nothing else is said.
**The same chat stands exactly like that**, its transcript where it
was, while the server takes its real name, connects, finishes its setup
and starts the Chief of Staff's conversation. Once that conversation is ready
under it, the window cross-fades once from the chat straight into it
(`windowCrossfade`: the new window fades in over the old one, which stays
whole under it), in the look the person picked. No "Opening…" line, no Chief
of Staff intro, no home screen, no empty chat and no second copy of the
transcript stands in between. `CloudOnboardingChat.chaos.test.tsx` ends every
run by tapping Complete and fails if Complete is replaced, stops spinning, or
anything is said in its lane after.

- The chat that ran on the account API is the connect screen's own, kept on
  screen over the server it opened (`landing` in `desktopCloudConnectStore`).
  The server is entered and selected under it, and says when it has something
  to show (`servers.landed`): its workspace, setup finished and the Chief of
  Staff's conversation open. Completing the chat finishes the setup on the
  server a moment later, so the gates are read again and what the window knew
  before counts for nothing; a step still open 3s after is one the server
  left for the person, and is shown.
- The chat that ran on the server's own API (a computer signed in to the
  server alone, as one signed in from a phone is) stands in the server's own
  setup cover (`HappyAgentOnboardingBoundary`) the same way, held by the
  onboarding store's `chatLanding` until nothing else covers the server.
- **At most 10s.** A server that is not ready by then is shown as it is. The
  Chief of Staff's intro page shows only where starting it failed, with why.
- The chat leaving and the workspace coming are one cross-fade: changes of
  the window asked for at the same moment are drawn as one.
- A step the server still asks for after the chat is shown by the server's
  own setup, on its usual pages. The window remembers that the chat was
  completed here, so the Chief of Staff's first prompt goes by itself
  instead of waiting on its intro page.
- The agent's face stands beside its messages in the chat as it does
  afterwards and on the phone: the server's `avatar`.

## Older servers

Desktop may be newer than the server it talks to:

- No `text_open` in a read: text is open exactly while the server asks for
  text.
- A server that says `text_open` at other times (beside a step's card, while
  the agent writes): the field is there whenever it says so, in the same
  room.
- An input kind this app does not know is read as a text question, with its
  placeholder if it has one.
- A theme list with looks this app does not have: those are left out.

## Measured

The Desktop app, hidden, through `gymElectronLaunch`, 1280×836, against a
local happy-cluster with scripted agent turns: the whole chat from sign-in to
the Chief of Staff's conversation, read on every painted frame (about 6,000).

|                                                                    |                                                                               |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| The field's left edge                                              | 344 on every frame                                                            |
| The chat after Complete                                            | the same chat, its rows and Complete spinning unchanged, until one cross-fade |
| A card's DOM nodes over its life                                   | 1 each, over 7 state changes                                                  |
| Text under 30% of its contrast on the worst frame of Light to Dark | 7.4%, the soft edge passing (98.9% with a plain cross-fade)                   |

Card sizes, light and dark, in every state, all 556 wide: one row 219 (this
computer 186), AI 413 and 56 more for each sign-in found or account connected,
code 245, phone and notifications 198, card and credit 150. The theme picker is
160 tall.

The dock stands inline under the last message and scrolls with the transcript,
so it has no fixed place in the window. `gym:electron:onboarding-chat` holds the
card nodes, the field's left edge, the glides and the scroll on every recording,
as `CloudOnboardingChat.chaos.test.tsx` holds the last two in the browser.
