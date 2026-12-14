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
- **Exit** (✕) closes the walk and keeps the reader on this server, blocked or
  not; it never leaves the server or returns to the start screen. A blocked
  walk comes back when the server is opened again, by selecting it (even when
  it is already on screen) or on the next launch. Exiting an optional walk
  defers it on this connection until a blocker appears.
- There is no Back between steps. A page pushed inside a step, such as a
  plugin's dialog, keeps its own way back to that step.

Desktop keeps its computer step, moving it ahead of AI when the shell can find
local sign-ins. The existing parser filters retired avatar and both payment IDs
while payment collection is disabled. The inference gate decides access via
`canComplete`. Live permissions select private or team storage and the team-only
Bedrock and Custom rows.

The phone step signs a phone in from here when the shell can. While the step
is on screen and the gate is open, the onboarding store asks the shell for a
code (`happyAgentPhonePairing.ts`). Main proves the sign-in to the accounts API
with the server's current refresh token, which never reaches the window, and
shows `https://link.happy.page/#1/phone?<code>`. Main asks
for `confirmation: "phone"`. Once a phone claims the code, the QR gives way to
the four emoji, which Desktop only shows: the phone confirms, and Desktop
follows the pairing through approved until the phone redeems, with Cancel and
no approval of its own. A redemption moves an optional step on at once, so a
phone that registers no push token never leaves the step stuck. Cancel, Skip
and leaving cancel the pairing. A Happy Cloud that refuses the field (400
`invalid`) gets the manual steps; no desktop-approved code is made instead.
The code page tells the reader to keep it private: anyone who scans it signs
in.
Where the accounts API has no pairing, or the sign-in can't add a phone, the
step lists manual steps and the store links instead of drawing any code.

Settings › Mobile access offers the same pairing on every Happy Cloud server,
apart from onboarding. **Show QR code** makes a code only when pressed. The
session's own `phoneLink` store holds it, separate from the phone step's.
Closing the dialog, leaving Settings or opening another server stops any code
still waiting. Opening it again, even after a phone signed in, makes a new
code. A shell without the pairing bridge shows the manual steps on the row.

The welcome's toggle reads **Self Hosted | Cloud**, Self Hosted first.
**Resume mobile onboarding** sits under either way's action after "or", on a
shell that has the phone sign-in: a phone that already set a server up signs
this computer in (`happyCloudPhoneSignIn.ts`, `/v1/desktop-signin/register`
and `/redeem`, `link.happy.page/#1/signin?…`). Register must name four emoji,
shown under the QR for comparing on the phone; without them no code is shown.
Happy Cloud does not say when the phone scans, so the QR and emoji stand
together until the phone confirms. The server it opens is marked resumed, and
its setup here skips the computer and AI steps unless the server requires
one. Self Hosted's AI step offers Skip for now whenever the Happy Agent runs
without a provider.
