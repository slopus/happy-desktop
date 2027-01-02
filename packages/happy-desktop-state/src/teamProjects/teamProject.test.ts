import { expect, it } from "vitest";
import type { HappyAgentTask } from "../happyAgent/happyAgentTypes.js";
import { happyAgentTeamProjectActivity } from "./teamProject.js";

/* A project in the sidebar works while its reader's own main agent does. */

interface States {
    readonly coordinator?: string;
    readonly mine?: string;
    readonly mineThread?: string;
    readonly bobs?: string;
    readonly bobsThread?: string;
}

const conversation = (activity = "idle") => ({ activity });
const project = ({ coordinator, mine, mineThread, bobs, bobsThread }: States) =>
    ({
        owner: { userId: "ann" },
        conversation: conversation(coordinator),
        subtasks: [
            {
                member: true,
                actsForUserId: "ann",
                conversation: conversation(mine),
                subtasks: [
                    {
                        // A thread of hers acts for her too, and is no main agent.
                        actsForUserId: "ann",
                        conversation: conversation(mineThread),
                        subtasks: [],
                    },
                ],
            },
            {
                member: true,
                actsForUserId: "bob",
                conversation: conversation(bobs),
                subtasks: [
                    {
                        actsForUserId: "bob",
                        conversation: conversation(bobsThread),
                        subtasks: [],
                    },
                ],
            },
        ],
    }) as unknown as HappyAgentTask;
const forAnn = (states: States) => happyAgentTeamProjectActivity(project(states), "ann");

it("works while the reader's own agent does", () => {
    expect(forAnn({ mine: "running" })).toBe("running");
    expect(forAnn({ mine: "waiting" })).toBe("waiting");
    expect(forAnn({})).toBe("idle");
});

it("does not work for a thread, the coordinator or someone else's agent", () => {
    for (const states of [
        { mineThread: "running" },
        { coordinator: "running" },
        { bobs: "running" },
        { bobsThread: "waiting" },
    ] satisfies States[])
        expect(forAnn(states)).toBe("idle");
});

it("stops when the reader's own agent finishes, though its thread goes on", () => {
    expect(forAnn({ mine: "running", mineThread: "running" })).toBe("running");
    expect(forAnn({ mine: "idle", mineThread: "running" })).toBe("idle");
});

it("asks for an answer where an agent that acts for the reader waits for one", () => {
    for (const states of [
        { mine: "awaitingInput" },
        { mine: "running", mineThread: "awaitingInput" },
        { coordinator: "awaitingInput" },
    ] satisfies States[])
        expect(forAnn(states)).toBe("awaitingInput");
    const others = { bobs: "awaitingInput", bobsThread: "awaitingInput" };
    expect(forAnn(others)).toBe("idle");
    expect(forAnn({ ...others, mine: "running" })).toBe("running");
    // The coordinator asks the project's owner alone.
    const asks = project({ coordinator: "awaitingInput" });
    expect(happyAgentTeamProjectActivity(asks, "bob")).toBe("idle");
});

it("does not work for a reader with no agent there", () => {
    const states = { mine: "running", coordinator: "running" };
    expect(happyAgentTeamProjectActivity(project(states), "mia")).toBe("idle");
    expect(happyAgentTeamProjectActivity(project(states), undefined)).toBe("idle");
});
