import {
    happyAgentOnboardingGateShown,
    happyAgentOnboardingGateStands,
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
          /** The onboarding chat is open: its cards ask for the steps, and it completes setup. */
          chatOpen?: boolean;
          /** A kept answer may draw a step but cannot authorize a write. */
          cached?: boolean;
          /** First fresh answer after a failed completion's backoff. */
          retry?: boolean;
      }
    | { type: "leave"; gate: string }
    /** The onboarding chat's newest open card asks for this step: the walk goes to it. */
    | { type: "offered"; gate: string }
    | { type: "completed"; ticket: number; agent?: string }
    | { type: "exit" | "settled" | "landed" };

export interface OnboardingFlow {
    readonly screen: Screen;
    readonly top: Top;
    readonly answer?: Extract<OnboardingEvent, { type: "read" }>;
    /**
     * Who owes completion on a QR target, then whether it was sent or
     * confirmed. `chat` while the onboarding chat is open: it asks for any
     * step, not only blockers, and completes setup itself.
     */
    readonly handoff?: "chat" | "phone" | "desktop" | "submitted" | "complete";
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

export function plan({ answer, pinned, passed, handoff }: OnboardingFlow) {
    const gates = answer?.gates ?? [];
    if (handoff && handoff !== "chat") {
        // Keep the whole answer for observers, but never replay the phone's
        // walk. An AI sign-in unlocks Continue on the step already on screen.
        const steps =
            handoff === "complete"
                ? []
                : gates.filter(
                      (gate) =>
                          requiredBlocker(gate) ||
                          (gate.kind === "inference" &&
                              gate.id === pinned &&
                              gate.requirement === "required" &&
                              gate.status === "done"),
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
            if (
                event.chatOpen &&
                (state === "desktop" || state === "paired" || state === "complete")
            )
                return settle({
                    ...flow,
                    answer: event,
                    handoff: "chat",
                    pinned: !flow.handoff || flow.handoff === "chat" ? pinned : undefined,
                });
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
                flow.answer?.cached || flow.handoff === "complete" || flow.handoff === "chat"
                    ? undefined
                    : flow.handoff;
            let handoff = previous ?? "phone";
            if (
                event.retry ||
                (handoff === "phone" &&
                    (state === "desktop" ||
                        event.desktopHandoff?.required ||
                        event.gates?.some(requiredBlocker)))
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
        case "offered": {
            // The chat's agent offers steps in its own order, and a card only
            // works on the step the walk is on: the walk follows the card. On a
            // QR target it also comes back for a card once it had no step left.
            const chat = flow.handoff === "chat";
            if (flow.handoff && !chat) return { flow };
            const follows =
                screen.kind === "walking" ||
                (chat && screen.kind === "away" && flow.top !== "other");
            if (!follows || pinned === event.gate) return { flow };
            const gate = flow.answer?.gates?.find((gate) => gate.id === event.gate);
            if (!gate) return { flow };
            // A card that stands until Continue keeps its step once it is done,
            // as after a restart between connecting an account and Continue.
            const stands =
                happyAgentOnboardingGateStands(gate) &&
                gate.status === "done" &&
                happyAgentOnboardingGateStop(gate);
            if (!stands && !happyAgentOnboardingGateShown(gate)) return { flow };
            return { flow: { ...flow, screen: { kind: "walking" }, pinned: gate.id } };
        }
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
