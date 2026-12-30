import { expect, it } from "vitest";
import { happyAgentTaskContentConfigRead, happyAgentTaskContentRead } from "./taskContentRead.js";

/* Each kind a task can hold is behind its own flag, and quests are shown but
 * never offered. A kind or a format this app does not know is a plain task. */

const kind = (name: string, format = 1) => ({ kind: name, format });
const read = (featureFlags: readonly string[], taskContentKinds: readonly object[]) =>
    happyAgentTaskContentConfigRead({ config: { featureFlags, taskContentKinds } });

it("shows quests by the quests flag alone, and offers only what a person makes", () => {
    const documents = [kind("document"), kind("todo_list")];
    expect(read(["quests"], [kind("quest")])).toEqual({ shown: ["quest"], offered: [] });
    expect(read(["documents"], documents)).toEqual({
        shown: ["document", "todo_list"],
        offered: ["document", "todo_list"],
    });
    expect(read(["documents", "quests"], [...documents, kind("quest")])).toEqual({
        shown: ["document", "todo_list", "quest"],
        offered: ["document", "todo_list"],
    });
    expect(read([], [])).toEqual({ shown: [], offered: [] });
    expect(happyAgentTaskContentConfigRead(undefined)).toEqual({ shown: [], offered: [] });
});

it("reads a quest from its task, and a newer format or an unknown kind as a plain task", () => {
    const about = { ...kind("quest"), id: "agent1" };
    expect(happyAgentTaskContentRead(about)).toEqual({ kind: "quest", agentId: "agent1" });
    expect(happyAgentTaskContentRead({ ...about, format: 2 })).toBeUndefined();
    expect(happyAgentTaskContentRead({ ...about, kind: "saga" })).toBeUndefined();
    expect(happyAgentTaskContentRead(undefined)).toBeUndefined();
});
