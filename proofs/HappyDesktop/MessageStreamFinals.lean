import HappyDesktop.MessageStreamProofs

/-!
# Order, deletion, gaps and finals

What the message model guarantees beyond "no corrupted text": numbered events never move a copy
back (`applied_monotone`, `stale_step_ignored`), a deletion holds until the message is created
again (`deleted_stays`), a gap is read from history (`gap_reread_due`), and a final copy, from
`message.updated` or a history read of an ended run, is what the session shows from then on,
whatever stale events still arrive (`final_converges`, `reread_converges`).
-/

namespace HappyDesktop.MessageStream

/-! ## Monotonicity -/

theorem classify_ok_seq {l : Live} {d : Delta} {c : Content} {a last : Nat}
    (h : classify l d = .ok c) (ha : l.applied = some a) (hl : d.seq = some last) : a < last := by
  unfold classify at h
  rw [ha, hl] at h
  simp only at h
  split at h
  · cases h
  · omega

theorem release_buffered {Q : Delta → Prop} (s : Live) (q : List Delta)
    (hs : ∀ d ∈ s.buffered, Q d) (hq : ∀ d ∈ q, Q d) : ∀ d ∈ (release s q).buffered, Q d := by
  induction s, q using release.induct with
  | case1 s => simpa [release] using hs
  | case2 s d rest hc ih =>
    rw [release, hc]; exact ih hs (fun e he => hq e (List.mem_cons_of_mem _ he))
  | case3 s d rest hc ih =>
    rw [release, hc]
    refine ih ?_ (fun e he => hq e (List.mem_cons_of_mem _ he))
    intro e he
    simp only [withGap] at he
    rcases List.mem_append.mp (List.mem_of_mem_drop he) with he' | he'
    · exact hs e he'
    · simp at he'; rw [he']; exact hq d List.mem_cons_self
  | case4 s d rest c hc ih =>
    rw [release, hc]
    refine ih (by simp) ?_
    intro e he
    rcases List.mem_append.mp he with he' | he'
    · exact hs e he'
    · exact hq e (List.mem_cons_of_mem _ he')

/-- Every delta numbered, as every daemon this desktop supports sends them. -/
def Numbered (d : Delta) : Prop := d.seq.isSome

theorem release_applied_mono (s : Live) (q : List Delta) (hs : ∀ d ∈ s.buffered, Numbered d)
    (hq : ∀ d ∈ q, Numbered d) {a : Nat} (ha : s.applied = some a) :
    ∃ a', (release s q).applied = some a' ∧ a ≤ a' := by
  induction s, q using release.induct generalizing a with
  | case1 s => exact ⟨a, by simpa [release] using ha, Nat.le_refl _⟩
  | case2 s d rest hc ih =>
    rw [release, hc]; exact ih hs (fun e he => hq e (List.mem_cons_of_mem _ he)) ha
  | case3 s d rest hc ih =>
    rw [release, hc]
    refine ih ?_ (fun e he => hq e (List.mem_cons_of_mem _ he)) (by simpa [withGap] using ha)
    intro e he
    simp only [withGap] at he
    rcases List.mem_append.mp (List.mem_of_mem_drop he) with he' | he'
    · exact hs e he'
    · simp at he'; rw [he']; exact hq d List.mem_cons_self
  | case4 s d rest c hc ih =>
    rw [release, hc]
    have hn := hq d List.mem_cons_self
    simp only [Numbered] at hn
    obtain ⟨last, hl⟩ := Option.isSome_iff_exists.mp hn
    have hlt := classify_ok_seq hc ha hl
    obtain ⟨a', h1, h2⟩ := ih (by simp) (fun e he => by
      rcases List.mem_append.mp he with he' | he'
      · exact hs e he'
      · exact hq e (List.mem_cons_of_mem _ he')) (a := last) (by simpa using hl)
    exact ⟨a', h1, by omega⟩

/-- **(c) Monotonicity.** A numbered delta or a partial never moves a live copy back: the last
delta it holds only grows. Only `message.updated`, the daemon's own word on the message, and a
history read replace a copy regardless of order. -/
theorem applied_monotone {l l' : Live} {a : Nat} (hb : ∀ d ∈ l.buffered, Numbered d)
    (ha : l.applied = some a) {e : Ev}
    (he : (∃ d, e = .delta d ∧ Numbered d) ∨ ∃ s c, e = .part s c)
    (hr : reduce (some (.live l)) e = some (.live l')) : ∃ a', l'.applied = some a' ∧ a ≤ a' := by
  rcases he with ⟨d, rfl, hd⟩ | ⟨s, c, rfl⟩
  · simp only [reduce] at hr
    split at hr
    · cases hr
    · cases hr
      exact release_applied_mono l [d] hb (by simpa using hd) ha
  · simp only [reduce] at hr
    split at hr
    · rename_i hacc
      cases hr
      simp only [accepts, ha] at hacc
      refine release_applied_mono _ _ (by simp) hb (a := s) rfl |>.imp fun a' h => ⟨h.1, ?_⟩
      have := h.2
      simp at hacc
      omega
    · cases hr

/-- A stale numbered event: a delta the copy already holds, or a partial older than it (or as
old, unless a gap made the copy dirty). -/
def StaleFor (l : Live) : Ev → Prop
  | .delta d => ∃ a s, l.applied = some a ∧ d.seq = some s ∧ s ≤ a
  | .part s _ => ∃ a, l.applied = some a ∧ (s < a ∨ (s = a ∧ l.dirty = false))
  | _ => False

theorem reduce_stale {l : Live} {e : Ev} (h : StaleFor l e) : reduce (some (.live l)) e = none := by
  cases e with
  | delta d =>
    obtain ⟨a, s, ha, hs, hle⟩ := h
    simp [reduce, classify, ha, hs, hle]
  | part s c =>
    obtain ⟨a, ha, hs⟩ := h
    have : accepts l s = false := by
      simp only [accepts, ha]
      rcases hs with hs | ⟨rfl, hd⟩
      · simp; omega
      · simp [hd]
    simp [reduce, this]
  | _ => cases h

/-- A stale delta or partial reaching a session leaves everything it holds exactly as it was. -/
theorem stale_step_ignored {p : Nat → List Nat} {m : Msg} (h : Good p m) {l : Live}
    (hl : m.stream = some (.live l)) {e : Ev} (he : StaleFor l e) : step m (.ev e) = m := by
  obtain ⟨_, hs, hsync⟩ := h
  rw [hl] at hs hsync
  have happ : ∃ a, l.applied = some a := by
    cases e with
    | delta d => obtain ⟨a, _, ha, _⟩ := he; exact ⟨a, ha⟩
    | part s c => obtain ⟨a, ha, _⟩ := he; exact ⟨a, ha⟩
    | _ => cases he
  obtain ⟨a, ha⟩ := happ
  obtain ⟨j, _, hmj⟩ := hs.2.1 a ha
  have hsh : m.shown = l.msg := by
    rcases hsync with h' | h'
    · rw [h'] at hmj; cases hmj
    · exact h'.symm
  have hof : streamOf ⟨m.shown, m.stream⟩ m.runFinished = some (.live l) := by
    simp [streamOf, hl, hsh]
  have hfw : follow ⟨m.shown, m.stream⟩ m.runFinished e = ⟨m.shown, m.stream⟩ := by
    have hnc : e.isCreated = false := by cases e <;> first | rfl | cases he
    simp only [follow, hnc, Bool.false_and, Bool.false_eq_true, ↓reduceIte, hof, followWith,
      reduce_stale he]
    cases e <;> first | rfl | cases he
  cases e with
  | delta d => simp only [step, hfw]
  | part s c => simp only [step, hfw]
  | _ => cases he

/-! ## Deletion -/

/-- An event that does not bring a deleted message back: anything but its creation, or a history
read that holds it. -/
def Revives : DEv → Prop
  | .ev (.created _) => True
  | .reread (some _) _ => True
  | _ => False

/-- **(d) Deletion.** Once a message is deleted, nothing is shown of it, and no late copy,
partial or delta brings it back, until it is created again or a history read holds it. -/
theorem deleted_stays {m : Msg} (hs : m.stream = some .deleted) (hn : m.shown = none) {e : DEv}
    (he : ¬ Revives e) : (step m e).stream = some .deleted ∧ (step m e).shown = none := by
  cases e with
  | reread c rf =>
    cases c with
    | none => simp [step, hs]
    | some _ => exact absurd trivial he
  | ev e =>
    cases e with
    | created c => exact absurd trivial he
    | finished => simp [step, settle, hs, hn]
    | deleted => simp [step, follow, followWith, reduce, Ev.isCreated]
    | updated seq c => simp [step, follow, followWith, streamOf, reduce, Ev.isCreated, hs, hn]
    | part s c => simp [step, follow, followWith, streamOf, reduce, Ev.isCreated, hs, hn]
    | delta d => simp [step, follow, followWith, streamOf, reduce, Ev.isCreated, hs, hn]

theorem deleted_run {m : Msg} (hs : m.stream = some .deleted) (hn : m.shown = none)
    (evs : List DEv) (he : ∀ e ∈ evs, ¬ Revives e) :
    (run m evs).stream = some .deleted ∧ (run m evs).shown = none := by
  induction evs generalizing m with
  | nil => exact ⟨hs, hn⟩
  | cons e rest ih =>
    have h1 := deleted_stays hs hn (he e List.mem_cons_self)
    exact ih h1.1 h1.2 (fun x hx => he x (List.mem_cons_of_mem _ hx))

/-! ## Gaps -/

/-- A numbered delta that skips one the copy has not seen marks it dirty, so the connection
reads the message from history once the grace passes; the run's end keeps that debt. -/
theorem gap_reread_due {l : Live} {d : Delta} {a s : Nat} (ha : l.applied = some a)
    (hs : d.seq = some s) (hfs : d.first.getD s ≤ s) (hgap : a + 1 < d.first.getD s) :
    ∃ l', reduce (some (.live l)) (.delta d) = some (.live l') ∧ l'.dirty = true ∧
      reduce (some (.live l')) .finished = some (.settled l'.msg true) := by
  have hc : classify l d = .gap := by
    have : ¬ s ≤ a := by omega
    simp [classify, ha, hs, this, hgap]
  refine ⟨withGap l d, ?_, rfl, ?_⟩
  · simp [reduce, hc, release]
  · simp [reduce, withGap]

theorem rereadDue_after_read (m : Msg) (c : Option Content) (rf : Bool) :
    rereadDue (step m (.reread c rf)) = false := by
  by_cases hc : c = none ∧ m.stream = some .deleted <;> simp [step, rereadDue, hc]

/-! ## Finals -/

/-- A session showing the final copy at `n`, with a stream that holds nothing else, or none at
all once the run has ended. -/
def Final (p : Nat → List Nat) (n : Nat) (m : Msg) : Prop :=
  m.shown = some (cont p n) ∧
    (m.stream = some (.live ⟨some (cont p n), some n, false, []⟩) ∨
      m.stream = some (.settled (some (cont p n)) false) ∨
      (m.stream = none ∧ m.runFinished = true))

/-- What may still arrive after the final copy at `n`: deltas and partials it already holds,
the final copy again, a replayed creation, the run's end, or a read of the ended run. -/
inductive Stale (p : Nat → List Nat) (n : Nat) : DEv → Prop where
  | delta (d : Delta) (s : Nat) : d.seq = some s → s ≤ n → Stale p n (.ev (.delta d))
  | part (s : Nat) (c : Content) : s ≤ n → Stale p n (.ev (.part s c))
  | final : Stale p n (.ev (.updated (some n) (cont p n)))
  | created (c : Content) : Stale p n (.ev (.created c))
  | finished : Stale p n (.ev .finished)
  | reread : Stale p n (.reread (some (cont p n)) true)

theorem final_stays {p : Nat → List Nat} {n : Nat} {m : Msg} (h : Final p n m) {e : DEv}
    (he : Stale p n e) : Final p n (step m e) := by
  rcases m with ⟨shown, stream, rf⟩
  obtain ⟨hsh, hst⟩ := h
  simp only at hsh hst
  subst hsh
  rcases hst with rfl | rfl | ⟨rfl, rfl⟩ <;> cases he <;>
    (try (rename_i hle; have : ¬ n < _ := Nat.not_lt.mpr hle)) <;>
    first
    | (refine ⟨rfl, Or.inr (Or.inr ⟨rfl, rfl⟩)⟩)
    | (simp [Final, step, settle, follow, Ev.isCreated, streamOf, followWith, reduce, wholeCopy,
        release, classify, accepts, Stream.msg, *]; done)
    | (simp [Final, step, settle, follow, Ev.isCreated, streamOf, followWith, reduce, wholeCopy,
        release, classify, accepts, Stream.msg, *]; omega)

theorem final_run {p : Nat → List Nat} {n : Nat} {m : Msg} (h : Final p n m) (tail : List DEv)
    (ht : ∀ e ∈ tail, Stale p n e) : Final p n (run m tail) := by
  induction tail generalizing m with
  | nil => exact h
  | cons e rest ih =>
    exact ih (final_stays h (ht e List.mem_cons_self)) (fun x hx => ht x (List.mem_cons_of_mem _ hx))

theorem final_not_due {p : Nat → List Nat} {n : Nat} {m : Msg} (h : Final p n m) :
    rereadDue m = false := by
  rcases h.2 with hst | hst | ⟨hst, _⟩ <;> simp [rereadDue, hst]

/-- What a session holds before the final copy at `n` arrives: a message not deleted, holding
behind a gap only deltas the daemon numbered at or before `n`. -/
def Before (n : Nat) (m : Msg) : Prop :=
  m.stream ≠ some .deleted ∧
    ∀ l, m.stream = some (.live l) → ∀ d ∈ l.buffered, ∃ s, d.seq = some s ∧ s ≤ n

/-- What the daemon sent before its final copy at `n`: no deletion, and only deltas numbered at
or before `n`. -/
def SentBefore (n : Nat) : DEv → Prop
  | .ev (.delta d) => ∃ s, d.seq = some s ∧ s ≤ n
  | .ev .deleted => False
  | _ => True

theorem release_dup_all {n : Nat} (c : Content) (q : List Delta)
    (hq : ∀ d ∈ q, ∃ s, d.seq = some s ∧ s ≤ n) :
    release ⟨some c, some n, false, []⟩ q = ⟨some c, some n, false, []⟩ := by
  induction q with
  | nil => simp [release]
  | cons d rest ih =>
    obtain ⟨s, hs, hle⟩ := hq d List.mem_cons_self
    have hc : classify ⟨some c, some n, false, []⟩ d = .dup := by simp [classify, hs, hle]
    rw [release, hc]; exact ih (fun e he => hq e (List.mem_cons_of_mem _ he))

theorem final_reached {p : Nat → List Nat} {n : Nat} {m : Msg} (h : Before n m) :
    Final p n (step m (.ev (.updated (some n) (cont p n)))) := by
  obtain ⟨hnd, hb⟩ := h
  cases hst : m.stream with
  | none =>
    cases hsh : m.shown with
    | none =>
      refine ⟨?_, Or.inl ?_⟩ <;>
        simp [step, follow, Ev.isCreated, streamOf, followWith, reduce, wholeCopy, Live.unknown,
          release, hst, hsh, Stream.msg]
    | some c =>
      cases hrf : m.runFinished with
      | true =>
        refine ⟨?_, Or.inr (Or.inl ?_)⟩ <;>
          simp [step, follow, Ev.isCreated, streamOf, followWith, reduce, hst, hsh, hrf, Stream.msg]
      | false =>
        refine ⟨?_, Or.inl ?_⟩ <;>
          simp [step, follow, Ev.isCreated, streamOf, followWith, reduce, wholeCopy, release, hst,
            hsh, hrf, Stream.msg]
  | some st =>
    cases st with
    | deleted => exact absurd hst hnd
    | settled mm d =>
      refine ⟨?_, Or.inr (Or.inl ?_)⟩ <;>
        (simp only [step, follow, Ev.isCreated, Bool.false_and, Bool.false_eq_true, ↓reduceIte,
          streamOf, hst]; split <;> simp [followWith, reduce, Stream.msg])
    | live l =>
      have hd := release_dup_all (cont p n) l.buffered (hb l hst)
      refine ⟨?_, Or.inl ?_⟩ <;>
        (simp only [step, follow, Ev.isCreated, Bool.false_and, Bool.false_eq_true, ↓reduceIte,
          streamOf, hst]; split <;> simp [followWith, reduce, wholeCopy, hd, Stream.msg])

theorem release_buffered_bound {n : Nat} (s : Live) (q : List Delta)
    (hs : ∀ d ∈ s.buffered, ∃ t, d.seq = some t ∧ t ≤ n)
    (hq : ∀ d ∈ q, ∃ t, d.seq = some t ∧ t ≤ n) :
    ∀ d ∈ (release s q).buffered, ∃ t, d.seq = some t ∧ t ≤ n :=
  release_buffered (Q := fun d => ∃ t, d.seq = some t ∧ t ≤ n) s q hs hq

theorem before_step {n : Nat} {m : Msg} (h : Before n m) {e : DEv} (he : SentBefore n e) :
    Before n (step m e) := by
  obtain ⟨hnd, hb⟩ := h
  have hof : ∀ rf, (streamOf ⟨m.shown, m.stream⟩ rf ≠ some .deleted ∧
      ∀ l, streamOf ⟨m.shown, m.stream⟩ rf = some (.live l) →
        ∀ d ∈ l.buffered, ∃ s, d.seq = some s ∧ s ≤ n) := by
    intro rf
    unfold streamOf
    cases hst : m.stream with
    | none =>
      simp only
      split
      · simp
      · split <;> simp
    | some st =>
      cases st with
      | deleted => exact absurd hst hnd
      | settled mm d => simp only; split <;> simp
      | live l =>
        simp only
        split
        · refine ⟨by simp, ?_⟩
          intro l' hl'; cases hl'; exact hb l hst
        · refine ⟨by simp, ?_⟩
          intro l' hl'; cases hl'; exact hb l hst
  -- What `reduce` leaves of a stream that held no deletion and only bounded deltas.
  have hred : ∀ s ev, SentBefore n (.ev ev) → (s ≠ some .deleted ∧
      ∀ l, s = some (.live l) → ∀ d ∈ l.buffered, ∃ t, d.seq = some t ∧ t ≤ n) →
      ∀ r, reduce s ev = some r → r ≠ .deleted ∧
        ∀ l, r = .live l → ∀ d ∈ l.buffered, ∃ t, d.seq = some t ∧ t ≤ n := by
    intro s ev hev ⟨hsd, hsb⟩ r hr
    cases ev with
    | deleted => exact absurd hev id
    | created c =>
      simp only [reduce] at hr
      split at hr <;> (try cases hr) <;> exact ⟨by simp, by intro l hl; cases hl; simp⟩
    | finished =>
      simp only [reduce] at hr
      split at hr <;> (try cases hr) <;> exact ⟨by simp, by intro l hl; cases hl⟩
    | updated seq c =>
      simp only [reduce] at hr
      split at hr
      · cases hr
      · cases hr; exact ⟨by simp, by intro l hl; cases hl⟩
      · rename_i l0
        cases hr
        refine ⟨by simp, ?_⟩
        intro l hl; cases hl
        exact release_buffered_bound _ _ (by simp) (hsb l0 rfl)
      · cases hr
        refine ⟨by simp, ?_⟩
        intro l hl; cases hl
        exact release_buffered_bound _ _ (by simp) (by simp [Live.unknown])
    | part t c =>
      simp only [reduce] at hr
      split at hr
      · rename_i l0
        split at hr
        · cases hr
          refine ⟨by simp, ?_⟩
          intro l hl; cases hl
          exact release_buffered_bound _ _ (by simp) (hsb l0 rfl)
        · cases hr
      · cases hr
        refine ⟨by simp, ?_⟩
        intro l hl; cases hl
        exact release_buffered_bound _ _ (by simp) (by simp [Live.unknown])
      · cases hr
    | delta d =>
      simp only [SentBefore] at hev
      simp only [reduce] at hr
      split at hr
      · rename_i l0
        split at hr
        · cases hr
        · cases hr
          refine ⟨by simp, ?_⟩
          intro l hl; cases hl
          exact release_buffered_bound _ _ (hsb l0 rfl) (by simpa using hev)
      · cases hr
        refine ⟨by simp, ?_⟩
        intro l hl; cases hl
        exact release_buffered_bound _ _ (by simp [Live.unknown]) (by simpa using hev)
      · cases hr
  cases e with
  | reread c rf =>
    refine ⟨?_, ?_⟩
    · simp only [step]; split
      · rename_i hc; exact absurd hc.2 hnd
      · simp
    · intro l hl; simp only [step] at hl; split at hl <;> cases hl
  | ev ev =>
    cases ev with
    | finished =>
      simp only [step, settle]
      split
      · rename_i l _ hst
        refine ⟨by simp, ?_⟩
        intro l' hl'; cases hl'
      · exact ⟨hnd, hb⟩
    | _ =>
      simp only [step, follow]
      split
      · exact ⟨hnd, hb⟩
      · unfold followWith
        cases hr : reduce (streamOf ⟨m.shown, m.stream⟩ m.runFinished) _ with
        | none =>
          first
          | exact ⟨(hof m.runFinished).1, (hof m.runFinished).2⟩
          | exact ⟨hnd, hb⟩
        | some r =>
          obtain ⟨hr1, hr2⟩ := hred _ _ he (hof m.runFinished) r hr
          cases r with
          | deleted => exact absurd rfl hr1
          | live l => exact ⟨by simp, fun l' hl' => by cases hl'; exact hr2 l rfl⟩
          | settled mm d => exact ⟨by simp, fun l' hl' => by cases hl'⟩

theorem before_run {n : Nat} {m : Msg} (h : Before n m) (evs : List DEv)
    (he : ∀ e ∈ evs, SentBefore n e) : Before n (run m evs) := by
  induction evs generalizing m with
  | nil => exact h
  | cons e rest ih =>
    exact ih (before_step h (he e List.mem_cons_self)) (fun x hx => he x (List.mem_cons_of_mem _ hx))

/-- **(a) Convergence and (e) finals.** However the transport dropped, repeated or reordered
what the daemon sent before its final copy at `n`, once that copy arrives the session shows
exactly it, owes no history read, and keeps showing it through every stale event after. -/
theorem final_converges {p : Nat → List Nat} {n : Nat} (evs tail : List DEv)
    (he : ∀ e ∈ evs, SentBefore n e) (ht : ∀ e ∈ tail, Stale p n e) :
    let m := run Msg.init (evs ++ .ev (.updated (some n) (cont p n)) :: tail)
    m.shown = some (cont p n) ∧ rereadDue m = false := by
  have h0 : Before n Msg.init := ⟨by simp [Msg.init], by simp [Msg.init]⟩
  have hb := before_run h0 evs he
  have hf := final_run (final_reached (p := p) hb) tail ht
  simp only [run, List.foldl_append, List.foldl_cons] at hf ⊢
  exact ⟨hf.1, final_not_due hf⟩

/-- **(a) Convergence from history.** Whatever a session held, a read of the ended run at `n`
shows exactly it, and nothing stale moves it after. -/
theorem reread_converges {p : Nat → List Nat} {n : Nat} (m : Msg) (tail : List DEv)
    (ht : ∀ e ∈ tail, Stale p n e) :
    let m' := run m (.reread (some (cont p n)) true :: tail)
    m'.shown = some (cont p n) ∧ rereadDue m' = false := by
  have h0 : Final p n (step m (.reread (some (cont p n)) true)) :=
    ⟨rfl, Or.inr (Or.inr ⟨by simp [step], rfl⟩)⟩
  have hf := final_run h0 tail ht
  simp only [run, List.foldl_cons] at hf ⊢
  exact ⟨hf.1, final_not_due hf⟩

end HappyDesktop.MessageStream
