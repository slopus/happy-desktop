# Desktop sync proofs

Lean 4 models of how the desktop follows the Happy Agent event stream, the theorems they
satisfy, and the vectors that pin the TypeScript to the models. No Mathlib, no `sorry`, and no
axioms beyond Lean's own (`propext`, `Quot.sound`, `Classical.choice`).

```sh
cd proofs
lake build          # check every proof and build the generator
lake exe vectors    # rewrite vectors/*.json
```

The toolchain is pinned in `lean-toolchain`. The generator is deterministic, so rerunning it
leaves `vectors/` unchanged unless a model changed. Commit the vectors with the change.

## Models

| File | Models |
| --- | --- |
| `HappyDesktop/MessageStream.lean` | `applyMessageDelta` and `reduceMessageStream` from `@slopus/happy-agent-client` 0.0.188, plus `agentMessageFollow.ts` and the connection's per-message steps (`step`) |
| `HappyDesktop/Feed.lean` | where `runUpdates` in `connectHappyAgent.ts` resumes the feed, and the resync's replay of buffered events |
| `HappyDesktop/AgentStore.lean` | `versionNewer` as `agentNewest` and `agentSubtasksNewest` use it, and `repositoryShownFold` with `agentScopeNewest` |

## Theorems

**(a) Convergence and (e) finals** (`MessageStreamFinals.lean`)

- `final_converges`: the daemon may send deltas numbered up to `n` and never delete the message. The transport may drop, repeat or reorder all of it. Once the final copy at `n` arrives, the session shows exactly that copy and owes no history read. Stale deltas, partials, duplicate finals, replayed creations, the run's end, and reads of the ended run arriving afterwards change nothing.
- `reread_converges`: a history read of the ended run does the same from any state.
- `final_stays`, `final_reached`, `final_not_due`, `before_run` are the steps behind these.

**(b) No corrupted text** (`MessageStreamProofs.lean`)

- `no_corrupted_text`: with honest events in any order, after every event the copy shown is one the daemon's message actually had, or nothing. The core lemma is `applyDelta_good`, and `run_good` is the invariant.

**(c) Monotonicity**

- `applied_monotone`: a numbered delta or a partial never moves a live copy's `applied` back.
- `stale_step_ignored`: a delta the copy already holds, or an older partial, leaves the session exactly as it was.
- `keep_monotone`, `keep_order_free`, `scope_newest` (`AgentStore.lean`): every agent of a subtask tree, and every scope's repository name and photo, shows its newest copy. Delivery order never matters.

**(d) Deletion**

- `deleted_stays` and `deleted_run`: once deleted, nothing of the message is shown. No late copy, partial or delta brings it back until it is created again or a history read holds it.

**Gaps**

- `gap_reread_due`: a numbered delta that skips one marks the copy dirty. The connection then reads history after the grace period, and the run's end keeps that owed read.
- `rereadDue_after_read`: a read clears the owed read.

**(f) No infinite gap loop** (`Feed.lean`)

- `gap_resumes_from_server`: after a gap and its resync, the next feed opens after the snapshot's own cursor. This holds even when that cursor sorts below the one held.
- `no_gap_loop`: against a server that resumes from its own cursors, at most the first of any number of attempts meets a gap, wherever each stream drops.
- `max_rule_loops` with `max_rule_server_honest`: the counterexample. Under the old rule, keeping the higher cursor, an honest post-cutover server whose head sorts lower answers every attempt with a gap, forever.
- `replay_once` and `replay_complete`: the resync's replay applies each buffered event at most once, never one at or before the snapshot, and misses none that came after it.

## Vectors

`lake exe vectors` writes:

- `vectors/message_stream.json` holds traces of `step` with the model's state after every event. Kinds of trace:
  - honest daemons, numbered and not, behind a transport that drops, repeats and reorders, with history reads in between;
  - deletions mid-stream;
  - random garbage;
  - a buffer overflow past 512 deltas;
  - `journal-*` traces, where only live deltas and partials are lost or moved. These also list every state the daemon's message had.
- `vectors/agent_store.json` holds one agent's copies in arbitrary orders, and `repository.updated` folds against a scope.

The desktop's vitest suite replays them (`pnpm --filter happy-desktop-state test`):

- `agentMessageFollow.vectors.test.ts` runs every trace through `agentMessageFollow`, `agentMessageSettle`, `agentMessageStreamsAfterRead` and `messageStreamRereadDue`. Those call the real `reduceMessageStream`. After each event it checks that the copy shown, the stream and the owed read equal the model's. It also checks `versionNewer`, `repositoryShownFold` and `agentScopeNewest` against the agent store cases.
- `connectHappyAgentVectors.test.ts` runs each `journal-*` trace end to end, through `connectHappyAgent` and the fake daemon. Before each event, the daemon's history holds the newest state it has sent, for the reads the connection makes on its own. The session must only ever show the daemon's states, and must end on the last one.
