/-!
# Where the update feed resumes

The model of the cursor `connectHappyAgent.ts`'s `runUpdates` keeps. Each attempt opens the
feed after the cursor held (none: from the head). The server answers with a gap (a hello with
`gap: true`, or `409 cursor_unavailable`), or with the events after it, of which the connection
receives some prefix before the stream drops. A gap is answered with a resync, whose snapshot
names a cursor of its own.

Cursors are compared only within one unbroken stream. After a gap the server's cursors may
come from another journal (a restarted process, a cutover to another store) and sort below the
one held, so the cursor a resync adopts is chosen by a rule: the desktop's `adopt` takes the
snapshot's, `maxRule` keeps whichever sorts higher, as the desktop did before.
-/

namespace HappyDesktop.Feed

/-- What the server answers a feed opened after a cursor. -/
inductive Answer where
  | gap
  | live (events : List Nat)
  deriving DecidableEq, Repr

/-- One store, as long as it is not replaced: the snapshot cursor a resync reads, and its answer
to a feed opened after each cursor. -/
structure Server where
  head : Nat
  answer : Option Nat → Answer

/-- What the server promises: it resumes from its own snapshot cursor, from the head, and from
every cursor it delivered. -/
structure Server.Honest (s : Server) : Prop where
  head : s.answer (some s.head) ≠ .gap
  fresh : s.answer none ≠ .gap
  delivered : ∀ c evs, s.answer c = .live evs → ∀ e ∈ evs, s.answer (some e) ≠ .gap

/-- The cursor a resync leaves, from the one held and the snapshot's. -/
abbrev Rule := Option Nat → Nat → Nat

/-- The desktop: `cursor = bootstrap.cursor`. -/
def adopt : Rule := fun _ snapshot => snapshot

/-- What the desktop did before: never move the cursor back. -/
def maxRule : Rule
  | none, snapshot => snapshot
  | some held, snapshot => max held snapshot

inductive Outcome where
  | gapped
  | followed
  deriving DecidableEq, Repr

/-- One attempt: a gap resyncs and adopts by `r`; a stream that delivers `k` events before it
drops leaves the cursor at the last of them (`cursor = update.cursor`). -/
def attempt (r : Rule) (s : Server) (c : Option Nat) (k : Nat) : Outcome × Option Nat :=
  match s.answer c with
  | .gap => (.gapped, some (r c s.head))
  | .live evs => (.followed, (evs.take k).getLast? <|> c)

/-- Attempts against one server, the `i`-th stream dropping after `cuts[i]` events. -/
def attempts (r : Rule) (s : Server) : Option Nat → List Nat → List Outcome
  | _, [] => []
  | c, k :: ks =>
    let a := attempt r s c k
    a.1 :: attempts r s a.2 ks

/-- **(f), first half.** After a gap and the resync it starts, the next feed opens after the
server's own snapshot cursor, whatever the cursor held, and however it sorts against it. -/
theorem gap_resumes_from_server (s : Server) (c : Option Nat) (k : Nat)
    (h : (attempt adopt s c k).1 = .gapped) : (attempt adopt s c k).2 = some s.head := by
  unfold attempt at h ⊢
  split <;> simp_all [adopt]

/-- A cursor the server resumes from is one it still resumes from after any attempt. -/
theorem attempt_resumable {s : Server} (hs : s.Honest) {c : Option Nat} (hc : s.answer c ≠ .gap)
    (k : Nat) : s.answer (attempt adopt s c k).2 ≠ .gap := by
  unfold attempt
  cases ha : s.answer c with
  | gap => exact absurd ha hc
  | live evs =>
    simp only
    cases hl : (evs.take k).getLast? with
    | none => simpa using hc
    | some e =>
      simpa using hs.delivered c evs ha e (List.mem_of_mem_take (List.mem_of_getLast? hl))

theorem attempt_after_gap {s : Server} (hs : s.Honest) (c : Option Nat) (k : Nat) :
    s.answer (attempt adopt s c k).2 ≠ .gap := by
  by_cases hc : s.answer c = .gap
  · simp only [attempt, hc, adopt]; exact hs.head
  · exact attempt_resumable hs hc k

/-- **(f) No infinite gap loop.** Against a server that resumes its own cursors, a gap is
answered once: however many attempts follow, and wherever each stream drops, at most the first
one meets a gap. A gap again means the store changed. -/
theorem no_gap_loop {s : Server} (hs : s.Honest) (c : Option Nat) (cuts : List Nat) :
    (attempts adopt s c cuts).count .gapped ≤ 1 := by
  have later : ∀ c', s.answer c' ≠ .gap → ∀ ks, (attempts adopt s c' ks).count .gapped = 0 := by
    intro c' hc' ks
    induction ks generalizing c' with
    | nil => rfl
    | cons k ks ih =>
      simp only [attempts]
      have h1 : (attempt adopt s c' k).1 = .followed := by
        unfold attempt; cases ha : s.answer c' with
        | gap => exact absurd ha hc'
        | live _ => rfl
      rw [List.count_cons, h1, ih _ (attempt_resumable hs hc' k)]
      decide
  cases cuts with
  | nil => simp [attempts]
  | cons k ks =>
    simp only [attempts]
    rw [List.count_cons, later _ (attempt_after_gap hs c k) ks]
    cases (attempt adopt s c k).1 <;> decide

/-- **The loop the desktop had.** A quiet store, after a cutover, hands out a head that sorts
below the cursor held from the store before (`00000000-0000-7000-8000-000000000000` below any
real UUIDv7). Keeping the higher cursor reopens after one the store never issued: every
attempt, forever, meets a gap. -/
theorem max_rule_loops (held : Nat) (cuts : List Nat) :
    let s : Server := ⟨0, fun c => if c = none ∨ c = some 0 then .live [] else .gap⟩
    0 < held → attempts maxRule s (some held) cuts = cuts.map fun _ => .gapped := by
  intro s hheld
  induction cuts with
  | nil => rfl
  | cons k ks ih =>
    have h1 : attempt maxRule s (some held) k = (.gapped, some held) := by
      have : held ≠ 0 := by omega
      simp [attempt, s, maxRule, this]
    simp only [attempts, h1, ih, List.map_cons]

/-- That server is honest: the loop is the client's alone. -/
theorem max_rule_server_honest :
    (⟨0, fun c => if c = none ∨ c = some 0 then .live [] else .gap⟩ : Server).Honest where
  head := by simp
  fresh := by simp
  delivered := by
    intro c evs h e he
    simp only at h
    split at h
    · cases h; cases he
    · cases h

/-! ## Replaying what a resync buffered

While a resync reads its snapshot, the feed's events wait in a buffer. Once the snapshot lands at
cursor `b`, the buffer is replayed past it: an event at or before the last one replayed (`b` at
first) is already applied and skipped. These cursors all come from one unbroken stream. -/

/-- The resync's replay loop (`replayed = bootstrap.cursor`). -/
def replay : Nat → List Nat → List Nat
  | _, [] => []
  | b, e :: rest => if e ≤ b then replay b rest else e :: replay e rest

theorem replay_above (b : Nat) (buf : List Nat) : ∀ e ∈ replay b buf, b < e := by
  induction buf generalizing b with
  | nil => simp [replay]
  | cons x rest ih =>
    intro e he
    simp only [replay] at he
    split at he
    · exact ih b e he
    · rename_i hx
      rcases List.mem_cons.mp he with rfl | he'
      · omega
      · have := ih x e he'; omega

/-- Nothing replayed is applied twice, nor at or before the snapshot: the replay is strictly
increasing, above the snapshot's cursor, and drawn from the buffer in its order. -/
theorem replay_once (b : Nat) (buf : List Nat) :
    (replay b buf).Pairwise (· < ·) ∧ (∀ e ∈ replay b buf, b < e) ∧ (replay b buf).Sublist buf := by
  induction buf generalizing b with
  | nil => simp [replay]
  | cons x rest ih =>
    simp only [replay]
    split
    · obtain ⟨h1, h2, h3⟩ := ih b
      exact ⟨h1, h2, h3.cons x⟩
    · obtain ⟨h1, _, h3⟩ := ih x
      refine ⟨List.pairwise_cons.mpr ⟨replay_above x rest, h1⟩, ?_, h3.cons_cons x⟩
      rename_i hx
      intro e he
      rcases List.mem_cons.mp he with rfl | he'
      · omega
      · have := replay_above x rest e he'; omega

/-- And nothing the snapshot missed is skipped: of a buffer in the stream's order, every event
past the snapshot's cursor is replayed. -/
theorem replay_complete (b : Nat) (buf : List Nat) (h : buf.Pairwise (· < ·)) :
    replay b buf = buf.filter (b < ·) := by
  induction buf generalizing b with
  | nil => rfl
  | cons x rest ih =>
    obtain ⟨hx, hrest⟩ := List.pairwise_cons.mp h
    simp only [replay, List.filter_cons]
    by_cases hb : x ≤ b
    · have : ¬ b < x := by omega
      simp [hb, this, ih b hrest]
    · have : b < x := by omega
      simp only [hb, ↓reduceIte, this, decide_true]
      rw [ih x hrest]
      congr 1
      apply List.filter_congr
      intro e he
      have := hx e he
      simp; omega

end HappyDesktop.Feed
