import { expect, it } from "vitest";
import type { HappyAgentArtifactId } from "../artifacts/artifactTypes.js";
import {
    happyAgentPlaceFocusSteps,
    happyAgentPlaceLeaveSteps,
    happyAgentPlacePeekCloseSteps,
    happyAgentPlacePeekKeepSteps,
    happyAgentPlacePeekOpenSteps,
    happyAgentPlaceSnapshotOf,
    happyAgentPlaceTraverseSteps,
    type HappyAgentPeekId,
    type HappyAgentPeekTarget,
    type HappyAgentPlaceStack,
    type HappyAgentPlaceStep,
    type HappyAgentWorkspaceInner,
} from "./happyAgentWorkspacePlace.js";

const PEEK = "peek-1" as HappyAgentPeekId;
const PLAN: HappyAgentPeekTarget = { kind: "artifact", artifactId: "plan" as HappyAgentArtifactId };
const NOTES: HappyAgentPeekTarget = {
    kind: "artifact",
    artifactId: "notes" as HappyAgentArtifactId,
};

/** Applies steps to a stack of bare inner places, as the window's history applies them. */
function apply(stack: HappyAgentPlaceStack, steps: readonly HappyAgentPlaceStep[]) {
    let inners = [...stack.inners];
    let index = stack.index;
    for (const step of steps) {
        if (step.kind === "go") index = step.index;
        else if (step.kind === "drop") {
            inners.splice(step.from, step.to - step.from);
            if (index >= step.to) index -= step.to - step.from;
            else if (index >= step.from) index = step.from - 1;
        } else {
            inners = [...inners.slice(0, index + 1), step.inner];
            index = inners.length - 1;
        }
    }
    return { inners, index };
}

const page: HappyAgentPlaceStack = { inners: [undefined], index: 0 };
const opened = apply(page, happyAgentPlacePeekOpenSteps(PEEK, PLAN));
const inside = apply(opened, happyAgentPlacePeekOpenSteps(PEEK, NOTES));
const always = () => true;
const never = () => undefined;

it("opens a peek on the page and walks a link inside it as its next place", () => {
    expect(happyAgentPlaceSnapshotOf(opened)).toEqual({
        focus: "peek",
        peek: { peekId: PEEK, target: PLAN },
    });
    expect(inside.inners).toHaveLength(3);
    expect(happyAgentPlaceSnapshotOf(inside).peek).toEqual({ peekId: PEEK, target: NOTES });
});

it("closes at once from any place, leaving its places ahead and saying where it was left", () => {
    const closed = happyAgentPlacePeekCloseSteps(inside);
    expect(closed.leftAt).toBe(1);
    const after = apply(inside, closed.steps);
    expect(after).toEqual({ inners: inside.inners, index: 0 });
    expect(happyAgentPlaceSnapshotOf(after).focus).toBe("main");
});

it("reopens a closed peek with Forward where it was left", () => {
    const closed = apply(inside, happyAgentPlacePeekCloseSteps(inside).steps);
    const forward = apply(
        closed,
        happyAgentPlaceTraverseSteps(closed, 1, always, () => 1),
    );
    expect(forward.index).toBe(2);
    const back = apply(inside, happyAgentPlaceTraverseSteps(inside, -1, always, never));
    expect(happyAgentPlaceSnapshotOf(back).peek?.target).toEqual(PLAN);
});

it("steps over a place that no longer exists and takes it out", () => {
    const gone = (inner: HappyAgentWorkspaceInner) =>
        inner.kind !== "peek" || inner.target !== PLAN;
    const back = apply(inside, happyAgentPlaceTraverseSteps(inside, -1, gone, never));
    expect(back).toEqual({ inners: [undefined, inside.inners[2]], index: 0 });
});

it("switching panes by hand never grows the stack", () => {
    const side = apply(page, happyAgentPlaceFocusSteps(page, "side"));
    expect(side).toEqual({ inners: [undefined, { kind: "side" }], index: 1 });
    const main = apply(side, happyAgentPlaceFocusSteps(side, "main"));
    expect(main.index).toBe(0);
    expect(apply(main, happyAgentPlaceFocusSteps(main, "side"))).toEqual(side);
});

it("keeping a peek drops its places, and focus goes where the thing now is", () => {
    const kept = apply(inside, happyAgentPlacePeekKeepSteps(inside, "side"));
    expect(kept).toEqual({ inners: [undefined, { kind: "side" }], index: 1 });
    // Opened from the side pane and kept as main: focus is main's, not the side's.
    const fromSide = apply(
        { inners: [undefined, { kind: "side" }], index: 1 },
        happyAgentPlacePeekOpenSteps(PEEK, PLAN),
    );
    const main = apply(fromSide, happyAgentPlacePeekKeepSteps(fromSide, "main"));
    expect(main).toEqual({ inners: [undefined], index: 0 });
    expect(happyAgentPlaceSnapshotOf(main).focus).toBe("main");
});

it("leaving the page drops its inner places, so Back returns to it with focus in main", () => {
    const left = apply(inside, happyAgentPlaceLeaveSteps(inside));
    expect(left).toEqual({ inners: [undefined], index: 0 });
});
