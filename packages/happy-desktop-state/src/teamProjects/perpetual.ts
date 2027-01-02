import type { AgentPerpetual } from "happy-desktop-client";

/** A project's thread that does a standing job in rounds, and how it stands between them. */
export type HappyAgentPerpetual = Readonly<Omit<AgentPerpetual, "spent">> & {
    readonly spent: Readonly<AgentPerpetual["spent"]>;
};

/** What a person changes of one. `everyMs: null` lets the thread choose each delay again. */
export type HappyAgentPerpetualChange =
    | { readonly action: "pause" | "resume" | "run_now" | "stop" }
    | { readonly action: "change"; readonly job?: string; readonly everyMs?: number | null };
