/-!
# The newest copy wins

The model of `agentSubtasks.ts`'s `versionNewer`, as `agentNewest` and `agentSubtasksNewest` use
it for every agent of a tree, and of `agentScope.ts`'s fold of `repository.updated`. Versions
are UUIDv7, the greater the newer; `here` is a copy made here before the server named one (its
version equals its ID). A parent's version does not cover its subtasks: each agent of a tree is
kept by its own version, so a theorem about one agent's copies is one about every node.
-/

namespace HappyDesktop.AgentStore

inductive Ver where
  | here
  | v (n : Nat)
  deriving DecidableEq, Repr

/-- Whether a copy at `incoming` replaces one at `held`: any server copy replaces one made here,
a copy made here never replaces a server one, and otherwise the greater version wins. An equal
version is the copy already held, redelivered. -/
def newer : Ver → Ver → Bool
  | .here, _ => false
  | .v _, .here => true
  | .v n, .v m => decide (m < n)

/-- A copy at version `ver` with what it says, `value`. -/
structure Copy (α : Type) where
  ver : Ver
  value : α

/-- What the store holds after `incoming` arrives. -/
def keep {α : Type} (held incoming : Copy α) : Copy α :=
  if newer incoming.ver held.ver then incoming else held

def Ver.num : Ver → Nat
  | .here => 0
  | .v n => n + 1

theorem newer_iff (a b : Ver) (ha : a ≠ .here) : newer a b = true ↔ b.num < a.num := by
  cases a with
  | here => exact absurd rfl ha
  | v n =>
    cases b with
    | here => simp [newer, Ver.num]
    | v m => simp [newer, Ver.num]

/-- Copies of one agent, each with its own version, two copies at one version saying the same. -/
def Consistent {α : Type} (cs : List (Copy α)) : Prop :=
  ∀ a ∈ cs, ∀ b ∈ cs, a.ver = b.ver → a.value = b.value

/-- The store, holding `held` and given `cs` in any order, ends with a copy no other one is
newer than: it is one of them, and every one of them is at or below it. -/
theorem keep_newest {α : Type} (held : Copy α) (cs : List (Copy α)) :
    let r := cs.foldl keep held
    (r = held ∨ r ∈ cs) ∧ held.ver.num ≤ r.ver.num ∧ ∀ c ∈ cs, c.ver.num ≤ r.ver.num := by
  induction cs generalizing held with
  | nil => simp
  | cons c rest ih =>
    simp only [List.foldl_cons]
    obtain ⟨h1, h2, h3⟩ := ih (keep held c)
    have hk : (keep held c = held ∨ keep held c = c) ∧ held.ver.num ≤ (keep held c).ver.num ∧
        c.ver.num ≤ (keep held c).ver.num := by
      unfold keep
      by_cases hn : newer c.ver held.ver = true
      · have hc : c.ver ≠ .here := by intro h; rw [h] at hn; simp [newer] at hn
        have := (newer_iff _ _ hc).mp hn
        simp only [hn, ↓reduceIte]; refine ⟨by simp, by omega, Nat.le_refl _⟩
      · simp only [hn, Bool.false_eq_true, ↓reduceIte]
        refine ⟨by simp, Nat.le_refl _, ?_⟩
        by_cases hc : c.ver = .here
        · rw [hc]; simp [Ver.num]
        · have := mt (newer_iff _ _ hc).mpr hn; omega
    refine ⟨?_, by omega, ?_⟩
    · rcases h1 with h | h
      · rw [h]; rcases hk.1 with h' | h'
        · exact Or.inl h'
        · exact Or.inr (by rw [h']; exact List.mem_cons_self)
      · exact Or.inr (List.mem_cons_of_mem _ h)
    · intro x hx
      rcases List.mem_cons.mp hx with rfl | hx'
      · omega
      · exact h3 x hx'

theorem num_inj {a b : Ver} (h : a.num = b.num) : a = b := by
  cases a <;> cases b <;> simp_all [Ver.num]

/-- **Agents: (c) monotonicity and (a) convergence.** Whatever order an agent's copies reach a
session in — its own `agent.created` and `agent.updated`, a parent read embedding it, a list
read, a replayed creation — what the session ends up showing says what the newest of them says.
Two sessions that received the same copies, in any two orders, agree. -/
theorem keep_order_free {α : Type} (held : Copy α) (cs ds : List (Copy α)) (hp : cs.Perm ds)
    (hc : Consistent (held :: cs)) :
    (cs.foldl keep held).value = (ds.foldl keep held).value := by
  obtain ⟨a1, a2, a3⟩ := keep_newest held cs
  obtain ⟨b1, b2, b3⟩ := keep_newest held ds
  have hmem : ∀ x, (x = held ∨ x ∈ cs) → x ∈ held :: cs := by
    intro x hx; rcases hx with rfl | hx
    · exact List.mem_cons_self
    · exact List.mem_cons_of_mem _ hx
  have ha := hmem _ a1
  have hb := hmem _ (b1.imp id (fun h => hp.symm.mem_iff.mp h))
  apply hc _ ha _ hb
  apply num_inj
  have le1 : (cs.foldl keep held).ver.num ≤ (ds.foldl keep held).ver.num := by
    rcases List.mem_cons.mp ha with h | h
    · rw [h]; exact b2
    · exact b3 _ (hp.mem_iff.mp h)
  have le2 : (ds.foldl keep held).ver.num ≤ (cs.foldl keep held).ver.num := by
    rcases List.mem_cons.mp hb with h | h
    · rw [h]; exact a2
    · exact a3 _ h
  omega

/-- A newer copy is never replaced by an older one arriving after it. -/
theorem keep_monotone {α : Type} (held : Copy α) (cs : List (Copy α)) :
    held.ver.num ≤ (cs.foldl keep held).ver.num :=
  (keep_newest held cs).2.1

/-! ## A repository's name and photo

`repository.updated` sets a field at the repository's new version, and only when that is later
than the version which set the one held. An agent's `scope` was read at `repositoryVersion`;
what the session shows is the event's field when it is newer, the scope's own otherwise. -/

/-- `repositoryShownFold` for one field: the field an event at `ver` leaves. -/
def fold {α : Type} (held : Option (Nat × α)) (ev : Nat × α) : Option (Nat × α) :=
  match held with
  | none => some ev
  | some h => if h.1 < ev.1 then some ev else some h

/-- `agentScopeNewest` for one field: the scope's own, read at `read`, unless an event's is newer. -/
def scopeShown {α : Type} (read : Nat) (own : α) (held : Option (Nat × α)) : α :=
  match held with
  | some h => if read < h.1 then h.2 else own
  | none => own

theorem fold_newest {α : Type} (held : Option (Nat × α)) (evs : List (Nat × α)) :
    ∀ r, evs.foldl fold held = some r →
      (held = some r ∨ r ∈ evs) ∧ (∀ h, held = some h → h.1 ≤ r.1) ∧ ∀ e ∈ evs, e.1 ≤ r.1 := by
  induction evs generalizing held with
  | nil => intro r h; simp at h; exact ⟨Or.inl h, fun h' e => by rw [h] at e; cases e; omega, by simp⟩
  | cons e rest ih =>
    intro r hr
    simp only [List.foldl_cons] at hr
    obtain ⟨h1, h2, h3⟩ := ih _ r hr
    have hf : (fold held e = some e ∨ fold held e = held) ∧ (∀ h, held = some h → h.1 ≤ r.1) ∧
        e.1 ≤ r.1 := by
      cases held with
      | none => exact ⟨by simp [fold], by simp, h2 e rfl⟩
      | some h =>
        simp only [fold]
        by_cases hlt : h.1 < e.1
        · simp only [hlt, ↓reduceIte]
          have := h2 e (by simp [fold, hlt])
          exact ⟨by simp, fun h' e' => by cases e'; omega, this⟩
        · simp only [hlt, ↓reduceIte]
          have := h2 h (by simp [fold, hlt])
          exact ⟨by simp, fun h' e' => by cases e'; omega, by omega⟩
    refine ⟨?_, hf.2.1, ?_⟩
    · rcases h1 with h | h
      · rcases hf.1 with h' | h'
        · rw [h'] at h; cases h; exact Or.inr List.mem_cons_self
        · rw [h'] at h; exact Or.inl h
      · exact Or.inr (List.mem_cons_of_mem _ h)
    · intro x hx
      rcases List.mem_cons.mp hx with rfl | hx'
      · exact hf.2.2
      · exact h3 x hx'

/-- **Scopes: (c) and (a).** Given an agent read at repository version `read` with its own name
`own` (`own` being what the repository said at `read`), and any events of that repository in any
order, the session shows what the newest of all of them says: the scope's own when no event is
later than it, the latest event's otherwise. Two copies at one version say the same, so that
is the newest copy's field. -/
theorem scope_newest {α : Type} (read : Nat) (own : α) (evs : List (Nat × α)) :
    (scopeShown read own (evs.foldl fold none) = own ∧ ∀ e ∈ evs, e.1 ≤ read) ∨
      ∃ e ∈ evs, read < e.1 ∧ (∀ x ∈ evs, x.1 ≤ e.1) ∧
        scopeShown read own (evs.foldl fold none) = e.2 := by
  cases hr : evs.foldl fold none with
  | none =>
    refine Or.inl ⟨rfl, fun e he => ?_⟩
    -- A fold over any event holds one.
    have : ∀ (held : Option (Nat × α)) (l : List (Nat × α)), l ≠ [] → l.foldl fold held ≠ none := by
      intro held l hl
      induction l generalizing held with
      | nil => exact absurd rfl hl
      | cons x rest ih =>
        simp only [List.foldl_cons]
        cases rest with
        | nil => simp only [List.foldl_nil]; cases held <;> simp only [fold] <;> (try split) <;> simp
        | cons y ys => exact ih _ (by simp)
    exact absurd hr (this none evs (List.ne_nil_of_mem he))
  | some r =>
    obtain ⟨h1, _, h3⟩ := fold_newest none evs r hr
    have hr' : r ∈ evs := h1.resolve_left (by simp)
    by_cases hlt : read < r.1
    · exact Or.inr ⟨r, hr', hlt, h3, by simp [scopeShown, hlt]⟩
    · exact Or.inl ⟨by simp [scopeShown, hlt], fun e he => by have := h3 e he; omega⟩

end HappyDesktop.AgentStore
