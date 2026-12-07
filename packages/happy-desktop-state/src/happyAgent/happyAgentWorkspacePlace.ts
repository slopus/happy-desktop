import type { HappyAgentArtifactId } from "../artifacts/artifactTypes.js";
import type { HappyAgentGroupId, HappyAgentSessionId } from "./happyAgentTypes.js";
import type { HappyAgentFileLineRange, HappyAgentFileTabKind } from "./happyAgentWorkspaceStore.js";

/**
 * Where the keyboard acts inside one workspace: its main pane, its side pane,
 * or a peek laid over main.
 */
export type HappyAgentWorkspaceFocus = "main" | "side" | "peek";

/** A peek's identity: every place one peek walks through shares it. */
export type HappyAgentPeekId = string & { readonly __happyAgentPeekId: true };

/**
 * What a peek shows: one artifact or document, one file of a folder this
 * window can read, or one agent's chat.
 */
export type HappyAgentPeekTarget =
    | {
          readonly kind: "artifact";
          readonly artifactId: HappyAgentArtifactId;
          /** A pinned version; absent follows the latest. */
          readonly version?: number;
      }
    | {
          readonly kind: "file";
          readonly groupId: HappyAgentGroupId;
          readonly path: string;
          readonly view: HappyAgentFileTabKind;
          /** The lines a reference named, shown and marked in the peek alone. */
          readonly selection?: HappyAgentFileLineRange;
      }
    | {
          readonly kind: "chat";
          readonly groupId: HappyAgentGroupId;
          readonly agentId: HappyAgentSessionId;
      };

/**
 * A place inside a workspace that the window's Back and Forward walk, on top
 * of the page-level entry it belongs to. `side` is focus in the side pane;
 * `peek` is one place of one peek. Main has no entry of its own: it is the
 * page entry itself.
 */
export type HappyAgentWorkspaceInner =
    | { readonly kind: "side" }
    | {
          readonly kind: "peek";
          readonly peekId: HappyAgentPeekId;
          readonly target: HappyAgentPeekTarget;
      };

/** The peek on screen, and where in its own places it stands. */
export interface HappyAgentPeekSnapshot {
    readonly peekId: HappyAgentPeekId;
    readonly target: HappyAgentPeekTarget;
    /** Its place among its own, from 0. */
    readonly index: number;
    readonly count: number;
}

export interface HappyAgentWorkspacePlaceSnapshot {
    readonly focus: HappyAgentWorkspaceFocus;
    /** The peek laid over main, absent when none is open. */
    readonly peek?: HappyAgentPeekSnapshot;
}

/** Where a kept peek's thing went: main, or a tab in the side pane. */
export type HappyAgentPeekKeep = "main" | "side";

/**
 * Answers whether an inner place still exists in the workspace on screen: a
 * side pane is open, a peek's thing is still there. Read at the moment Back or
 * Forward would land on it, so a place that went is stepped over.
 */
export type HappyAgentWorkspacePlaceProbe = (inner: HappyAgentWorkspaceInner) => boolean;

/** What the place store tells whoever keeps the window's stack. */
export type HappyAgentWorkspacePlaceOutput =
    | { readonly type: "focusUpdated"; readonly pane: "main" | "side" }
    | {
          readonly type: "peekOpened";
          readonly peekId: HappyAgentPeekId;
          readonly target: HappyAgentPeekTarget;
      }
    | { readonly type: "peekClosed" }
    | { readonly type: "peekKept"; readonly where: HappyAgentPeekKeep }
    | { readonly type: "sideOpened" }
    | { readonly type: "sideGone" };

/**
 * One window's place inside the workspace it shows: which pane has focus, and
 * the peek over main. Back, Escape and the window's shortcuts all read this.
 *
 * Each action changes this store first, as if it stood alone, then tells its
 * creator. A window's stack listens and answers with `placeApplied`, which is
 * what its entries say; standing alone, as in Blueprint, the store's own
 * answer is the whole of it.
 */
export interface HappyAgentWorkspacePlaceStore {
    get(): HappyAgentWorkspacePlaceSnapshot;
    subscribe(listener: () => void): () => void;
    /** The reader pressed in, or moved focus into, a pane. */
    focusUpdate(pane: HappyAgentWorkspaceFocus): void;
    /** Opens a peek over main, or, from inside one, shows `target` in its place. */
    peekOpen(target: HappyAgentPeekTarget): void;
    /** Closes the whole peek at once, from any of its places. */
    peekClose(): void;
    /** The peek's thing was made main or put in the side pane: its places go. */
    peekKeep(where: HappyAgentPeekKeep): void;
    /** Something was just opened in the side pane, which takes focus. */
    sideOpen(): void;
    /** The side pane was folded or emptied: focus there goes back to main. */
    sideGone(): void;
    /**
     * Tells the store how to ask whether an inner place still exists, for as
     * long as the workspace that answers is on screen.
     */
    placeProbe(probe: HappyAgentWorkspacePlaceProbe): Disposable;
}

const MAIN: HappyAgentWorkspacePlaceSnapshot = { focus: "main" };

function snapshotSame(
    one: HappyAgentWorkspacePlaceSnapshot,
    other: HappyAgentWorkspacePlaceSnapshot,
): boolean {
    return (
        one.focus === other.focus &&
        one.peek?.peekId === other.peek?.peekId &&
        one.peek?.target === other.peek?.target &&
        one.peek?.index === other.peek?.index &&
        one.peek?.count === other.peek?.count
    );
}

let peekCounter = 0;

/** A peek id no other peek in this window has. */
export function happyAgentPeekIdCreate(): HappyAgentPeekId {
    peekCounter += 1;
    return `peek-${String(peekCounter)}` as HappyAgentPeekId;
}

export function happyAgentWorkspacePlaceStoreCreate(
    listener: (output: HappyAgentWorkspacePlaceOutput) => void = () => undefined,
): HappyAgentWorkspacePlaceStore {
    return happyAgentWorkspacePlaceStoreOwnedCreate(listener).store;
}

/**
 * The store with its private writer: `placeApplied` is what the window's stack
 * says, and `probe` the question it asks before landing on an inner place.
 */
export function happyAgentWorkspacePlaceStoreOwnedCreate(
    listener: (output: HappyAgentWorkspacePlaceOutput) => void = () => undefined,
) {
    const listeners = new Set<() => void>();
    let snapshot: HappyAgentWorkspacePlaceSnapshot = MAIN;
    let probe: HappyAgentWorkspacePlaceProbe | undefined;
    const set = (next: HappyAgentWorkspacePlaceSnapshot): void => {
        if (snapshotSame(snapshot, next)) return;
        snapshot = next;
        for (const notify of listeners) notify();
    };
    const store: HappyAgentWorkspacePlaceStore = {
        get: () => snapshot,
        subscribe(notify) {
            listeners.add(notify);
            return () => listeners.delete(notify);
        },
        focusUpdate(pane) {
            if (pane === "peek" && snapshot.peek === undefined) return;
            if (snapshot.focus === pane) return;
            set({ ...snapshot, focus: pane });
            if (pane !== "peek") listener({ type: "focusUpdated", pane });
        },
        peekOpen(target) {
            const open = snapshot.peek;
            const peekId = open?.peekId ?? happyAgentPeekIdCreate();
            const index = open === undefined ? 0 : open.index + 1;
            set({ focus: "peek", peek: { peekId, target, index, count: index + 1 } });
            listener({ type: "peekOpened", peekId, target });
        },
        peekClose() {
            if (snapshot.peek === undefined) return;
            set(MAIN);
            listener({ type: "peekClosed" });
        },
        peekKeep(where) {
            set({ focus: where });
            listener({ type: "peekKept", where });
        },
        sideOpen() {
            set({ ...snapshot, focus: "side" });
            listener({ type: "sideOpened" });
        },
        sideGone() {
            if (snapshot.focus === "side") set({ ...snapshot, focus: "main" });
            listener({ type: "sideGone" });
        },
        placeProbe(next) {
            probe = next;
            return {
                [Symbol.dispose]: () => {
                    if (probe === next) probe = undefined;
                },
            };
        },
    };
    return {
        store,
        /** What the window's stack says the place is now. */
        placeApplied(next: HappyAgentWorkspacePlaceSnapshot): void {
            set(next);
        },
        /** Whether an inner place still exists; true when nothing on screen can say. */
        placeExists(inner: HappyAgentWorkspaceInner): boolean {
            return probe?.(inner) ?? true;
        },
    };
}

/*
 * The rules: what each gesture does to a window's stack. They are pure, over
 * the stack's inner places alone, so the window's history applies them to its
 * entries and Blueprint applies the same steps to a plain array it draws.
 *
 * A page entry has no inner place. Inner entries sit directly above the page
 * entry they belong to, its "base": at most one `side` entry right on the
 * base, then the places of at most one peek, all sharing its id.
 */

/** One window's stack as the rules read it: each entry's inner place, and the cursor. */
export interface HappyAgentPlaceStack {
    readonly inners: readonly (HappyAgentWorkspaceInner | undefined)[];
    readonly index: number;
}

/** One change to a stack, applied in order. */
export type HappyAgentPlaceStep =
    /** The cursor moves to `index`. */
    | { readonly kind: "go"; readonly index: number }
    /** Entries `from` up to, not including, `to` leave; the cursor stays on its entry. */
    | { readonly kind: "drop"; readonly from: number; readonly to: number }
    /** Everything ahead of the cursor goes, and `inner` is pushed on the cursor's page. */
    | { readonly kind: "push"; readonly inner: HappyAgentWorkspaceInner };

/** The page entry an entry belongs to: itself, or the nearest page entry below it. */
export function happyAgentPlaceBase(stack: HappyAgentPlaceStack, at = stack.index): number {
    let base = at;
    while (base > 0 && stack.inners[base] !== undefined) base -= 1;
    return base;
}

/** The first and one-past-last index of the peek whose place is at `at`. */
export function happyAgentPlacePeekRange(
    stack: HappyAgentPlaceStack,
    at = stack.index,
): { readonly from: number; readonly to: number } | undefined {
    const inner = stack.inners[at];
    if (inner?.kind !== "peek") return undefined;
    const same = (other: HappyAgentWorkspaceInner | undefined) =>
        other?.kind === "peek" && other.peekId === inner.peekId;
    let from = at;
    while (from > 0 && same(stack.inners[from - 1])) from -= 1;
    let to = at + 1;
    while (to < stack.inners.length && same(stack.inners[to])) to += 1;
    return { from, to };
}

/** The place the stack's cursor stands on, as the store shows it. */
export function happyAgentPlaceSnapshotOf(
    stack: HappyAgentPlaceStack,
): HappyAgentWorkspacePlaceSnapshot {
    const inner = stack.inners[stack.index];
    if (inner === undefined) return MAIN;
    if (inner.kind === "side") return { focus: "side" };
    const range = happyAgentPlacePeekRange(stack)!;
    return {
        focus: "peek",
        peek: {
            peekId: inner.peekId,
            target: inner.target,
            index: stack.index - range.from,
            count: range.to - range.from,
        },
    };
}

/**
 * Focus moved into a pane by hand. Into the side from main adds the side's
 * entry, or steps forward onto it when it is already the next one; into main
 * from the side is the side's Back. So switching never grows the stack. A
 * peek's places are not focus: moving between panes while one is open leaves
 * the stack alone.
 */
export function happyAgentPlaceFocusSteps(
    stack: HappyAgentPlaceStack,
    pane: "main" | "side",
): readonly HappyAgentPlaceStep[] {
    const inner = stack.inners[stack.index];
    if (inner?.kind === "peek") return [];
    if (pane === "main")
        return inner?.kind === "side" ? [{ kind: "go", index: stack.index - 1 }] : [];
    if (inner?.kind === "side") return [];
    return stack.inners[stack.index + 1]?.kind === "side"
        ? [{ kind: "go", index: stack.index + 1 }]
        : [{ kind: "push", inner: { kind: "side" } }];
}

/** The side pane folded or emptied: its entry goes, and focus there falls to main. */
export function happyAgentPlaceSideGoneSteps(
    stack: HappyAgentPlaceStack,
): readonly HappyAgentPlaceStep[] {
    const base = happyAgentPlaceBase(stack);
    if (stack.inners[base + 1]?.kind !== "side") return [];
    return [
        ...(stack.index === base + 1 ? [{ kind: "go", index: base } as const] : []),
        { kind: "drop", from: base + 1, to: base + 2 },
    ];
}

/**
 * A peek opened: on top of where the reader stands, or, from inside a peek,
 * as its next place. Either way what was ahead goes.
 */
export function happyAgentPlacePeekOpenSteps(
    peekId: HappyAgentPeekId,
    target: HappyAgentPeekTarget,
): readonly HappyAgentPlaceStep[] {
    return [{ kind: "push", inner: { kind: "peek", peekId, target } }];
}

/**
 * The peek closed at once, from any place: the cursor goes below its places,
 * which stay ahead for Forward. Answers the place it was left at, from 0.
 */
export function happyAgentPlacePeekCloseSteps(stack: HappyAgentPlaceStack): {
    readonly steps: readonly HappyAgentPlaceStep[];
    readonly leftAt?: number;
} {
    const range = happyAgentPlacePeekRange(stack);
    if (range === undefined) return { steps: [] };
    return {
        steps: [{ kind: "go", index: range.from - 1 }],
        leftAt: stack.index - range.from,
    };
}

/**
 * The peek's thing was kept: as main, or as a side tab. Its places and
 * everything ahead go, so Back does not undo it. Focus goes where the thing
 * now is: kept in the side pane, there; kept as main, to main, even from a
 * peek opened while the side pane had it.
 */
export function happyAgentPlacePeekKeepSteps(
    stack: HappyAgentPlaceStack,
    where: HappyAgentPeekKeep,
): readonly HappyAgentPlaceStep[] {
    const range = happyAgentPlacePeekRange(stack);
    const below = range === undefined ? stack.index : range.from - 1;
    const base = happyAgentPlaceBase(stack, below);
    const to = where === "main" ? base : below;
    const steps: HappyAgentPlaceStep[] = [];
    if (to !== stack.index) steps.push({ kind: "go", index: to });
    if (range !== undefined || to !== below)
        steps.push({ kind: "drop", from: to + 1, to: stack.inners.length });
    if (where === "side" && stack.inners[below]?.kind !== "side")
        steps.push({ kind: "push", inner: { kind: "side" } });
    return steps;
}

/** Something opened in the side pane by hand: focus goes there, as a press would take it. */
export function happyAgentPlaceSideOpenSteps(
    stack: HappyAgentPlaceStack,
): readonly HappyAgentPlaceStep[] {
    return stack.inners[stack.index] === undefined ? happyAgentPlaceFocusSteps(stack, "side") : [];
}

/**
 * Back or Forward by `step` entries. Forward onto a closed peek lands on the
 * place it was left at. An inner place that no longer exists is stepped over
 * and taken out, so one press always lands somewhere visible.
 */
export function happyAgentPlaceTraverseSteps(
    stack: HappyAgentPlaceStack,
    step: number,
    exists: (inner: HappyAgentWorkspaceInner) => boolean,
    leftAt: (peekId: HappyAgentPeekId) => number | undefined,
): readonly HappyAgentPlaceStep[] {
    const last = stack.inners.length - 1;
    const direction = step < 0 ? -1 : 1;
    let target = Math.min(Math.max(stack.index + step, 0), last);
    const stale: number[] = [];
    for (;;) {
        const inner = stack.inners[target];
        if (inner === undefined || exists(inner)) break;
        stale.push(target);
        const next = target + direction;
        if (next < 0 || next > last) {
            target = stack.index;
            break;
        }
        target = next;
    }
    const inner = stack.inners[target];
    if (direction > 0 && inner?.kind === "peek") {
        const range = happyAgentPlacePeekRange(stack, target)!;
        const left = target === range.from ? leftAt(inner.peekId) : undefined;
        if (left !== undefined) target = Math.min(range.from + left, range.to - 1);
    }
    const steps: HappyAgentPlaceStep[] = [];
    if (target !== stack.index) steps.push({ kind: "go", index: target });
    for (const at of stale.sort((one, other) => other - one))
        if (at !== target) steps.push({ kind: "drop", from: at, to: at + 1 });
    return steps;
}

/**
 * Leaving the page for another one: the inner places of the page left go, so
 * Back returns to that page with focus in main.
 */
export function happyAgentPlaceLeaveSteps(
    stack: HappyAgentPlaceStack,
): readonly HappyAgentPlaceStep[] {
    const base = happyAgentPlaceBase(stack);
    let to = base + 1;
    while (to < stack.inners.length && stack.inners[to] !== undefined) to += 1;
    if (to === base + 1) return [];
    return [
        ...(stack.index === base ? [] : [{ kind: "go", index: base } as const]),
        { kind: "drop", from: base + 1, to },
    ];
}

/** Applies steps to a plain stack, the way the window's history applies them to its entries. */
export function happyAgentPlaceStepsApply<Entry>(
    stack: { readonly entries: readonly Entry[]; readonly index: number },
    steps: readonly HappyAgentPlaceStep[],
    entryOf: (inner: HappyAgentWorkspaceInner, base: Entry) => Entry,
    innerOf: (entry: Entry) => HappyAgentWorkspaceInner | undefined,
): { readonly entries: readonly Entry[]; readonly index: number } {
    let entries = [...stack.entries];
    let index = stack.index;
    for (const step of steps) {
        if (step.kind === "go") index = step.index;
        else if (step.kind === "drop") {
            entries = [...entries.slice(0, step.from), ...entries.slice(step.to)];
            if (index >= step.to) index -= step.to - step.from;
            else if (index >= step.from) index = step.from - 1;
        } else {
            const base = happyAgentPlaceBase({ inners: entries.map(innerOf), index }, index);
            entries = [...entries.slice(0, index + 1), entryOf(step.inner, entries[base]!)];
            index = entries.length - 1;
        }
    }
    return { entries, index };
}
