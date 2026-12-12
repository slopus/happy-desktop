import { expect, it } from "vitest";
import vectors from "../../../../docs/onboarding-flow/vectors.json";
import {
    start,
    step,
    type OnboardingEvent,
    type OnboardingFlow,
} from "./happyAgentOnboardingFlow.js";
import { happyAgentOnboardingGatesRead } from "./happyAgentOnboardingGates.js";

// Update from happy/docs/onboarding-flow/vectors.json verbatim. See docs/onboarding-flow.md.
function parse(event: string): OnboardingEvent {
    const [type, arg, agent] = event.split(":");
    switch (type) {
        case "opened":
            return {
                type,
                joined: arg === "join" || arg === "profiled",
                profiled: arg === "profiled",
            };
        case "read": {
            if (arg === "legacy") return { type };
            const ids =
                arg === "steps" ? ["profile", "inference"] : arg === "block" ? ["profile"] : [];
            const gates = ids.map((id) => ({
                id,
                requirement: arg === "block" ? "required" : "optional",
                status: "open",
                canComplete: true,
            }));
            return {
                type,
                gates: happyAgentOnboardingGatesRead({ gates }),
                finished: arg === "finished",
            };
        }
        case "leave":
            return { type, gate: arg };
        case "shown":
            return { type, top: arg as OnboardingFlow["top"] };
        case "completed":
            return { type, ticket: Number(arg), agent };
        case "back":
        case "exit":
        case "settled":
        case "landed":
            return { type };
        default:
            throw new Error(event);
    }
}

function view({ screen, pinned, covered }: OnboardingFlow, complete?: number) {
    const name =
        screen.kind === "finishing"
            ? `finishing:${screen.ticket}`
            : screen.kind === "landing"
              ? `landing:${screen.agent}`
              : screen.kind;
    return { screen: name, covered, gate: pinned, complete };
}

it.each(Object.entries(vectors.scenarios))("onboarding: %s", (_, trace) => {
    let flow = start;
    expect(view(flow)).toEqual(vectors.start);
    for (const { event, ...expected } of trace) {
        const next = step(flow, parse(event));
        flow = next.flow;
        expect(view(flow, next.complete), event).toEqual(expected);
    }
});
