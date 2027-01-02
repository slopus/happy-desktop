import type { HappyAgentPerpetual } from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { perpetualRest, perpetualRestText } from "../../src/perpetualText";
import type { HappyAgentPerpetualBarProps } from "../../src/HappyAgentPerpetualBar";
import type { SidebarItem } from "../../src/Sidebar";

/** Every time is told against this moment, so each capture is the same. */
export const PERPETUAL_NOW = 1_760_100_000_000;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

export type PerpetualFixtureState =
    | "asleep"
    | "working"
    | "awaitingInput"
    | "retrying"
    | "paused"
    | "gaveUp";

const resting: HappyAgentPerpetual = {
    state: "active",
    pausedBy: null,
    job: "Read the Stripe and Adyen changelogs. Tell Maya when something in them touches our checkout: what changes, by when, and which of our files it is in. Say nothing otherwise.",
    everyMs: null,
    nextAt: PERPETUAL_NOW + 3 * HOUR + 4 * MINUTE,
    lastStartedAt: PERPETUAL_NOW - 3 * HOUR,
    lastEndedAt: PERPETUAL_NOW - 3 * HOUR + MINUTE,
    lastOutcome: "quiet",
    rounds: 41,
    failures: 0,
    spent: { costUsd: 1.87, tokens: 3_960_000 },
};

const stands: Record<PerpetualFixtureState, Partial<HappyAgentPerpetual>> = {
    asleep: {},
    working: { nextAt: null, lastStartedAt: PERPETUAL_NOW - MINUTE, rounds: 42 },
    awaitingInput: { nextAt: null, lastStartedAt: PERPETUAL_NOW - 20 * MINUTE, rounds: 7 },
    retrying: { nextAt: PERPETUAL_NOW + 20 * MINUTE, lastOutcome: "failed", failures: 3 },
    paused: { state: "paused", pausedBy: "person", nextAt: null, everyMs: 24 * HOUR },
    gaveUp: {
        state: "paused",
        pausedBy: "failures",
        nextAt: null,
        lastOutcome: "failed",
        failures: 8,
    },
};

/** One perpetual thread as its bar takes it, standing as named. */
export function perpetualFixture(
    state: PerpetualFixtureState,
): Pick<HappyAgentPerpetualBarProps, "activity" | "perpetual"> {
    return {
        activity:
            state === "working" ? "running" : state === "awaitingInput" ? "awaitingInput" : "idle",
        perpetual: { ...resting, ...stands[state] },
    };
}

/** The same thread as a row of the threads list. */
export function perpetualRow(
    id: string,
    label: string,
    state: PerpetualFixtureState,
    actor: NonNullable<NonNullable<SidebarItem["report"]>["actor"]>,
): SidebarItem {
    const { activity, perpetual } = perpetualFixture(state);
    const row = { id, kind: "workspace", label, labelShimmer: false, depth: 0 } as const;
    if (activity !== "idle")
        return {
            ...row,
            status: activity === "running" ? "working" : "awaitingInput",
            report: {
                status:
                    activity === "running"
                        ? t().shell.perpetual.round({ count: perpetual.rounds })
                        : t().conversation.activityPanel.threadStatus.awaitingInput,
                time: activity === "running" ? "now" : "20m",
                actor,
            },
        };
    const text = perpetualRestText(perpetual, PERPETUAL_NOW);
    return {
        ...row,
        report: { status: text, rest: perpetualRest(perpetual), text, time: "3h", actor },
    };
}
