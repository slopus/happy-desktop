import {
    happyAgentOnboardingGateShown,
    happyAgentOnboardingGateStop,
    type HappyAgentOnboardingGate,
} from "./happyAgentOnboardingGates.js";

/** The connection's walk. See docs/onboarding-flow.md for how Desktop presents it. */
type Top = "home" | "walk" | "other";
type Screen =
    | { readonly kind: "away" | "walking" | "leaving" }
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
      }
    | { type: "leave"; gate: string }
    | { type: "completed"; ticket: number; agent?: string }
    | { type: "back" | "exit" | "settled" | "landed" };

export interface OnboardingFlow {
    readonly screen: Screen;
    readonly top: Top;
    readonly answer?: Extract<OnboardingEvent, { type: "read" }>;
    readonly pinned?: string;
    readonly passed: ReadonlySet<string>;
    readonly joined: boolean;
    readonly later: boolean;
    readonly covered: boolean;
    readonly tickets: number;
}

export const start: OnboardingFlow = {
    screen: { kind: "away" },
    top: "other",
    passed: new Set(),
    joined: false,
    later: false,
    covered: false,
    tickets: 0,
};

export function plan({ answer, pinned, passed }: OnboardingFlow) {
    const gates = answer?.gates ?? [];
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
        previous: current && sequence[sequence.indexOf(current.id) - 1],
        blocked: !!blocker,
    };
}

interface Next {
    flow: OnboardingFlow;
    complete?: number;
}

function settle(flow: OnboardingFlow, last = flow.pinned): Next {
    const { screen, top, answer, joined, later, tickets } = flow;
    if (!answer || (screen.kind !== "walking" && (screen.kind !== "away" || top === "other")))
        return { flow };
    const { current, blocked } = plan(flow);
    if (current) {
        if (screen.kind === "away" && later && !blocked)
            return { flow: { ...flow, covered: false } };
        return { flow: { ...flow, screen: { kind: "walking" }, pinned: current.id } };
    }
    const away: OnboardingFlow = {
        ...flow,
        screen: { kind: "away" },
        pinned: undefined,
        covered: false,
        joined: false,
    };
    if (!answer.gates) return { flow: away };
    const ticket = tickets + 1;
    if (joined || screen.kind === "walking")
        return {
            flow: { ...flow, screen: { kind: "finishing", ticket }, pinned: last, tickets: ticket },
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
                ...(screen.kind === "leaving"
                    ? { screen: { kind: "away" }, pinned: undefined }
                    : {}),
            };
            const { current, blocked } = plan(opened);
            return settle({
                ...opened,
                covered: opened.joined || (!!current && (!opened.later || blocked)),
            });
        }
        case "shown":
            return settle({ ...flow, top: event.top });
        case "read":
            return settle({ ...flow, answer: event });
        case "leave":
            if (screen.kind !== "walking" || pinned !== event.gate) return { flow };
            return settle(
                { ...flow, passed: new Set(passed).add(pinned), pinned: undefined },
                pinned,
            );
        case "exit":
        case "back": {
            if (screen.kind !== "walking") return { flow };
            const { previous, blocked } = plan(flow);
            if (event.type === "back" && previous) return { flow: { ...flow, pinned: previous } };
            if (blocked) return { flow: { ...flow, screen: { kind: "leaving" } } };
            return {
                flow: {
                    ...flow,
                    screen: { kind: "away" },
                    pinned: undefined,
                    later: true,
                    joined: false,
                    covered: false,
                },
            };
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
