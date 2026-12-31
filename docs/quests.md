# Quests, missions and tasks

A quest holds missions, and a mission holds tasks. Any of the three opens in one
window over the page. The server's side is happy-cluster's
`docs/quests.md`.

Everything here needs `capabilities.questMissions` in the server's health.
Without it the older quest list and quest card stay as they were:
`HappyAgentQuestsPage` and `HappyAgentQuestCard`.

## What the view decides

Nothing about a field, a status or their order is written in the client. The
server answers each node with a resolved view: the team's settings, then the
quest's, then the mission's. The view says which fields a row shows and in what
order, which statuses there are, what they are called, and the category of each
(`todo`, `active`, `blocked`, `done`, `canceled`). The client draws by category
and names by the view. It knows no priority, risk or status by name.

Each kind keeps at least one status in use for `todo`, `active` and `done`. The
view settings do not offer to switch off the last one.

## Where the code lives

- `happy-desktop-state/src/quests/` holds the stores of one connection, made by
  `happyAgentQuestMissionsCreate`: the tree, a node, its updates, artifacts,
  board, a post, spending and view settings. Each is made when first asked for,
  reads nothing until it is subscribed to, and stays for the life of the
  connection, so unsent text is still there on return.
- `questAccess.ts` makes them all let go of a quest in the same moment, whichever
  hears first that it was deleted or is no longer the reader's. All the server
  said of it goes, and so does what the reader was writing in it. Only "This is
  gone" is left, with no name and no way to it; a quest's own tab loses the side
  pane with its conversation too. An answer that was on its way is ignored.
- `happy-desktop-ui/src/pages/quests/` draws them from props alone.
- `happy-desktop-app/sources/views/HappyAgentQuestMissionsSurface.tsx` joins the
  two, and `taskContentKinds.tsx` puts the quest in its own tab.
- `happy-desktop-state/src/testing/fakeQuestCluster.ts` is a server in memory for
  the blueprints and for large trees.

## Edits and live changes

- `questEdits.ts` owns every edit of a node. An edit shows at once wherever the
  node is drawn, is sent in the order it was made under one mutation ID, and is
  sent again while the server cannot be reached, a few times. A refused one is
  undone and says why. One nobody can say the outcome of is `unconfirmed`, see
  below. No other store writes a node.
- `questOutbox.ts` does the same for what the reader wrote. A refused update,
  post or comment keeps every word.
- `questRequest.ts` has no request of quests wait for good. It counts silence, 15
  seconds and up to a minute as the same one keeps getting no answer, and not the
  whole time, so a slow answer that keeps arriving is left alone. How far a file
  got is not told, so each part of one gets time by its size instead. A request
  that is silent as the connection is made anew is given up at once. A read is
  made again.
- **A write that got no answer may have been carried out.** It is sent again as
  the very same request under its mutation ID, which has the server do it once,
  and keeps showing as on its way. The server refuses that ID for anything else,
  so the request is made once, as its turn comes, and never again from what is
  held by then. It ends with an answer, a refusal, or the loss of its quest or its
  connection, which also abort the request. After three tries that got silence, or
  five that failed, it is given up, and only the reader sends it again.
- **A request that is too old never goes out again, by itself or because the reader
  says so.** The server knows an ID for a day and would do it a second time after.
  So 12 hours after the first try it is `late`, for good. The clock on the wall and
  the steady one both count, as the computer may have slept, and one set back counts
  as too old. `questWriteLate` is asked at the reader's click and again before every
  try, also of one that waited its turn. An offer on the screen goes within a minute.
    - A change (of a node or the view, a new quest, mission or task, a link, a
      workflow, an edited post or comment): the server is read again, the notice
      still says it could not be confirmed, and offers only to dismiss it. Asked for
      anew, it is another request.
    - An update, a post or a comment: Edit puts all of it back in its composer, and
      Discard drops it. A file that was there for that long is asked about, and goes
      up again if the server let go of it.
    - A grant given or taken back: only to dismiss, also when it was refused, as it
      could undo what somebody did about it since.
- A file goes up in parts of 8 MiB, each asked for by what the server lacks, so one
  that arrived never goes twice. A part has 15 seconds and what it takes at 64 bytes
  a millisecond, then twice and four times that: 146, 292 and 584 seconds, enough for
  about 0.12 Mbit/s. What one part needed the next get from the start, and each part
  has all three tries.
- `questSameWrite.ts` keeps that for each update, post and comment. The server
  looks the ID up before it judges a request, so once a try is in doubt, only an
  answer or a refusal of the request itself says what became of it. Until then the
  outbox calls it `unconfirmed`: it can be sent again as it was or let go of, and
  not be edited or sent without some part, which could post it twice. Once it is
  `late` it can be edited, as it never goes out any more.
- **A change given up in doubt is never said to be refused, nor undone as if it
  had never been made.** `questChangeWrite` rejects it as unconfirmed when a try
  may have been carried out and nothing the server said since tells. That holds
  for a node, its artifacts, its workflow, a post or comment being edited or
  deleted, and the view. `QuestFailureNotice` says it could not be confirmed and
  offers Try again, which sends the very same request under the same mutation ID.
    - It is set aside, and stays shown as the reader made it until the server is
      read. From then on it shows as the server has it. The store asks for that
      read itself, until there is an answer or the quest is gone (404). When the server has it so, or an event
      names its mutation ID, it was made, and the notice goes by itself.
    - The queue goes on without it. What needs a node it was to make is not sent and
      not shown: it goes after it once that is there, and goes with it when the
      reader dismisses it. In the view, a later change of the same part waits too.
    - A newer change of the same thing decides over it, so Try again can never put
      an older value over a newer one. What the newer one leaves of it is another
      request, with an ID of its own.
- Known limits:
    - The reader's edits and updates go one after another, so later ones wait while
      one gets no answer, until it is given up. That can take about two minutes.
    - An edit the server has already is taken as made, also when somebody else made
      the same one.
    - A try that was given up can still reach the server late, held by a proxy or a
      slow line, and be the first of its request to arrive. If a newer change of the
      same was saved by then, the older value comes back, on the server and on the
      screen. Giving a silent try up after about two minutes, so that the others can
      go on, makes that likelier than waiting for hours did. Only the server could
      prevent it, by refusing a change that was made from an older state.
    - After Allow or a take back, a node's own list of grants shows its old row for
      as long as its own read keeps failing. It is read again until it is answered.
- A node and the tab that is open put what they have to say in one stack
  (`QuestNoticeFrame`), so that no notice lies over another one's buttons. What
  they lie over has as much room past its end as they take (`questNoticeRoom.ts`),
  so its last row can be scrolled clear of them. The room is after the content and
  moves none of it, and goes only once the reader has scrolled out of it. The stack
  takes 42% of the height at most and scrolls beyond that.
- `questFollow.ts` turns `quests.changed` into reads. The event is a hint: it
  waits for the rest of its burst, one read runs at a time, and a reconnect
  reads again. An event that names no quest means the team's settings changed.
- Another person's change never moves the row the reader is on. The tree
  corrects its scroll in the same commit, except in the one commit that the
  reader's own act causes. During a drag, rows are held, and what others did
  meanwhile comes with the drop: the scroll is corrected by what differs from the
  rows as they were drawn. A row that moves glides from where it was seen, also
  when the list is scrolled or React puts it back in another order.
- **A refused edit is the reader's own act taken back.** The store names the rows
  it put back in `undone`; those move back past the others, which stay still. The
  tree never tells it from the rows or from time.
- **Access outranks a held row.** When the reader loses any quest, the store lets
  go of the rows it holds and gives the tree another `grant`. A drag, and a list
  drawn late for a filter, are valid only under the grant they began with, so they
  end in the same render: nothing is sent, and the row goes back if it is still
  there. The store knows a loss from the server's 404, never from missing rows.
- Notices lie over the foot of the page or the window and never push rows down.

## The tree

`QuestTree` is one virtualized list with one subscription. Rows are 36 px with
2 px between them, so a row's place is arithmetic and nothing is measured.
`questTreeLayout.ts` gives quests, missions and tasks one shared set of lanes, so
the same field stands in the same place at every level, with its name above. When
the width runs out, fields that hold nothing in any of the quests go first, then
the rest from the last by the view's order. The status, "Blocked on" and the
progress bar, split into done, active, blocked and blocked on a person, stay.
What does not fit is on the node's own page.

The tree uses the page's whole width. Typing in the filter shows at once; the
rows follow when the typing pauses for 80 ms.

Do not anchor `:has()` on an ancestor of the rows. One such rule makes every row
drawn while scrolling restyle the whole window.

`useVirtualizer` is outside React Compiler; the rows are memoized. A change must
keep the identity of the rows it does not touch.

## The window and its address

The open node is part of the address of the page under it (`HappyAgentQuestPlace`
in `happyAgentRoute.ts`), so a reload, Back and a link all work and the page is
never left:

- `happy://quests/<questId>` opens the quest's own tab, beside its chat.
- `happy://quests/<questId>/nodes/<nodeId>` opens the window, on a post with
  `?post=<postId>`. A link followed in a chat opens over that chat, and from
  anywhere else over the Quests page.

Which part of a node is shown is not in the address. `questSectionsStoreCreate`
keeps it while the window is open, so Back returns to it.

## Artifacts

A node links artifacts of the team's catalog and, where the server has
`task_artifacts`, tasks that are artifacts. The picker offers both. A task's
opens at its own page, `happy://agents/<agentId>`, and is keyed by its kind and
ID, as the two number apart. Such a task may also join a quest as any agent does.

### When a task is no longer the reader's to read

The quest stays, and what named the task goes: the artifact on every loaded page
of the updates and the list, one being linked, one in an unsent or refused
update, one offered in the picker, an open viewer, link cards, search hits, and
its place in the sidebar. What the reader wrote stays. An entry or an update that
only named the artifact goes with it. Nothing says that something went, except an
update of the reader's own that they had sent: see below.

One object does this for the whole connection,
`happy-desktop-state/src/taskContent/taskArtifactAccess.ts`. A store that holds
names of tasks' artifacts registers with `hold`, lets go in `judged`, and hides
in `withheld`. Do not add a check of your own to a store.

It asks `GET /v0/task-artifacts?agentIds=`, up to a hundred at a time, for all
holders together. What the answer leaves out is dropped. It asks:

- when `quests.changed` has the part `access`, or names no quest;
- after a reconnect;
- before an update with such an artifact is sent, and when the server refuses one;
- for names in links and in the Activity page, once, to learn which are artifacts.

No event tells of a task that no quest names yet. This matters for an unsent or
refused update, a refused link, and the picker. Those are asked about when they
come on screen, when the reader comes back to the window, and every 5 seconds
while they stay there; every 15 seconds in a window that is not in use, which can
be in sight all the same. So **such a title can stay on screen for up to about 5
seconds, or 15 in a window in the background,** after the task went private.
Nothing is asked when nothing of the kind is on screen, unless an update waits.

**A request that failed drops nothing, and never ends the asking,** whatever its
status. The next one follows after 1 second and then ever later, up to 30 (for
what no quest names: every 5, then every 30), and at once with the next news, a
change of the config, or a new connection. **After 60 seconds without an answer**
since access was in doubt, or since the first failed request, the titles are
hidden and only the IDs are kept. They come back with the first answer that names
them, of this route or of the list they are in. An open viewer, a link card, an
agent's name and a search hit ask their own route instead, and go only when that
does not confirm them. What the reader is writing keeps their words and a chip
that says "Artifact". While the app has no connection at all, everything stays as
it was, and is asked about as soon as there is one.

**An update is sent exactly as the reader sent it, or not at all.** Hiding is for
display alone: never take anything out of a draft, a waiting update or its request
because it may not show. While nobody can confirm an artifact in it, or tasks'
artifacts are off, the update waits and says so with the chip "Artifact". It goes
by itself, once, as soon as the artifact is confirmed. The reader can post it
without the artifact, edit it or discard it meanwhile. Once the artifact is
confirmed to be gone its chip goes, and the rest stays until the reader says what
becomes of it. Losing the quest drops all of it.

**Updates of one node go in the order they were submitted.** A later one waits
while an earlier one of that node waits or is being sent. It goes once the earlier
one is posted, discarded, taken back to edit or refused. Updates of other nodes do
not wait for it. Those not posted yet stand newest first over the feed, as the feed
itself does, so none changes its place as it is posted.

**An edit of the node itself never waits for an update.** It goes at once. A
waiting update that changes the same field then stops, as it would put the older
value over the newer one: it says so, and the reader posts it without that change,
edits it or discards it. The same holds for a refused update once a later one that
changes the same field was sent.

**Whether the server has the route** is never learned from a refusal. It has it
when health says `capabilities.questMissions`; without that nothing is asked and
nothing hidden. It is on when the config's `featureFlags` have `task_artifacts`.
While that is off no task's artifact shows at all, but for the chip "Artifact" in
what the reader writes; all of it is asked about when the flag comes back. A
`404` has the config read again, and so do a reconnect and coming back to the
window, as a flag changed in the server's database sends no event. **A window
nobody touches can therefore show quests, or tasks' artifacts, that were turned
off that way until one of these happens.**

Only IDs of what was dropped are remembered, never titles, for the last 200. An
answer that was on its way when access went cannot bring a title back. One that
started before a loss that is forgotten by now proves nothing: what it names is
asked about before it shows, or it is read again. When access is given back, the
lists read themselves again.

A long list is read again in one request, of up to 200 entries, whatever is
loaded. All of it is read only when any page may have changed: when an artifact
was unlinked, or access was given back.

The task itself, artifact or not, goes from Activity too, with or without
quests. `connection.taskAccess` tells of each task the reader lost, and
`happyAgentClient.ts` passes that on to every store that names tasks: "For you"
and its count, "Everything", live activities, agent names, link cards and search.
They drop what is about it in the same moment. The connection learns of it from
the task's own events: `task.left`, which the server also sends to the members a
private task was taken from, and `task.updated`, answered by a read that finds
nothing. When the server says only that some task may have gone
(`policies.changed`, `quests.changed` that names no quest, missed events), the
subscribers get `null` and read again what they hold.

No event reaches someone who was only mentioned in a task and never joined it,
except `inbox.updated` and `feed.item.removed` from a server that sends them. For
an older one, Activity is asked again when it is opened, when the reader comes
back to the window and after a reconnect.

## Who may prove it to outside services

An agent's OIDC tokens may name a quest, a mission or a mission task, so that an
outside service can trust just that. Which agents may is a **grant**, and the
overview lists them (`QuestGrants.tsx`, `questGrantsStore.ts`). Assigning,
joining and working on something give none. The server's side is happy-cluster's
`docs/oidc.md`.

- It needs `capabilities.questGrants` beside `questMissions`. Without it
  `QuestNodeDetail.grants` is null, nothing is asked for, the updates leave the
  entries of grants out, and no part of this is drawn.
- **Only `QuestGrantDialog` gives one.** It names the agent and the node and shows
  the server contract's warning word for word (`quests.grants.warning`, English).
  Do not give one from anywhere else, and offer no client tool for it. The store
  itself gives one only through `grantAsk`, the question behind that dialog.
- That question follows the agent, the node, what is above the node and who owns
  the quest. A changed name shows at once and turns Allow off until the reader
  says they saw it; what cannot be granted says why. Without the ownership it
  ends for good. `allow` checks all of it again, so a click that was on its way
  while something changed gives nothing.
- Offered are the tasks in the quest and, for a mission or a task, the direct
  subtasks of the quest's agent. Those prove the quest itself without a grant.
- `canGrant` is the owner's alone, and only the read of the node itself has it:
  `questNodeStore` keeps the last one when another answer lacks it.
- Nothing is shown as given before the server says so. A give or a take back is a
  change on its way, sent again as the very same request. An answer never changes
  the list: it may be older than what is listed, so the list is read again. A
  change ends with the first read that shows it done, or that began after its
  answer, and nothing it is answered later counts.
- A change whose tries end with no answer is `unconfirmed`. A refusal settles it
  only where the server had looked for the first try (`questJudged`): 401, 403,
  404 and 429 do not.
- A renamed task is told of as a task, not as a change of its quest, so names
  come from the connection's tasks (`QuestAgentsHeld`) where it holds them. Which
  agents may be named is only ever the server's lists to say.
- Three lists name the agents: a node's own grants, all of the quest's, and who is
  in the quest. Each is read on its own, so one may still name an agent another
  has left out since. `questGrantSight.ts` settles that for the whole quest: from
  then on nothing names that agent that was not asked for after it was left out,
  and the other lists are read again. Where it is unclear, less is shown.
- An agent the server stops naming loses its name and ID in changes and in the
  open question too, and such a change can only be dismissed. Changes go
  altogether when the reader does not own the quest.
- Grants of agents the reader can't see are a count without IDs. They can't be
  taken back here. The owner is told to ask the quest's agent, which ends every
  grant of that node at once.
- A quest lists the grants of all that is in it; a mission or a task lists its own.
- "Copy for a trust rule" gives the exact subject. The one that names the quest
  too is recommended, and is built from the path the server answered, not from a
  move still on its way.

## Costs

A cost with `costComplete: false` is only the part that was reported, and is
always drawn as one, never as a total.

## Seeing it

The blueprint pages are "Quests: missions and tasks" (`#quest-missions`) and the
page of one node (`#quest-node`). Both run on the fake server and cover every
state, `?lang=` included.
