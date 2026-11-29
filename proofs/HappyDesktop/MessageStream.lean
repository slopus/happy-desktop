/-!
# One agent message as a desktop session follows it

The model of `packages/happy-desktop-state/src/happyAgentConnection/agentMessageFollow.ts` and
of what it calls in `@slopus/happy-agent-client`: `applyMessageDelta` (`applyDelta`),
`reduceMessageStream` (`reduce`), and the connection's per-message steps (`step`). Text is a
list of UTF-16 code units. A message's content is a list of blocks; `text` stands for both text
and reasoning blocks, `other` for every block a delta cannot grow.

The vectors in `vectors/message_stream.json` are traces of `step`, replayed against the
TypeScript in `agentMessageFollow.vectors.test.ts`.
-/

namespace HappyDesktop.MessageStream

inductive Block where
  | text (t : List Nat)
  | other (tag : Nat)
  deriving DecidableEq, Repr, Inhabited

abbrev Content := List Block

/-- `message.delta`: `first` is `firstSeq`, absent when it equals `seq`; `seq` is absent on
daemons that do not number deltas. -/
structure Delta where
  block : Nat
  offset : Nat
  append : List Nat
  first : Option Nat
  seq : Option Nat
  deriving DecidableEq, Repr, Inhabited

/-- `applyMessageDelta`: the content after the delta when it applies or is already present
(`applied` or `replayed`), `none` when the message must be reconciled. -/
def applyDelta (m : Option Content) (d : Delta) : Option Content :=
  match m with
  | none => none
  | some c =>
    match c[d.block]? with
    | some (.text t) =>
      if t.length < d.offset then none
      else if t.length = d.offset then some (c.set d.block (.text (t ++ d.append)))
      else
        let overlap := t.length - d.offset
        if d.append.length ≤ overlap then
          if (t.drop d.offset).take d.append.length = d.append then some c else none
        else if d.append.take overlap = t.drop d.offset then
          some (c.set d.block (.text (t ++ d.append.drop overlap)))
        else none
    | _ => none

/-- A live stream: the copy, the `seq` of the last delta it holds (`applied`), whether a delta
failed to apply since the last whole copy (`dirtySince ≠ null`), and the deltas held behind
that gap, oldest first. -/
structure Live where
  msg : Option Content
  applied : Option Nat
  dirty : Bool
  buffered : List Delta
  deriving DecidableEq, Repr, Inhabited

/-- `MessageStream`. -/
inductive Stream where
  | live (l : Live)
  | settled (msg : Option Content) (dirty : Bool)
  | deleted
  deriving DecidableEq, Repr, Inhabited

/-- `MESSAGE_STREAM_BUFFER_LIMIT`. -/
def bufferLimit : Nat := 512

/-- `UNKNOWN`. -/
def Live.unknown : Live := ⟨none, none, false, []⟩

/-- What a delta does to a live stream: a duplicate, a gap, or the content it leaves. -/
inductive Class where
  | dup
  | gap
  | ok (c : Content)
  deriving DecidableEq, Repr

/-- A delta applied by its offset and text: the content it leaves, or a gap. -/
def fits (s : Live) (d : Delta) : Class :=
  match applyDelta s.msg d with
  | some c => .ok c
  | none => .gap

/-- The decision `withDelta` makes: by `seq` when both the copy and the delta have one, by
offset and text otherwise. -/
def classify (s : Live) (d : Delta) : Class :=
  match s.applied, d.seq with
  | some a, some last =>
    if last ≤ a then .dup else if a + 1 < d.first.getD last then .gap else fits s d
  | _, _ => fits s d

/-- `withGap`: hold the delta, keeping the newest `bufferLimit`, and mark the copy dirty. -/
def withGap (s : Live) (d : Delta) : Live :=
  let held := s.buffered ++ [d]
  { s with buffered := held.drop (held.length - bufferLimit), dirty := true }

theorem withGap_length (s : Live) (d : Delta) :
    (withGap s d).buffered.length ≤ s.buffered.length + 1 := by
  simp [withGap]

/-- `withDelta`, and the loop of `withWholeCopy`, as one work list: `release s q` applies the
deltas of `q` in order. A delta that applies leaves a clean copy, and the deltas held behind the
gap it mended are tried again before the rest of `q`, as `withDelta`'s nested loop does. -/
def release (s : Live) (q : List Delta) : Live :=
  match q with
  | [] => s
  | d :: rest =>
    match classify s d with
    | .dup => release s rest
    | .gap => release (withGap s d) rest
    | .ok c => release ⟨some c, d.seq, false, []⟩ (s.buffered ++ rest)
termination_by (s.buffered.length + q.length, q.length)
decreasing_by
  · exact Prod.Lex.left _ _ (by simp)
  · have h := withGap_length s d
    rcases Nat.lt_or_ge ((withGap s d).buffered.length) (s.buffered.length + 1) with hl | hl
    · exact Prod.Lex.left _ _ (by simp; omega)
    · have : (withGap s d).buffered.length + rest.length =
          s.buffered.length + (d :: rest).length := by simp; omega
      rw [this]; exact Prod.Lex.right _ (by simp)
  · exact Prod.Lex.left _ _ (by simp)

/-- `withWholeCopy`. -/
def wholeCopy (l : Live) (c : Content) (seq : Option Nat) : Live :=
  release ⟨some c, seq, false, []⟩ l.buffered

/-- Whether `message.partial` at `s` replaces a live copy. -/
def accepts (l : Live) (s : Nat) : Bool :=
  match l.applied with
  | none => true
  | some a => decide (a < s) || (l.dirty && decide (a ≤ s))

/-- `MessageStreamEvent`. -/
inductive Ev where
  | created (c : Content)
  | updated (seq : Option Nat) (c : Content)
  | part (seq : Nat) (c : Content)
  | delta (d : Delta)
  | deleted
  | finished
  deriving DecidableEq, Repr, Inhabited

/-- `reduceMessageStream`; `none` when it returns the very stream it was given. -/
def reduce (s : Option Stream) : Ev → Option Stream
  | .created c =>
    match s with
    | none | some .deleted => some (.live ⟨some c, some 0, false, []⟩)
    | some _ => none
  | .deleted => some .deleted
  | .finished =>
    match s with
    | none => some (.settled none false)
    | some (.live l) => some (.settled l.msg l.dirty)
    | some _ => none
  | .updated seq c =>
    match s with
    | some .deleted => none
    | some (.settled _ _) => some (.settled (some c) false)
    | some (.live l) => some (.live (wholeCopy l c seq))
    | none => some (.live (wholeCopy .unknown c seq))
  | .part seq c =>
    match s with
    | some (.live l) => if accepts l seq then some (.live (wholeCopy l c (some seq))) else none
    | none => some (.live (wholeCopy .unknown c (some seq)))
    | some _ => none
  | .delta d =>
    match s with
    | some (.live l) =>
      match classify l d with
      | .dup => none
      | _ => some (.live (release l [d]))
    | none => some (.live (release .unknown [d]))
    | some _ => none

def Stream.msg : Stream → Option Content
  | .live l => l.msg
  | .settled m _ => m
  | .deleted => none

/-- `AgentMessageFollowed`. -/
structure Followed where
  shown : Option Content
  stream : Option Stream
  deriving DecidableEq, Repr, Inhabited

/-- `agentMessageStream`: the stream, counting on from the copy shown, or begun from it. -/
def streamOf (f : Followed) (runFinished : Bool) : Option Stream :=
  match f.stream with
  | some .deleted => some .deleted
  | some (.live l) =>
    if f.shown = none ∨ l.msg = f.shown then some (.live l) else some (.live { l with msg := f.shown })
  | some (.settled m d) =>
    if f.shown = none ∨ m = f.shown then some (.settled m d) else some (.settled f.shown d)
  | none =>
    match f.shown with
    | none => none
    | some c => if runFinished then some (.settled (some c) false) else some (.live ⟨some c, none, false, []⟩)

def Ev.isCreated : Ev → Bool
  | .created _ => true
  | _ => false

/-- What `agentMessageFollow` leaves once `reduceMessageStream` has answered `s` with `r`. -/
def followWith (f : Followed) (s : Option Stream) (ev : Ev) : Followed :=
  match reduce s ev with
  | none =>
    match ev with
    | .created c => { shown := some c, stream := s }
    | _ => f
  | some .deleted => { shown := none, stream := some .deleted }
  | some n => { shown := n.msg <|> f.shown, stream := some n }

/-- `agentMessageFollow`: a replayed creation never replaces a copy already shown. -/
def follow (f : Followed) (runFinished : Bool) (ev : Ev) : Followed :=
  if ev.isCreated && f.shown.isSome then f else followWith f (streamOf f runFinished) ev

/-- `agentMessageSettle`. -/
def settle (f : Followed) : Followed :=
  match f.shown, f.stream with
  | some _, some (.live l) => { f with stream := some (.settled l.msg l.dirty) }
  | _, _ => f

/-- What a session holds of one agent message, and whether the run of the copy shown ended. -/
structure Msg where
  shown : Option Content
  stream : Option Stream
  runFinished : Bool
  deriving DecidableEq, Repr, Inhabited

def Msg.init : Msg := ⟨none, none, false⟩

/-- What reaches the message: a stream event, or a history read that shows `c` (`none` when the
read does not hold the message) from a run that has ended or not. -/
inductive DEv where
  | ev (e : Ev)
  | reread (c : Option Content) (runFinished : Bool)
  deriving DecidableEq, Repr, Inhabited

/-- The connection's step: `run.finished` settles the stream, a read shows its copy and keeps
only a deletion it does not contradict (`agentMessageStreamsAfterRead`), and every other event
is followed. -/
def step (m : Msg) : DEv → Msg
  | .ev .finished =>
    let f := settle ⟨m.shown, m.stream⟩
    ⟨f.shown, f.stream, true⟩
  | .ev e =>
    let f := follow ⟨m.shown, m.stream⟩ m.runFinished e
    ⟨f.shown, f.stream, m.runFinished⟩
  | .reread c rf =>
    ⟨c, if c = none ∧ m.stream = some .deleted then some .deleted else none, rf⟩

def run (m : Msg) (evs : List DEv) : Msg := evs.foldl step m

/-- `messageStreamRereadDue` once the grace has passed: a dirty copy is read from history. -/
def rereadDue (m : Msg) : Bool :=
  match m.stream with
  | some (.live l) => l.dirty
  | some (.settled _ d) => d
  | _ => false

end HappyDesktop.MessageStream
