# Pane layout: design references

The designs for the task pane layout (panes, tabs, the floating chat, peeks, Back and Cmd+Z) are
kept as Happy artifacts. Each link opens the artifact in Happy; open it to see the design as
Kirill reviewed it. Update the status here when a design is approved or replaced.

## Approved

| Design | Artifact | Status |
| --- | --- | --- |
| Pane changes, now → after: one header row, strips, the side toggle and `+`, the `×` rule | [Pane changes: now → after](happy://artifacts/j5pgnciu6pgsa5nvp8zo6vg5) | Approved by Kirill, 2026-12-06, with two additions: the `⋯ link ×` group aligns to the content column's right edge (half an icon of gap when the pane is no wider than the content), and Files search shows only on Cmd+F and closes with the `×` inside the field. |
| The floating chat card over a document | [Document chat card: header as the grip](happy://artifacts/gne398g8zyepy6x1y2ytomop), [Document chat card: soft top fade](happy://artifacts/vy9xfwalijib6d350grjt1xm) | Chosen by Kirill as the task's floating chat, 2026-12-06. Built as `ConversationChatCard`. |
| First layout screens (Blueprint mock) | [Task layout: design screens](happy://artifacts/dqlkuz0oobtog2a5k0upc2lr) | Reviewed by Kirill before the build. Its pane headers and floating card are replaced by the two rows above; its sizing was changed to snap points 1:2, 1:1 and 2:1 with a fixed side width. |

## Proposed, not approved yet

| Design | Artifact | Status |
| --- | --- | --- |
| Peek, Back and Forward inside a task, and Cmd+Z | [Peek, Back and Cmd+Z: current proposal](happy://artifacts/b4cf9icsqhunta27zzj6lwl0) | Under review by Kirill. Nothing in it is built. Cmd+Z (sections 6 to 8) is kept as the specification and built later (Kirill, 2026-12-07): main screen only, never a peek, and only soft, meaningful changes: reopen a closed tab, rejoin a task you left, restore an archived task, put back a sidebar row you moved. |
| The open decisions for all of the above | [Pane layout: what still needs your approval](happy://artifacts/u2mq9m9xk4tj5ed8sb5ryw2o) | The list Kirill answers from. Cmd+K search is parked until the layout is on main and tested. |

## As built

| What | Artifact |
| --- | --- |
| The pane headers and strips on Blueprint | [Pane chrome rework: Blueprint states](happy://artifacts/wnovxzxny6veb3bi8hrjzgte) |
| The chat card and the single header row on Blueprint | [Task layout: chat card and single header row](happy://artifacts/np9zpl5psjl8k1tv2pwoqxd8) |
| The first round on a real client and server, before the pane changes | [Task layout: on the real client and server](happy://artifacts/zw1vt79th81vtzo4y3vpdnef) |
