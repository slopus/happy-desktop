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
- `happy-desktop-ui/src/pages/quests/` draws them from props alone.
- `happy-desktop-app/sources/views/HappyAgentQuestMissionsSurface.tsx` joins the
  two, and `taskContentKinds.tsx` puts the quest in its own tab.
- `happy-desktop-state/src/testing/fakeQuestCluster.ts` is a server in memory for
  the blueprints and for large trees.

## Edits and live changes

- `questEdits.ts` owns every edit of a node. An edit shows at once wherever the
  node is drawn, is sent in the order it was made under one mutation ID, and is
  sent again while the server cannot be reached. A refused one is undone and
  says why. No other store writes a node.
- `questOutbox.ts` does the same for what the reader wrote. A refused update,
  post or comment keeps every word.
- `questFollow.ts` turns `quests.changed` into reads. The event is a hint: it
  waits for the rest of its burst, one read runs at a time, and a reconnect
  reads again. An event that names no quest means the team's settings changed.
- Another person's change never moves the row the reader is on. The tree
  corrects its scroll in the same commit. During a drag, rows are held.
- Notices lie over the foot of the page or the window and never push rows down.

## The tree

`QuestTree` is one virtualized list with one subscription. Rows are 36 px with
2 px between them, so a row's place is arithmetic and nothing is measured.
`questTreeLayout.ts` gives quests, missions and tasks one shared set of lanes, so
the same field stands in the same place at every level, with its name above. When
the width runs out the progress bar gives way to its count first, then fields
drop from the last. What does not fit is on the node's own page.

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

A node links artifacts of the team's catalog, and the picker lists only those.
An artifact a task holds is not in the catalog: its address is its task's,
`happy://agents/<agentId>`. Such a task joins a quest as any agent does, and its
name among the workers, in an update, or in a link opens the task with its
artifact.

## Costs

A cost with `costComplete: false` is only the part that was reported, and is
always drawn as one, never as a total.

## Seeing it

The blueprint pages are "Quests: missions and tasks" (`#quest-missions`) and the
page of one node (`#quest-node`). Both run on the fake server and cover every
state, `?lang=` included.
