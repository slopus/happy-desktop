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
- **Intro** is the last page of the ordinary walk. Complete carries
  `chiefIntro: true`, so the server opens the Chief of Staff's conversation
  without its first turn and answers `chiefStarted: false`; Desktop then shows
  the intro instead of landing. It also shows whenever a read finds the
  reader finished and `steps.chiefOfStaff.started` false, as after a restart.
  Start posts `v0/onboarding/chief/start` (one `Idempotency-Key` across
  retries), then opens the conversation it names. A failure keeps the page
  and says why. A server that predates the intro starts the Chief of Staff
  itself and lands as before.
- **Chat-first Cloud signup** begins only after a fresh account sign-in returns
  an empty server list outside invitations and the waitlist. Desktop requests
  `@starter` once. The accounts service owns eligibility and chooses the server
  name. A refusal leaves the reader on ordinary naming. An uncertain result
  loads memberships once before showing the list or naming. Adding a server
  from an existing account, paired QR sign-in and invitations keep their own paths.
  A recognized `chatFirst` answer with no steps starts Complete without
  `chiefIntro`. This includes resuming a saved profile whose first turn has
  not started. Desktop opens the returned conversation directly. If Complete
  fails, Try again reuses its key. If opening fails, Try again only opens
  the conversation. A finished reader whose Chief started owes no write.
  Only the successful completion response supplies analytics assignments.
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

The phone step signs a phone in from here when the shell can. While the step
is on screen and the gate is open, the onboarding store asks the shell for a
code (`happyAgentPhonePairing.ts`). Main proves the sign-in to the accounts API
with the server's current refresh token, which never reaches the window, and
shows `https://link.happy.page/#1/phone?<code>`. Once a phone claims the code,
both screens show the same four emoji, and **Don't match** and **Emoji match**
sit side by side with the same weight. Only Desktop approves, and only the
claim it showed. It then waits until the phone redeems, and the gate's own
poll moves the step on. Don't match, Skip and leaving cancel the pairing.
Where the accounts API has no pairing, or the sign-in can't add a phone, the
step lists manual steps and the store links instead of drawing any code.

### Testing Cloud signup

Build the Desktop renderer with `pnpm --dir packages/happy-desktop-electron build`,
then run `pnpm --dir packages/happy-desktop-gym test:cloud-signup` with Playwright
Chromium installed. `HAPPY_TEST_DEPTH=full` also exercises WebKit. These tests
use an in-memory account bridge and a local Cluster fixture. They drive email
sign-in through the Chief conversation and exercise the feedback confirmation
without contacting a Cloud account or sending mail.
