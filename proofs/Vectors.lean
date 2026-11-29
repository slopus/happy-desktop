import Lean.Data.Json
import HappyDesktop

/-!
`lake exe vectors` writes the conformance vectors the desktop's vitest suite replays against
the TypeScript the models describe:

- `vectors/message_stream.json`: traces of `MessageStream.step`, honest daemons behind a
  transport that drops, repeats and reorders, history reads between, and plain garbage, each
  with the state the model holds after every event.
- `vectors/agent_store.json`: copies of one agent in arbitrary orders with the version
  `AgentStore.keep` ends at, and `repository.updated` folds with what a scope shows.

The generator is deterministic: the same toolchain always writes the same files.
-/

open Lean (Json)
open HappyDesktop.MessageStream
open HappyDesktop.AgentStore (Ver Copy keep)

/-! ## A deterministic generator -/

structure Gen where
  seed : UInt64

def Gen.next (g : Gen) : Nat × Gen :=
  let s := g.seed * 6364136223846793005 + 1442695040888963407
  ((s >>> 33).toNat, ⟨s⟩)

/-- A number in `0..n-1`. -/
def Gen.below (g : Gen) (n : Nat) : Nat × Gen :=
  let (x, g) := g.next
  (if n = 0 then 0 else x % n, g)

def Gen.chance (g : Gen) (percent : Nat) : Bool × Gen :=
  let (x, g) := g.below 100
  (x < percent, g)

abbrev GenM := StateM Gen

def below (n : Nat) : GenM Nat := modifyGet fun g => g.below n
def chance (percent : Nat) : GenM Bool := modifyGet fun g => g.chance percent
def pick {α : Type} [Inhabited α] (xs : List α) : GenM α := do
  return xs[← below xs.length]!

/-! ## Encoding -/

def textJson (t : List Nat) : Json := Json.str (String.ofList (t.map Char.ofNat))

/-- A content of text blocks; the vectors use no other block. -/
def contentJson (c : Content) : Json :=
  Json.arr (c.map fun
    | .text t => textJson t
    | .other _ => Json.null).toArray

def optJson {α : Type} (f : α → Json) : Option α → Json
  | some a => f a
  | none => Json.null

def natJson (n : Nat) : Json := Json.num n

def deltaJson (d : Delta) : Json :=
  Json.mkObj [("kind", "delta"), ("blockIndex", natJson d.block), ("offset", natJson d.offset),
    ("append", textJson d.append), ("seq", optJson natJson d.seq),
    ("firstSeq", optJson natJson d.first)]

def evJson : DEv → Json
  | .ev (.created c) => Json.mkObj [("kind", "created"), ("content", contentJson c)]
  | .ev (.updated seq c) =>
    Json.mkObj [("kind", "updated"), ("seq", optJson natJson seq), ("content", contentJson c)]
  | .ev (.part seq c) =>
    Json.mkObj [("kind", "partial"), ("seq", natJson seq), ("content", contentJson c)]
  | .ev (.delta d) => deltaJson d
  | .ev .deleted => Json.mkObj [("kind", "deleted")]
  | .ev .finished => Json.mkObj [("kind", "finished")]
  | .reread c rf =>
    Json.mkObj [("kind", "reread"), ("content", optJson contentJson c), ("runFinished", Json.bool rf)]

/-- The deltas held behind a gap: all of them while few, else how many and the first and last. -/
def bufferedJson (b : List Delta) : Json :=
  if b.length ≤ 16 then Json.mkObj [("count", natJson b.length), ("deltas", Json.arr (b.map deltaJson).toArray)]
  else Json.mkObj [("count", natJson b.length), ("first", optJson deltaJson b.head?),
    ("last", optJson deltaJson b.getLast?)]

def streamJson : Option Stream → Json
  | none => Json.mkObj [("status", Json.null)]
  | some (.live l) =>
    Json.mkObj [("status", "live"), ("content", optJson contentJson l.msg),
      ("applied", optJson natJson l.applied), ("dirty", Json.bool l.dirty),
      ("buffered", bufferedJson l.buffered)]
  | some (.settled m d) =>
    Json.mkObj [("status", "settled"), ("content", optJson contentJson m), ("dirty", Json.bool d)]
  | some .deleted => Json.mkObj [("status", "deleted")]

def msgJson (m : Msg) : Json :=
  Json.mkObj [("shown", optJson contentJson m.shown), ("stream", streamJson m.stream),
    ("runFinished", Json.bool m.runFinished), ("rereadDue", Json.bool (rereadDue m))]

def traceJson (name : String) (evs : List DEv) (daemon : List Content := []) : Json :=
  let (_, states) := evs.foldl (fun (m, acc) e => let m' := step m e; (m', acc.push (msgJson m'))) (Msg.init, #[])
  Json.mkObj [("name", Json.str name), ("events", Json.arr (evs.map evJson).toArray),
    ("expected", Json.arr states), ("daemon", Json.arr (daemon.map contentJson).toArray)]

/-! ## Message traces -/

def letters : List Nat := (List.range 26).map (· + 97)

def piece (maxLen : Nat) : GenM (List Nat) := do
  let n := (← below maxLen) + 1
  let mut out := []
  for _ in [0:n] do out := out ++ [← pick letters]
  return out

/-- What an honest daemon sends for one message whose text grows by `n` deltas: its creation,
deltas (merged at random, numbered or not), partials, the final copy, and the run's end. -/
def daemonSends (numbered : Bool) : GenM (List DEv × (Nat → List Nat) × Nat) := do
  let n := (← below 10) + 1
  let mut pieces : Array (List Nat) := #[← piece 3]
  for _ in [0:n] do pieces := pieces.push (← piece 3)
  let ps := pieces
  let p : Nat → List Nat := fun s => (ps.toList.take (s + 1)).foldl (· ++ ·) []
  let mut sent : Array DEv := #[.ev (.created (cont p 0))]
  let mut s := 1
  while s ≤ n do
    let merged ← chance 25
    let extra ← below 3
    let len := if merged then extra + 1 else 1
    let last := min n (s + len - 1)
    let d : Delta := ⟨0, (p (s - 1)).length, (p last).drop (p (s - 1)).length,
      if numbered && s ≠ last then some s else none, if numbered then some last else none⟩
    sent := sent.push (.ev (.delta d))
    if ← chance 30 then sent := sent.push (.ev (.part last (cont p last)))
    s := last + 1
  sent := sent.push (.ev (.updated (if numbered then some n else none) (cont p n)))
  sent := sent.push (.ev .finished)
  return (sent.toList, p, n)

/-- The transport: drops, repeats, nearby reorders, and history reads between. -/
def transport (sent : List DEv) (p : Nat → List Nat) (n : Nat) : GenM (List DEv) := do
  let mut out : Array DEv := #[]
  let mut late : Array DEv := #[]
  for e in sent do
    if ← chance 12 then continue
    if ← chance 20 then late := late.push e else out := out.push e
    if ← chance 10 then out := out.push e
    if ← chance 25 then
      if let some l := late.back? then
        out := out.push l
        late := late.pop
    if ← chance 6 then out := out.push (.reread (some (cont p (← below (n + 1)))) false)
  out := out ++ late
  if ← chance 40 then out := out.push (.reread (some (cont p n)) true)
  -- Stale stragglers after the end.
  for _ in [0:(← below 3)] do
    if let some e := sent[← below sent.length]? then out := out.push e
  return out.toList

/-- What the cluster's journal guarantees: a creation, a final copy, a deletion and a run's end
are never lost or moved among themselves; only live deltas and partials drop, repeat, or arrive
late, after a reconnect replays the journal. -/
def journaled : DEv → Bool
  | .ev (.delta _) | .ev (.part _ _) => false
  | _ => true

def journalTransport (sent : List DEv) : GenM (List DEv) := do
  let mut out : Array DEv := #[]
  let mut late : Array DEv := #[]
  for e in sent do
    if journaled e then
      out := out.push e
      if ← chance 10 then out := out.push e
    else
      if ← chance 15 then continue
      if ← chance 25 then late := late.push e else out := out.push e
      if ← chance 10 then out := out.push e
    if ← chance 25 then
      if let some l := late.back? then
        out := out.push l
        late := late.pop
  return (out ++ late).toList

def honestTrace (numbered : Bool) : GenM (List DEv) := do
  let (sent, p, n) ← daemonSends numbered
  transport sent p n

/-- A message deleted mid-stream, its stale events still arriving, and perhaps created again. -/
def deletedTrace : GenM (List DEv) := do
  let (sent, p, n) ← daemonSends true
  let cut := (← below sent.length) + 1
  let first := sent.take cut
  let rest := sent.drop cut
  let mut evs := first ++ [.ev .deleted] ++ rest
  if ← chance 30 then evs := evs ++ [.reread none true]
  if ← chance 50 then
    let (again, _, _) ← daemonSends true
    evs := evs ++ again
  transport evs p n

def garbageEv : GenM DEv := do
  let c : Content := [.text (← piece 4)]
  match ← below 8 with
  | 0 => return .ev (.created c)
  | 1 =>
    let numbered ← chance 50
    let seq ← below 8
    return .ev (.updated (if numbered then some seq else none) c)
  | 2 => return .ev (.part (← below 8) c)
  | 3 => return .ev .deleted
  | 4 => return .ev .finished
  | 5 => return .reread (if ← chance 80 then some c else none) (← chance 50)
  | _ =>
    let numbered ← chance 80
    let s ← below 8
    let merged ← chance 30
    let f ← below 8
    let seq := if numbered then some s else none
    let first := if merged then some f else none
    return .ev (.delta ⟨if ← chance 90 then 0 else 1, ← below 6, ← piece 3, first, seq⟩)

def garbageTrace : GenM (List DEv) := do
  let n := (← below 25) + 1
  let mut out := []
  for _ in [0:n] do out := out ++ [← garbageEv]
  return out

/-- More gapped deltas than the buffer holds, then the copy that mends them. -/
def overflowTrace : List DEv :=
  let p : Nat → List Nat := fun s => (List.range (s + 1)).map fun i => 97 + i % 26
  let deltas := (List.range 600).map fun i =>
    DEv.ev (.delta ⟨0, (p (i + 1)).length, [97 + (i + 2) % 26], none, some (i + 2)⟩)
  [.ev (.created (cont p 0))] ++ deltas ++ [.ev (.part 1 (cont p 1))]

def messageTraces : GenM (List Json) := do
  let mut out := [traceJson "overflow" overflowTrace]
  for i in [0:120] do out := out ++ [traceJson s!"honest-{i}" (← honestTrace true)]
  for i in [0:30] do out := out ++ [traceJson s!"unnumbered-{i}" (← honestTrace false)]
  for i in [0:50] do out := out ++ [traceJson s!"deleted-{i}" (← deletedTrace)]
  for i in [0:150] do out := out ++ [traceJson s!"garbage-{i}" (← garbageTrace)]
  -- A journal's traces also name every state the daemon's message had: the connection, run
  -- end to end against the fake daemon, never shows another and ends on the last.
  for i in [0:40] do
    let (sent, p, n) ← daemonSends true
    let evs ← journalTransport sent
    out := out ++ [traceJson s!"journal-{i}" evs ((List.range (n + 1)).map (cont p))]
  return out

/-! ## Agent copies and repository scopes -/

def verJson : Ver → Json
  | .here => Json.null
  | .v n => natJson n

def agentCase : GenM Json := do
  let k := (← below 6) + 1
  let mut copies : Array (Copy Nat) := #[]
  for _ in [0:k] do
    let here ← chance 15
    let n ← below 10
    let ver : Ver := if here then .here else .v n
    -- Two copies at one version say the same.
    let value := match ver with | .here => 1000 | .v n => n
    copies := copies.push ⟨ver, value⟩
  let start : Copy Nat := ⟨.here, 1000⟩
  let r := copies.toList.foldl keep start
  return Json.mkObj [("copies", Json.arr (copies.map fun c => verJson c.ver)),
    ("kept", verJson r.ver)]

def scopeCase : GenM Json := do
  let read := ← below 10
  let k := ← below 6
  let mut evs : Array (Nat × Nat) := #[]
  for _ in [0:k] do
    let ver := ← below 10
    evs := evs.push (ver, ver)
  let held := evs.toList.foldl HappyDesktop.AgentStore.fold none
  let shown := HappyDesktop.AgentStore.scopeShown read read held
  return Json.mkObj [("read", natJson read),
    ("events", Json.arr (evs.map fun e => natJson e.1)), ("shown", natJson shown)]

def agentCases : GenM (List Json × List Json) := do
  let mut agents := []
  for _ in [0:200] do agents := agents ++ [← agentCase]
  let mut scopes := []
  for _ in [0:200] do scopes := scopes ++ [← scopeCase]
  return (agents, scopes)

def main : IO Unit := do
  let g : Gen := ⟨20261129⟩
  let (traces, g) := messageTraces.run g
  let ((agents, scopes), _) := agentCases.run g
  IO.FS.createDirAll "vectors"
  IO.FS.writeFile "vectors/message_stream.json"
    ((Json.mkObj [("traces", Json.arr traces.toArray)]).compress ++ "\n")
  IO.FS.writeFile "vectors/agent_store.json"
    ((Json.mkObj [("agents", Json.arr agents.toArray), ("scopes", Json.arr scopes.toArray)]).compress
      ++ "\n")
  IO.println s!"vectors: {traces.length} message traces, {agents.length} agent cases, {scopes.length} scope cases"
