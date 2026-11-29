import HappyDesktop.MessageStream

/-!
# What the message model guarantees

The daemon's message is one text block whose text after its `s`-th delta is `p s`; streamed
text only grows (`Grows`). A whole copy at `s` holds `p s` (`cont p s`), and a delta numbered
`f..s` holds the text between `p (f - 1)` and `p s` (`DeltaAt`). Every event that reaches the
client is one the daemon sent (`Honest`), but the transport may drop, repeat and reorder them
arbitrarily: nothing here assumes an order unless a theorem says so.
-/

namespace HappyDesktop.MessageStream

def cont (p : Nat → List Nat) (s : Nat) : Content := [.text (p s)]

def Grows (p : Nat → List Nat) : Prop := ∀ i j, i ≤ j → p i <+: p j

/-- A delta the daemon sent for deltas `f..s`, numbered or, from an older daemon, not. -/
def DeltaAt (p : Nat → List Nat) (d : Delta) (f s : Nat) : Prop :=
  d.block = 0 ∧ 1 ≤ f ∧ f ≤ s ∧ d.offset = (p (f - 1)).length ∧ p s = p (f - 1) ++ d.append ∧
  ((d.seq = some s ∧ ((d.first = none ∧ f = s) ∨ d.first = some f)) ∨
    (d.seq = none ∧ d.first = none))

def HonestDelta (p : Nat → List Nat) (d : Delta) : Prop := ∃ f s, DeltaAt p d f s

/-- An event the daemon sent. A history read holds the message as it was at some `s`, or not
at all. The message's creation holds `p 0`. -/
def Honest (p : Nat → List Nat) : DEv → Prop
  | .ev (.created c) => c = cont p 0
  | .ev (.updated (some s) c) => c = cont p s
  | .ev (.updated none c) => ∃ s, c = cont p s
  | .ev (.part s c) => c = cont p s
  | .ev (.delta d) => HonestDelta p d
  | .ev .deleted => True
  | .ev .finished => True
  | .reread c _ => c = none ∨ ∃ s, c = some (cont p s)

theorem comparable {p : Nat → List Nat} (g : Grows p) (i j : Nat) : p i <+: p j ∨ p j <+: p i := by
  rcases Nat.le_total i j with h | h
  · exact Or.inl (g i j h)
  · exact Or.inr (g j i h)

theorem eq_of_comparable_length {a b : List Nat} (h : a <+: b ∨ b <+: a)
    (hl : a.length = b.length) : a = b := by
  rcases h with h | h
  · exact h.eq_of_length hl
  · exact (h.eq_of_length hl.symm).symm

/-- The heart of "no corrupted text": an honest delta applied to any state the daemon's text
had, by offset and text alone, leaves a state it had, at or after the delta's own `s`. -/
theorem applyDelta_good {p : Nat → List Nat} (g : Grows p) {d : Delta} {f s j : Nat}
    (hd : DeltaAt p d f s) {c : Content} (h : applyDelta (some (cont p j)) d = some c) :
    ∃ j', c = cont p j' ∧ s ≤ j' := by
  obtain ⟨hb, _, hfs, hoff, hseq, _⟩ := hd
  have hcmp := comparable g j (f - 1)
  have hcmps := comparable g j s
  have hlens : (p s).length = d.offset + d.append.length := by rw [hseq, hoff]; simp
  simp only [applyDelta, cont, hb, List.getElem?_cons_zero] at h
  by_cases h1 : (p j).length < d.offset
  · simp [h1] at h
  · simp only [h1, ↓reduceIte] at h
    by_cases h2 : (p j).length = d.offset
    · simp only [h2, ↓reduceIte, List.set_cons_zero, Option.some.injEq] at h
      have : p j = p (f - 1) := eq_of_comparable_length hcmp (by rw [h2, hoff])
      exact ⟨s, by rw [← h, this, cont, hseq], Nat.le_refl _⟩
    · simp only [h2, ↓reduceIte] at h
      by_cases h3 : d.append.length ≤ (p j).length - d.offset
      · simp only [h3, ↓reduceIte] at h
        split at h
        · cases h
          rcases Nat.le_total s j with hsj | hjs
          · exact ⟨j, rfl, hsj⟩
          · have pre := g j s hjs
            have : p j = p s := pre.eq_of_length (by have := pre.length_le; omega)
            exact ⟨s, by rw [this]; rfl, Nat.le_refl _⟩
        · cases h
      · simp only [h3, ↓reduceIte] at h
        split at h
        · rename_i _
          simp only [List.set_cons_zero, Option.some.injEq] at h
          rcases Nat.le_total s j with hsj | hjs
          · have := (g s j hsj).length_le; omega
          · have pre := g j s hjs
            have hoverlap : (p j).length = (p (f - 1)).length + ((p j).length - d.offset) := by
              omega
            have ht : p j = p (f - 1) ++ d.append.take ((p j).length - d.offset) := by
              have e := List.prefix_iff_eq_take.mp pre
              rw [hseq] at e
              have e2 : List.take (p j).length (p (f - 1) ++ d.append) =
                  p (f - 1) ++ d.append.take ((p j).length - d.offset) := by
                conv => lhs; rw [hoverlap]
                exact List.take_length_add_append _
              exact e.trans e2
            refine ⟨s, ?_, Nat.le_refl _⟩
            rw [← h, cont, hseq]
            congr 2
            generalize (p j).length - d.offset = k at ht ⊢
            rw [ht, List.append_assoc, List.take_append_drop]
        · cases h

/-! ## The invariant: every copy is a state the daemon's message had -/

/-- No copy, or one the daemon had. -/
def InP (p : Nat → List Nat) (c : Option Content) : Prop := c = none ∨ ∃ j, c = some (cont p j)

/-- A live stream whose copy the daemon had, holding at least the deltas `applied` names, and
whose held deltas the daemon sent. -/
def GoodLive (p : Nat → List Nat) (l : Live) : Prop :=
  InP p l.msg ∧ (∀ a, l.applied = some a → ∃ j, a ≤ j ∧ l.msg = some (cont p j)) ∧
    ∀ d ∈ l.buffered, HonestDelta p d

def GoodStream (p : Nat → List Nat) : Option Stream → Prop
  | some (.live l) => GoodLive p l
  | some (.settled m _) => InP p m
  | _ => True

/-- The copy shown is the stream's own whenever the stream holds one, and nothing is shown
of a deleted message. -/
def Sync (shown : Option Content) : Option Stream → Prop
  | some (.live l) => l.msg = none ∨ l.msg = shown
  | some (.settled m _) => m = none ∨ m = shown
  | some .deleted => shown = none
  | none => True

def Good (p : Nat → List Nat) (m : Msg) : Prop :=
  InP p m.shown ∧ GoodStream p m.stream ∧ Sync m.shown m.stream

theorem fits_ok {l : Live} {d : Delta} {c : Content} (h : fits l d = .ok c) :
    applyDelta l.msg d = some c := by
  unfold fits at h
  split at h
  · rename_i heq; cases h; exact heq
  · cases h

theorem classify_ok {l : Live} {d : Delta} {c : Content} (h : classify l d = .ok c) :
    applyDelta l.msg d = some c := by
  unfold classify at h
  split at h
  · split at h
    · cases h
    · split at h
      · cases h
      · exact fits_ok h
  · exact fits_ok h

theorem good_unknown (p : Nat → List Nat) : GoodLive p Live.unknown := by
  refine ⟨Or.inl rfl, ?_, ?_⟩ <;> simp [Live.unknown]

theorem withGap_good {p : Nat → List Nat} {l : Live} {d : Delta} (h : GoodLive p l)
    (hd : HonestDelta p d) : GoodLive p (withGap l d) := by
  obtain ⟨h1, h2, h3⟩ := h
  refine ⟨h1, h2, ?_⟩
  intro e he
  simp only [withGap] at he
  have he' := List.mem_of_mem_drop he
  rcases List.mem_append.mp he' with he'' | he''
  · exact h3 e he''
  · simp at he''; rw [he'']; exact hd

theorem release_good {p : Nat → List Nat} (g : Grows p) (l : Live) (q : List Delta)
    (h : GoodLive p l) (hq : ∀ d ∈ q, HonestDelta p d) : GoodLive p (release l q) := by
  induction l, q using release.induct with
  | case1 s => simp only [release]; exact h
  | case2 s d rest hc ih =>
    rw [release, hc]; exact ih h (fun e he => hq e (List.mem_cons_of_mem _ he))
  | case3 s d rest hc ih =>
    rw [release, hc]
    exact ih (withGap_good h (hq d List.mem_cons_self)) (fun e he => hq e (List.mem_cons_of_mem _ he))
  | case4 s d rest c hc ih =>
    rw [release, hc]
    apply ih
    · have ha := classify_ok hc
      obtain ⟨hm, _, hb⟩ := h
      obtain ⟨f, t, hdt⟩ := hq d List.mem_cons_self
      rcases hm with hm | ⟨j, hj⟩
      · rw [hm] at ha; simp [applyDelta] at ha
      · rw [hj] at ha
        obtain ⟨j', hc', hle⟩ := applyDelta_good g hdt ha
        refine ⟨Or.inr ⟨j', by rw [hc']⟩, ?_, by simp⟩
        intro a hsa
        simp only at hsa
        refine ⟨j', ?_, by rw [hc']⟩
        obtain ⟨_, _, _, _, _, hs⟩ := hdt
        rcases hs with ⟨hs, _⟩ | ⟨hs, _⟩
        · rw [hs] at hsa; cases hsa; exact hle
        · rw [hs] at hsa; cases hsa
    · intro e he
      rcases List.mem_append.mp he with he' | he'
      · exact h.2.2 e he'
      · exact hq e (List.mem_cons_of_mem _ he')

theorem wholeCopy_good {p : Nat → List Nat} (g : Grows p) {l : Live} {c : Content}
    {seq : Option Nat} (h : GoodLive p l) (hc : ∃ s, c = cont p s ∧ (seq = none ∨ seq = some s)) :
    GoodLive p (wholeCopy l c seq) := by
  obtain ⟨s, hcs, hseq⟩ := hc
  apply release_good g _ _ _ h.2.2
  refine ⟨Or.inr ⟨s, by rw [hcs]⟩, ?_, by simp⟩
  intro a ha
  simp only at ha
  rcases hseq with hseq | hseq
  · rw [hseq] at ha; cases ha
  · rw [hseq] at ha; cases ha; exact ⟨s, Nat.le_refl _, by rw [hcs]⟩

theorem reduce_good {p : Nat → List Nat} (g : Grows p) {s : Option Stream} {e : Ev}
    (hs : GoodStream p s) (he : Honest p (.ev e)) {n : Stream} (hn : reduce s e = some n) :
    GoodStream p (some n) := by
  cases e with
  | created c =>
    simp only [Honest] at he
    simp only [reduce] at hn
    split at hn <;> (try cases hn) <;>
      exact ⟨Or.inr ⟨0, by rw [he]⟩, fun a ha => by cases ha; exact ⟨0, Nat.le_refl _, by rw [he]⟩, by simp⟩
  | deleted => simp only [reduce] at hn; cases hn; trivial
  | finished =>
    simp only [reduce] at hn
    split at hn
    · cases hn; exact Or.inl rfl
    · cases hn; exact hs.1
    · cases hn
  | updated seq c =>
    have hc : ∃ t, c = cont p t ∧ (seq = none ∨ seq = some t) := by
      cases seq with
      | none => obtain ⟨t, ht⟩ := he; exact ⟨t, ht, Or.inl rfl⟩
      | some t => exact ⟨t, he, Or.inr rfl⟩
    simp only [reduce] at hn
    split at hn
    · cases hn
    · cases hn; obtain ⟨t, ht, _⟩ := hc; exact Or.inr ⟨t, by rw [ht]⟩
    · cases hn; exact wholeCopy_good g hs hc
    · cases hn; exact wholeCopy_good g (good_unknown p) hc
  | part t c =>
    simp only [Honest] at he
    simp only [reduce] at hn
    split at hn
    · split at hn
      · cases hn; exact wholeCopy_good g hs ⟨t, he, Or.inr rfl⟩
      · cases hn
    · cases hn; exact wholeCopy_good g (good_unknown p) ⟨t, he, Or.inr rfl⟩
    · cases hn
  | delta d =>
    simp only [Honest] at he
    simp only [reduce] at hn
    split at hn
    · split at hn
      · cases hn
      · cases hn; exact release_good g _ _ hs (by simpa using he)
    · cases hn; exact release_good g _ _ (good_unknown p) (by simpa using he)
    · cases hn

theorem live_applied_none {p : Nat → List Nat} {l : Live} (h : GoodLive p l) (hm : l.msg = none) :
    l.applied = none := by
  cases ha : l.applied with
  | none => rfl
  | some a => obtain ⟨j, _, hj⟩ := h.2.1 a ha; rw [hm] at hj; cases hj

theorem streamOf_good {p : Nat → List Nat} {f : Followed}
    (h : InP p f.shown ∧ GoodStream p f.stream ∧ Sync f.shown f.stream) (rf : Bool) :
    GoodStream p (streamOf f rf) := by
  obtain ⟨hshown, hs, hsync⟩ := h
  unfold streamOf
  cases hst : f.stream with
  | none =>
    cases hsh : f.shown with
    | none => trivial
    | some c =>
      rw [hsh] at hshown
      rcases hshown with hn | ⟨j, hj⟩
      · cases hn
      · cases hj
        cases rf
        · exact ⟨Or.inr ⟨j, rfl⟩, fun a ha => (by cases ha), by simp⟩
        · exact Or.inr ⟨j, rfl⟩
  | some st =>
    rw [hst] at hs hsync
    cases st with
    | deleted => trivial
    | live l =>
      simp only
      split
      · exact hs
      · rename_i hc
        have hm : l.msg = none := by
          rcases hsync with h' | h'
          · exact h'
          · exact absurd (Or.inr h') hc
        refine ⟨hshown, ?_, hs.2.2⟩
        intro a ha
        simp only at ha
        rw [live_applied_none hs hm] at ha; cases ha
    | settled mm d =>
      simp only
      split
      · exact hs
      · exact hshown

theorem inP_or {p : Nat → List Nat} {a b : Option Content} (ha : InP p a) (hb : InP p b) :
    InP p (a <|> b) := by
  cases a with
  | none => simpa using hb
  | some x => simpa using ha

theorem goodStream_msg {p : Nat → List Nat} {n : Stream} (h : GoodStream p (some n)) :
    InP p n.msg := by
  cases n with
  | live l => exact h.1
  | settled m d => exact h
  | deleted => exact Or.inl rfl

theorem followWith_good {p : Nat → List Nat} (g : Grows p) {f : Followed}
    (h : InP p f.shown ∧ GoodStream p f.stream ∧ Sync f.shown f.stream) {s : Option Stream}
    (hs : GoodStream p s) (hs' : ∀ c, reduce s (.created c) = none → f.shown = none →
      Sync (some c) s)
    {e : Ev} (he : Honest p (.ev e)) (hc : e.isCreated → f.shown = none) :
    InP p (followWith f s e).shown ∧ GoodStream p (followWith f s e).stream ∧
      Sync (followWith f s e).shown (followWith f s e).stream := by
  unfold followWith
  cases hr : reduce s e with
  | none =>
    simp only
    cases e with
    | created c =>
      simp only [Honest] at he
      exact ⟨Or.inr ⟨0, by rw [he]⟩, hs, hs' c hr (hc rfl)⟩
    | _ => exact h
  | some n =>
    have hgn := reduce_good g hs he hr
    cases n with
    | deleted => exact ⟨Or.inl rfl, trivial, rfl⟩
    | live l =>
      refine ⟨inP_or (goodStream_msg hgn) h.1, hgn, ?_⟩
      simp only [Sync, Stream.msg]
      cases l.msg <;> simp
    | settled mm d =>
      refine ⟨inP_or (goodStream_msg hgn) h.1, hgn, ?_⟩
      simp only [Sync, Stream.msg]
      cases mm <;> simp

theorem follow_good {p : Nat → List Nat} (g : Grows p) {m : Msg} (h : Good p m) {e : Ev}
    (he : Honest p (.ev e)) :
    Good p ⟨(follow ⟨m.shown, m.stream⟩ m.runFinished e).shown,
      (follow ⟨m.shown, m.stream⟩ m.runFinished e).stream, m.runFinished⟩ := by
  unfold follow
  split
  · exact h
  · rename_i hguard
    have hc : e.isCreated → m.shown = none := by
      intro hce
      cases hsh : m.shown with
      | none => rfl
      | some x => simp [hce, hsh] at hguard
    have hf : InP p (⟨m.shown, m.stream⟩ : Followed).shown ∧
        GoodStream p (⟨m.shown, m.stream⟩ : Followed).stream ∧
        Sync (⟨m.shown, m.stream⟩ : Followed).shown (⟨m.shown, m.stream⟩ : Followed).stream := h
    refine followWith_good g hf (streamOf_good hf m.runFinished) ?_ he hc
    -- A creation the stream answers with itself found one that holds no copy.
    intro c hr hshown
    obtain ⟨_, _, hsync⟩ := h
    simp only at hshown
    unfold streamOf at hr ⊢
    simp only [hshown] at hr hsync ⊢
    cases hst : m.stream with
    | none => rw [hst] at hr; simp [reduce] at hr
    | some st =>
      rw [hst] at hsync hr
      cases st with
      | deleted => simp [reduce] at hr
      | live l =>
        simp only [Sync] at hsync
        simp only [true_or, ↓reduceIte, Sync]
        rcases hsync with hm | hm <;> exact Or.inl hm
      | settled mm d =>
        simp only [Sync] at hsync
        simp only [true_or, ↓reduceIte, Sync]
        rcases hsync with hm | hm <;> exact Or.inl hm

theorem step_good {p : Nat → List Nat} (g : Grows p) {m : Msg} (h : Good p m) {e : DEv}
    (he : Honest p e) : Good p (step m e) := by
  cases e with
  | ev e =>
    cases e with
    | finished =>
      simp only [step, settle]
      split
      · rename_i l _ hst
        obtain ⟨hsh, hs, hsync⟩ := h
        rw [hst] at hs hsync
        exact ⟨hsh, hs.1, hsync⟩
      · exact h
    | created c => exact follow_good g h he
    | updated seq c => exact follow_good g h he
    | part t c => exact follow_good g h he
    | delta d => exact follow_good g h he
    | deleted => exact follow_good g h he
  | reread c rf =>
    simp only [step]
    refine ⟨he, ?_, ?_⟩
    · split <;> trivial
    · split
      · rename_i hc; exact hc.1
      · trivial

theorem good_init (p : Nat → List Nat) : Good p Msg.init := ⟨Or.inl rfl, trivial, trivial⟩

theorem run_good {p : Nat → List Nat} (g : Grows p) (evs : List DEv) (m : Msg) (h : Good p m)
    (he : ∀ e ∈ evs, Honest p e) : Good p (run m evs) := by
  induction evs generalizing m with
  | nil => exact h
  | cons e rest ih =>
    exact ih _ (step_good g h (he e List.mem_cons_self)) (fun x hx => he x (List.mem_cons_of_mem _ hx))

/-- **(b) No corrupted text.** Whatever the transport dropped, repeated or reordered, the copy a
session shows of a message is, after every event, one the daemon's message actually had, or
nothing. A delta that does not continue the copy never splices text into it: it waits behind
the gap for a whole copy. -/
theorem no_corrupted_text {p : Nat → List Nat} (g : Grows p) (evs : List DEv)
    (he : ∀ e ∈ evs, Honest p e) (k : Nat) :
    (run Msg.init (evs.take k)).shown = none ∨
      ∃ j, (run Msg.init (evs.take k)).shown = some (cont p j) :=
  (run_good g _ _ (good_init p) (fun e hx => he e (List.mem_of_mem_take hx))).1

end HappyDesktop.MessageStream
