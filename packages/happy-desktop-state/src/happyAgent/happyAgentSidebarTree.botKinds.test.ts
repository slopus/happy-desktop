import { expect, it } from "vitest";
import { happyAgentSidebarTree } from "./happyAgentSidebarTree.js";
import type {
    HappyAgentBot,
    HappyAgentBotId,
    HappyAgentBotKind,
    HappyAgentWorktreeId,
} from "./happyAgentTypes.js";

/*
 * Every bot is listed under Bots: Happy Cloud's, which are all personal, and a
 * Happy Agent daemon's, which carry no kind.
 */

function bot(id: string, kind?: HappyAgentBotKind, systemKey?: string): HappyAgentBot {
    return {
        id: id as HappyAgentBotId,
        workspaceId: `ws_${id}` as HappyAgentWorktreeId,
        conversation: {
            id: `ses_${id}`,
            title: id,
            subtitle: "",
            updatedAt: 1,
            activity: "idle",
            participants: [],
        },
        subtasks: [],
        name: id,
        username: id,
        orderKey: id,
        path: `/bots/${id}`,
        displayPath: `/bots/${id}`,
        ...(kind === undefined ? {} : { kind }),
        ...(systemKey === undefined ? {} : { systemKey }),
    };
}

it("lists Happy Cloud's personal bots, the Chief of Staff among them, under Bots", () => {
    const chief = bot("chief", "personal", "chief_of_staff");
    const writer = bot("writer", "personal");
    const tree = happyAgentSidebarTree({ bots: [chief, writer], projects: [] });
    expect(tree.bots).toEqual([chief, writer]);
});

it("leaves a daemon's bots, which carry no kind, exactly where they were", () => {
    const bots = [bot("chief", undefined, "chief_of_staff"), bot("helper")];
    const tree = happyAgentSidebarTree({ bots, projects: [] });
    // The very array it was given, so nothing under Bots re-renders.
    expect(tree.bots).toBe(bots);
});
