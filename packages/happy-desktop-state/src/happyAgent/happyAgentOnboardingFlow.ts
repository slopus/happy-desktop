import {
    happyAgentOnboardingGateShown,
    happyAgentOnboardingGatesComputerFirst,
    happyAgentOnboardingGateStop,
    type HappyAgentOnboardingDesktopHandoff,
    type HappyAgentOnboardingGate,
} from "./happyAgentOnboardingGates.js";

/** The connection's walk. See docs/onboarding-flow.md for how Desktop presents it. */
type Top = "home" | "walk" | "other";
type Screen =
    | { readonly kind: "away" | "walking" }
    | { readonly kind: "finishing"; readonly ticket: number }
    | { readonly kind: "landing"; readonly agent: string };

export type OnboardingEvent =
    | { type: "opened"; joined?: boolean; profiled?: boolean }
    | { type: "shown"; top: Top }
    | {
          type: "read";
          gates?: readonly HappyAgentOnboardingGate[];
          finished?: boolean;
          owners?: readonly string[];
          desktopHandoff?: HappyAgentOnboardingDesktopHandoff;
          /** A kept answer may draw a step but cannot authorize a write. */
          cached?: boolean;
          /** First fresh answer after a failed completion's backoff. */
          retry?: boolean;
      }
    | { type: "leave"; gate: string }
    | { type: "completed"; ticket: number; agent?: string }
    | { type: "exit" | "settled" | "landed" };

export interface OnboardingFlow {
    readonly screen: Screen;
    readonly top: Top;
    readonly answer?: Extract<OnboardingEvent, { type: "read" }>;
    /** Who owes completion on a QR target, then whether it was sent or confirmed. */
    readonly handoff?: "phone" | "desktop" | "submitted" | "complete";
    readonly pinned?: string;
    readonly passed: ReadonlySet<string>;
    readonly joined: boolean;
    readonly later: boolean;
    /** Closed with a blocker open: it stays closed until the server is opened again. */
    readonly closed: boolean;
    readonly covered: boolean;
    readonly tickets: number;
}

export const start: OnboardingFlow = {
    screen: { kind: "away" },
    top: "other",
    passed: new Set(),
    joined: false,
    later: false,
    closed: false,
    covered: false,
    tickets: 0,
};

function requiredBlocker(gate: HappyAgentOnboardingGate): boolean {
    return gate.requirement === "required" && gate.blocking;
}

/**
 * What a desktop signed in from a phone offers besides required blockers:
 * its own compute, then AI, while either is still open, optional ones too,
 * which keep their Skip. A step the phone finished or skipped, or one this
 * session already left, is not asked again.
 */
function handoffOffered(gate: HappyAgentOnboardingGate, passed: ReadonlySet<string>): boolean {
    return (
        (gate.kind === "computer" || gate.kind === "inference") &&
        gate.status === "open" &&
        !passed.has(gate.id) &&
        happyAgentOnboardingGateShown(gate)
    );
}

/**
 * A phone that keeps completion for itself has nothing left to do but what
 * this desktop offers: its compute or AI is still open here, and every other
 * step the phone could act on is finished or skipped. This desktop then
 * finishes the walk and owes Complete, once, instead of the phone.
 */
function desktopFinishes(
    gates: readonly HappyAgentOnboardingGate[] | undefined,
    passed: ReadonlySet<string>,
): boolean {
    if (!gates?.some((gate) => handoffOffered(gate, passed))) return false;
    return !gates.some(
        (gate) =>
            gate.kind !== "computer" &&
            gate.kind !== "inference" &&
            gate.status === "open" &&
            happyAgentOnboardingGateShown(gate),
    );
}

export function plan({ answer, pinned, passed, handoff }: OnboardingFlow) {
    const gates = answer?.gates ?? [];
    if (handoff) {
        // Keep the whole answer for observers, but never replay the phone's
        // walk: only required blockers, and this computer's compute then AI
        // while still open. An AI sign-in unlocks Continue on the step
        // already on screen.
        const steps =
            handoff === "complete"
                ? []
                : happyAgentOnboardingGatesComputerFirst(
                      gates.filter(
                          (gate) =>
                              requiredBlocker(gate) ||
                              handoffOffered(gate, passed) ||
                              (gate.kind === "inference" &&
                                  gate.id === pinned &&
                                  gate.status === "done"),
                      ),
                  );
        return {
            gates,
            current: steps.find((gate) => gate.id === pinned) ?? steps[0],
            sequence: steps.map((gate) => gate.id),
            blocked:
                handoff !== "complete" &&
                (answer?.desktopHandoff?.required === true || steps.some((gate) => gate.blocking)),
        };
    }
    const blocker = gates.find((gate) => gate.blocking);
    const current =
        gates.find((gate) => gate.id === pinned) ??
        (answer?.finished
            ? undefined
            : (gates.find((gate) => happyAgentOnboardingGateShown(gate) && !passed.has(gate.id)) ??
              blocker));
    const sequence = gates
        .filter((gate) => gate === current || happyAgentOnboardingGateStop(gate))
        .map((gate) => gate.id);
    return {
        gates,
        current,
        sequence,
        blocked: !!blocker,
    };
}

interface Next {
    flow: OnboardingFlow;
    complete?: number;
}

function settle(flow: OnboardingFlow, last = flow.pinned): Next {
    const { screen, top, answer, joined, later, closed, tickets } = flow;
    if (!answer || (screen.kind !== "walking" && (screen.kind !== "away" || top === "other")))
        return { flow };
    const { current, blocked } = plan(flow);
    if (current) {
        if (screen.kind === "away" && (closed || (later && !blocked)))
            return { flow: { ...flow, covered: false } };
        return { flow: { ...flow, screen: { kind: "walking" }, pinned: current.id } };
    }
    const away: OnboardingFlow = {
        ...flow,
        screen: { kind: "away" },
        pinned: undefined,
        covered: false,
        joined: answer.cached ? joined : false,
    };
    if (!answer.gates || answer.cached) return { flow: away };
    // A paired phone finishes its own walk. A desktop that had work to
    // do still owes the write on resume, even with no step left to show.
    if (flow.handoff && (flow.handoff !== "desktop" || blocked)) return { flow: away };
    const ticket = tickets + 1;
    // A failed write already returned the reader to the workspace. Retry
    // there without covering it or changing the conversation they opened.
    if (flow.handoff === "desktop" && tickets > 0 && screen.kind === "away")
        return { flow: { ...away, handoff: "submitted", tickets: ticket }, complete: ticket };
    if (joined || screen.kind === "walking" || flow.handoff === "desktop")
        return {
            flow: {
                ...flow,
                handoff: flow.handoff ? "submitted" : undefined,
                screen: { kind: "finishing", ticket },
                pinned: last,
                tickets: ticket,
            },
            complete: ticket,
        };
    if (!tickets && answer.finished === false)
        return { flow: { ...away, tickets: ticket }, complete: ticket };
    return { flow: away };
}

export function step(flow: OnboardingFlow, event: OnboardingEvent): Next {
    const { screen, pinned, passed } = flow;
    switch (event.type) {
        case "opened": {
            const opened: OnboardingFlow = {
                ...flow,
                joined: flow.joined || !!event.joined,
                passed: event.profiled ? new Set(passed).add("profile") : passed,
                closed: false,
            };
            const { current, blocked } = plan(opened);
            return settle({
                ...opened,
                covered: opened.joined || (!!current && (!opened.later || blocked)),
            });
        }
        case "shown":
            return settle({ ...flow, top: event.top });
        case "read": {
            const state = event.desktopHandoff?.state;
            if (state === "complete") {
                return {
                    flow: {
                        ...flow,
                        answer: event,
                        handoff: "complete",
                        pinned: undefined,
                        closed: false,
                        later: false,
                        passed: new Set(),
                        // Our own update can arrive before the response that
                        // chooses a landing. Keep its ticket, clear its step.
                        screen: screen.kind === "walking" ? { kind: "away" } : screen,
                        joined: false,
                        covered: false,
                    },
                };
            }
            if (state !== "desktop" && state !== "paired")
                return settle({
                    ...flow,
                    answer: event,
                    handoff: undefined,
                    screen: flow.handoff && screen.kind === "walking" ? { kind: "away" } : screen,
                    pinned: flow.handoff ? undefined : pinned,
                });
            // Ownership can move to the paired desktop if a new blocker
            // appears. Never inherit a pin or an obligation from disk.
            const previous =
                flow.answer?.cached || flow.handoff === "complete" ? undefined : flow.handoff;
            let handoff = previous ?? "phone";
            if (
                event.retry ||
                (handoff === "phone" &&
                    (state === "desktop" ||
                        event.desktopHandoff?.required ||
                        event.gates?.some(requiredBlocker) ||
                        (state === "paired" && desktopFinishes(event.gates, passed))))
            )
                handoff = "desktop";
            return settle({
                ...flow,
                answer: event,
                handoff,
                pinned: previous ? pinned : undefined,
            });
        }
        case "leave":
            if (screen.kind !== "walking" || pinned !== event.gate) return { flow };
            return settle(
                { ...flow, passed: new Set(passed).add(pinned), pinned: undefined },
                pinned,
            );
        case "exit": {
            // Closing never leaves the server: the reader stays on it, and
            // onboarding returns when the server is opened again.
            if (screen.kind !== "walking") return { flow };
            const exited: OnboardingFlow = {
                ...flow,
                screen: { kind: "away" },
                pinned: undefined,
                later: true,
                closed: plan(flow).blocked,
                joined: false,
                covered: false,
            };
            return flow.handoff === "desktop" && !exited.closed ? settle(exited) : { flow: exited };
        }
        case "completed":
            if (screen.kind !== "finishing" || screen.ticket !== event.ticket) return { flow };
            return settle({
                ...flow,
                joined: false,
                pinned: undefined,
                covered: flow.covered && !!event.agent,
                screen: event.agent ? { kind: "landing", agent: event.agent } : { kind: "away" },
            });
        case "landed":
            return screen.kind === "landing"
                ? { flow: { ...flow, screen: { kind: "away" } } }
                : { flow };
        case "settled":
            return screen.kind === "finishing" && !pinned
                ? { flow }
                : { flow: { ...flow, covered: false } };
    }
}
