# Happy Cloud onboarding on Desktop

Desktop follows `happy/docs/onboarding-flow.md`. The [traces](onboarding-flow/vectors.json)
are a copy of `happy/docs/onboarding-flow/vectors.json` at
`f8e2e142322b89c9330217103d634e7f0bcccd07`, edited here for ✕ staying on the
server and no Back until happy's copy carries the same rules. To update them
from a sibling `happy` checkout, copy the file, record its revision here and
replay the suite.

```sh
cp ../happy/docs/onboarding-flow/vectors.json docs/onboarding-flow/
git -C ../happy rev-parse HEAD
pnpm --dir packages/happy-desktop-state test happyAgentOnboarding
```

`happyAgentOnboardingFlow.ts` owns the transitions. `happyAgentOnboardingStore.ts`
drives one instance per signed-in connection. It serializes gate reads and skips,
keeps the last answer offline and answers each Complete ticket within ten seconds.
Only a matching Finishing ticket can route to the Chief. `firstCompletion` is for
analytics. A refusal or timeout returns home and triggers a fresh read.

The server supplies `desktopHandoff` with the gates in bootstrap, reads and
skips. A `desktop` target walks only required
blockers and owes Complete even if it resumes with none left. A `paired` target
opens the workspace and leaves completion to the phone unless a new blocker
appears. After a failed write, Desktop backs off and reads again before retrying
in the background. `complete` ends the walk even if a step was pinned. It also
applies to a regular sign-in after setup finishes elsewhere. A fresh server
answer can bring back required work after a role change.

While the server's onboarding chat is open (`chat.status`), a QR target follows
the chat instead: the walk goes to whichever step the chat's card offers,
optional ones included, and never sends Complete, which the chat does. The
rules above apply once the chat is completed.

When present, the opaque `sessionBinding` travels in the request body of Skip
and Complete. Token refresh preserves it. A replacement sign-in changes it
even on the same server. Desktop rechecks it when the host reports a sign-in
change. A different binding or `409 onboarding_session_changed` closes the old
connection, clears that server's saved state and opens a new connection. A
bound cache waits for the server before showing any steps. An older unbound
cache can draw a step but cannot start pairing or submit completion.

- **Away** leaves the workspace available. Selecting a connection sends Opened
  and Shown(home). Creation, fresh joins and invite entry signal a join. Desktop
  saves profiles inside the walk, so only the replay uses Opened(profiled).
- **Walking** replaces the workspace with `SetupCover`, beside the connection
  rail, which stays usable. The rail hides only while the server has nowhere
  else to switch to, as for the first server. Desktop has no separate
  walk route to restore. Its selected workspace stays home in the reducer even
  under the cover. Switching away sends Shown(other). A background connection
  can report that a step is ready without presenting it.
- **Finishing** holds the last step. A join without steps holds the setup cover
  while awaiting Complete. The initial cover settles with the first answer or
  after three seconds offline.
- **Landing** waits for selection and opens the addressed conversation under the
  cover. Landed releases it. A failed handoff returns to the workspace.
- **Intro** is the last page for every reader. Complete carries
  `chiefIntro: true`, so the server opens the Chief of Staff's conversation
  without its first turn and answers `chiefStarted: false`; Desktop then shows
  the intro instead of landing. It also shows whenever a read finds the
  reader finished and `steps.chiefOfStaff.started` false, as after a restart.
  Start posts `v0/onboarding/chief/start` (one `Idempotency-Key` across
  retries), then opens the conversation it names. A failure keeps the page
  and says why. A server that predates the intro starts the Chief of Staff
  itself and lands as before.
- **Exit** (✕) closes the walk and keeps the reader on this server, blocked or
  not; it never leaves the server or returns to the start screen. A blocked
  walk comes back when the server is opened again, by selecting it (even when
  it is already on screen) or on the next launch. Exiting an optional walk
  defers it on this connection until a blocker appears.
- There is no Back between steps. A page pushed inside a step, such as a
  plugin's dialog, keeps its own way back to that step.

Desktop keeps its computer step, moving it ahead of AI when the shell can find
local sign-ins. The parser filters the retired avatar gate. The `payment`
gate is the inference top-up: the server offers its amounts and currency in
the gate's data and makes it required when the team runs on Happy Inference
with no credit; once a top-up lands the step moves on by itself. The
inference gate decides access via
`canComplete`. Live permissions select private or team storage and the team-only
Bedrock and Custom rows.

The phone step signs a phone in from here when the shell can, on its own page
and over the onboarding chat. It first shows the download code; **Show Pairing
QR** then asks the shell for a code (`happyAgentPhonePairing.ts`), so the five
minutes it lasts start once Happy is on the phone. Main proves the sign-in to
the accounts API with the server's current refresh token, which never reaches
the window, and shows `https://link.happy.page/#1/phone?<code>`, which Happy's
own scanner reads. Once a phone claims the code, both screens show the same four
emoji, and **Don't match** and **Match** sit side by side with the same weight.
Only Desktop approves, and only the claim it showed. It then waits until the
phone redeems and reads the gates again. Don't match, Skip and leaving cancel
the pairing. Where the accounts API has no pairing, or the sign-in can't add a
phone, the step shows the download code and how to sign in on the phone.

Settings › Devices signs a phone in the same way at any time, with the same
store and dialog; it goes straight to the code, and closing it cancels.
