# Analytics

## Where we are going

A small set of PostHog events, shared by the desktop and the phones, that
first shows which failures people hit and whether they recover, and then how
they use Happy. Core usage stays minimal: chats, home, Activity, Artifacts and
the other core screens keep the few events they have, an event there earns
its place only if it answers a question no other event answers, anything
`message_sent` already says is not its own event, and no tap on them is
tracked. Onboarding, accounts, Settings and configuration are where we want
to know what people try, what fails and what succeeds, so there every
screen, control, attempt and outcome is recorded: each arrival at a screen,
sheet or dialog (`screen_viewed`, `onboarding_step_viewed`,
`onboarding_gate_viewed`, each with `previous_screen`), each control used
(`control_used`), each configuration change begun and how it ended
(`config_started`, `config_ended`), and each step or gate left unfinished
(`onboarding_left`). The privacy rules below hold for all of it. An event
describes one action by one person and never carries an aggregate of state
(how many accounts, agents, members, or tasks there are): those are counted
in PostHog, never on the device.

Screen views: `screen_viewed` names the catalog's fixed list of screens, and
an unlisted one is `other`. A core screen counts once per arrival, a return
within 5 seconds not counted again; every onboarding, accounts, Settings and
configuration screen counts on every arrival. A sheet or dialog arrives when
it opens, and the place under it arrives again when it closes. Every view
carries `previous_screen`, the place the person came from (`none` for the
first).

## Source of truth

- `packages/happy-desktop-analytics/catalog.json` is the contract: every event,
  property, and allowed value any client may send. It is a byte-identical copy
  of the shared catalog the phones use. It is never edited here; a change is
  made to the master copy and copied in.
- The shared taxonomy spec (`analytics-taxonomy.md`, kept with the catalog's
  master copy) explains it. Where they disagree, the catalog wins.
- `analyticsCatalog.ts` is the desktop's typed part of the catalog, and
  `catalog.test.ts` holds it to `catalog.json`: the same desktop events,
  properties, types, and values, with every event, property, or value the
  desktop does not send listed there with its reason.

## Privacy

- Only closed enums, counts, booleans, version numbers, and the identity
  values the catalog's `identity` section defines leave the window. No text
  anyone wrote, no names, raw ids, paths, URLs, hosts, error messages, or
  stacks. Anything else does not typecheck, and
  `analyticsEnvelope` drops any property the catalog does not name for that
  event, or whose value its rule does not allow.
- No SDK. Each event is one `POST /batch/` made with `fetch` (with `keepalive`
  as the window closes) in the spec's envelope: `distinct_id`, `$insert_id`,
  `$lib: "happy-desktop"`, `$process_person_profile: false`, `$ip: null`,
  `$geoip_disable: true`, and nothing PostHog would add itself. No cookies and
  no referrer go with it, and no redirect is followed (`redirect: "error"`).
  A host override must be https, or http on this machine, with no
  credentials in it; any other sends nothing. Timestamps are whole seconds.
  The one flag is a direct `POST /flags/?v=2` with the install ID, asked once
  per install ID and kept in memory.
- `model_family` (`claude_opus`, `gpt`, …) from the catalog's
  `model_family_rule` prefix table, else `other`; the model id itself never
  leaves. Versions are numbers only, cut at the first `-` or `+`, else null.
  `os_version` is major.minor only.
- No IP from the desktop: events set `$ip: null` and `$geoip_disable: true`.
  PostHog still receives the request's IP unless the project's "Discard client
  IP data" is on, and Settings says so.
- No autocapture, pageviews, session recording, or person properties, and
  nothing from a window driven by automation (`navigator.webdriver`), except
  to a capture endpoint on this machine (`127.0.0.1`, `::1`, or `localhost`).

## Identity and storage

A random install ID per installation is the `distinct_id`. It is never derived
from, or aliased to, an account, a Happy Agent, or the phone's `anonID`, and it
is read or made only right before a request that may go. There is no PostHog
`$identify`, alias, group, or person property, ever.

Every event also says whose it is, as the catalog's `identity` section
defines it: `happy_identity`, `account_kind`, `connection_hash`, and
`member_role`, for the account the action happened in (captured as the
action starts), else the account on screen, else none. The Happy Cloud
account's own sign-in, a failed create, and a server made or joined whose
connection's server ID is not read yet are Happy Cloud with no server: the
install ID, no server hash, and no role (`identity.flow_accounts`); a server
made or joined waits up to 10 s for its connection's server ID, then goes
without it. A Happy Cloud server is `H("happy-identity:cloud:" +
serverId + ":" + userId)`, which Happy can match to the account; this
computer's or a paired Happy Agent is `H("happy-identity:agent:" + agentId)`;
a self-hosted team server, or no account, is the install ID, and nothing of
the team server is hashed or sent. The desktop has no Happy relay accounts.
`H()` is computed in the window, synchronously, from ids the window already
has (each connection's health `instanceId`, and the reader's user and owner
flag on a Happy Cloud server, read once per session while analytics is on
and kept in memory; an answer counts only for the session and the consent
that asked, a failed read is asked again a minute later, and a role the
server did not state as a boolean is unknown). An id that does not match its
pattern is unknown, and the event falls back to the install ID; a role needs
a known server. `analyticsIdentity.test.ts` holds this to the catalog's
`identity.attribution_fixture`.

It is the only analytics value kept on disk, besides the Settings switch
itself. A stored value that is not a lowercase UUID is replaced, and
`analyticsEnvelope` sends no event whose `distinct_id` is not one, nor one
missing a property the catalog requires or whose identity values are not one
account's. The `error_shown` throttle times and the counted-failure set live in
memory only, so a reload can send one error again inside its 10-minute window;
that is accepted. Keys earlier builds kept (the launch counter, the throttle,
the failure set) are deleted as the window opens.

## Switching it off

- A build without a PostHog key sends nothing, nor does a development window
  unless its host override is a capture endpoint on this machine.
- The switch fails closed: a stored choice that cannot be read or parsed is
  off, and only nothing stored at all is on. A choice the host refused to
  save is shown in Settings.
- Turning it off stops the analytics-only observers (outages, onboarding,
  rows on screen), forgets what they followed, so an outage that began while
  off is never reported, and deletes the install ID and every remembered
  send. Turning it back on starts with a new install ID. Nothing is sent
  until storage is read back without the old install ID; a window that finds
  the switch off at start deletes it again, in case an earlier run could not.
- A window on a Happy Cloud server's own origin (the Cloud web build) sends
  nothing: the browser's `Origin` header would name the server to PostHog.
- The Settings switch stops sending at once. It is read right before every
  request, nothing is queued or batched, and a request that fails is dropped,
  never sent again, so nothing is sent after opt-out. A request already on
  its way when the switch turns off is not recalled. (posthog-js
  was dropped for this: its retry queue resends a failed request past
  `before_send` and past opting out, and can't be turned off from outside its
  bundle.)
- `DO_NOT_TRACK` in the environment turns analytics off for the whole run,
  from the first event: `app_opened` is not sent, no observer starts, and
  nothing analytics keeps is read, written, or deleted. Any value but `0`,
  `false`, `no`, `off`, or empty counts. Main reads it once at startup and
  hands it to the window as a launch argument, so the window knows before
  analytics starts. The Settings choice is not changed and still shows.
- Every CI and gym launch sets `DO_NOT_TRACK=1`. The first-launch smoke
  reports whether the window's analytics is on and fails unless it is off;
  only a hosted Nightly renderer older than this may say nothing.

### Removing analytics

Analytics is `packages/happy-desktop-analytics` and the one renderer facade,
`packages/happy-desktop-electron/sources/renderer/desktopAnalytics.ts`. No other
file but the facade's two tests imports the package or names an `Analytics*`
type or `analytics*` function. To remove it, delete:

- `packages/happy-desktop-analytics/`, its `.oxfmtrc.json` ignore entry, and
  its `packages/happy-desktop-analytics` importer in `pnpm-lock.yaml`.
- `desktopAnalytics.ts`, `desktopAnalytics.test.ts`, and
  `desktopMobilePairingAnalytics.test.ts` in the renderer.
- In `renderer.tsx`: the `desktopAnalyticsCreate` import and call (with its
  `welcome` option), the `DesktopAnalytics` type import, the
  `happyAgentRoutePathParse` import, `DesktopRenderer`'s `analytics` prop
  and its `wayChosen` calls on the welcome's two ways and `accountSelected`
  call in the rail's `onSelect`, and every other `analytics.` use:
  `mobilePairingMethodSelected`, `activity`, `mobilePairingObserve`,
  `cloudObserve`, `signInEnded`, `cloudConnectReport` (the Happy Cloud
  screen's `report`), `cloudInviteReport` (the invite store's `report`),
  `screensFollow`, `dispose`, `flagFollow` (the direct-connection rollout
  then keeps its default), `appOpened`, `agentUpdateObserve`,
  `agentBrokenObserve`, `onboardingObserve`, and `preference`.
- In `happyAgentDirectoryStore.ts`: the `HappyAgentCloudObserve` and
  `HappyAgentMobilePairingObserve` type imports, the `activity`,
  `mobilePairingObserve`, `cloudObserve`, and `signInEnded` deps, their
  forwarding into each connection's deps, and the two `signInEnded` calls in
  a remote's sign-in.
- In `happyAgentConnection.ts`: the same type imports and deps, the
  `activityRecorded` case that forwards activity, the observer wrappers
  around the mobile connector, onboarding's mobile store, and the Happy
  integration store (`pairingObserve.connector`, `.onboarding`,
  `.integration`), and the Happy Cloud ones: the onboarding store's
  `cloudObserve.onboarding` wrapper and `onCompleted` option, `membersOf`
  with its `cloudObserve.members` wrapper (`members` goes back to
  `client.members()`), and the `cloudObserve.viewerSource` call.
- `happy-desktop-analytics` in `happy-desktop-electron/package.json`, in the
  `packages/happy-desktop-electron` importer of `pnpm-lock.yaml`, and in
  `scripts/demo/lib/stage.mjs`, the `__HAPPY_POSTHOG_API_KEY__` and
  `__HAPPY_POSTHOG_HOST__` defines in `vite.config.ts`, and
  `HAPPY_POSTHOG_API_KEY` / `release_analytics` in
  `.github/workflows/build-linux.yml`, `build-windows.yml`,
  `desktop-release.yml`, and `local-web-pages.yml`.

What is left reports only to whoever listens and does nothing alone; it can
stay or go with it:

- happy-desktop-state: `happyAgentActivity.ts` (with `taskCreated`'s
  `source`), the workspace store's `activityRecorded` output with
  `activityRecord`, `activityModel`, `activityAddress`,
  `failureActionRecord`, `failureNewChat`, and `conversationEntriesSeen`, a
  failure notice's `occurredAt`, `usageAnalytics/usageAnalyticsStore.ts`, and
  the onboarding store's `onCompleted` option.
- The renderer's Happy Cloud screen's `DesktopCloudConnectReport` and its
  `report` input, and the invite store's `DesktopCloudInviteReport` and its
  `report` input.
- The connection roster's `authentication` on `HappyAgentConnectionItem`
  and the directory entry, which only analytics reads today.
- happy-desktop-app's `happyAgentRoutePathParse` and `HappyAgentRoute`
  exports, which only the renderer's `screensFollow` uses.
- happy-desktop-ui: `ConversationView`'s `onEntriesSeen`, and the Settings
  switch `HappyAgentProductAnalyticsSettings` with its `usageAnalyticsEnabled`
  props in `HappyAgentGeneralSettings` and its Blueprint pages.
- happy-desktop-app: the `usageAnalytics` prop through the router and the
  settings view, and `AppHappyAgentView`'s `onEntriesSeen` and
  `failureNewChat` calls.
- The shell's `main/localApps.ts` look and the `localApps` onboarding field
  that carries it. Nothing reads it since `onboarding_local_apps` was
  removed; deleting it is a host change, so it waits on Kirill like the rest
  of main.
- The Settings switch's `usageAnalyticsSaveFailed` and its banner.
- happy-desktop-ui's `LocalOnboardingScreen` `onCommandCopy` callback: no
  host passes it since `onboarding_command_copied` was removed.
- The shell's `DO_NOT_TRACK` reading (`shared/doNotTrack.ts`, the
  `--happy-do-not-track` argument and the bridge's `doNotTrack`), the smoke
  report's `analyticsEnabled`, and the gym's `DO_NOT_TRACK`. Deleting the
  shell part is a host change, so it waits on Kirill like the rest of main.

## The desktop's part

- Errors first. `chat_failure_shown`: a failure card less than 5 minutes old,
  counted when the conversation's virtualized list actually has it on screen
  in a foreground window, once per failure in five minutes.
  `chat_failure_action_clicked`: Retry, Switch, New chat, or Ask Chief of Staff
  on a failure card. `agent_connection_lost`: one per outage of 10 s or more
  while the window is on screen, sent when it ends. `error_shown`: an error on
  the surface the person is looking at in a foreground window (the active file
  or diff tab, the conversation that could not load, a failed send on screen,
  the update card), at most once per area and code every 10 minutes, repeats
  in between dropped. Then `onboarding_setup_result` and the `mobile_pairing_*`
  results.
- Then use: `app_opened`, `message_sent`,
  `conversation_created`, `project_added`, `workspace_created`,
  `bot_created`, `task_created` (from the sidebar's New task or voice),
  `onboarding_step_viewed`, `onboarding_assistant_status`,
  `onboarding_mobile`, and `onboarding_completed` (the end of local setup,
  with no properties, and the end of a Happy Cloud server's onboarding, with
  `part`, `lands_on`, and `duration`).
- Accounts and onboarding: `onboarding_way_chosen` (the welcome's two ways),
  `sign_in_completed` and `sign_in_failed` (Happy Cloud's account, once per
  session begun, in the Happy Cloud screen or an invitation's flow, and a
  team server signed in to again; `is_new_account` only from the list the
  screen reads right after; `sign_in_provider` for Happy Cloud's, when the
  way it was signed in is known), `cloud_server_created`, `cloud_server_joined`
  (from the account's list, or an invite link, only for a connection new to
  this app), the server's `onboarding_gate_viewed` (once per arrival),
  `_blocked` (each turn to blocked while shown), and `_completed` (once per
  walk, for a gate not finished as the walk began), `invite_created` (in
  onboarding and Settings › Members), `screen_viewed`, and
  `account_switched` (the rail, once the account picked is open).
- Not wired: a file or diff that could not be read in the side panel; only
  the active main tab counts. Of the v7 events: a team server added for
  the first time (the Chief of Staff adds them, and the window does not see
  it as a sign-in), a team server's
  `is_new_account` (its authentication is not read), `cloud_server_joined`
  by `invite_code` (no code is typed anywhere), the `account_switcher`
  screen (the desktop has a rail, no switcher menu), the `team_invites`
  screen (invites are part of Members), and
  `artifact_type` for an artifact opened from anywhere but a loaded
  Artifacts list.
- Not yet: `app_crashed` (only `process`, `reason`, and `crashed_version`),
  waiting on Kirill's confirmation of a main or preload change. The crash
  design keeps nothing on disk: main hears `render-process-gone` and
  `child-process-gone` and hands the reason to the
  reloaded renderer over IPC, in memory; a crash of main itself is not
  reported; and the voice events, which need
  the voice store to keep a typed reason instead of an error string.
