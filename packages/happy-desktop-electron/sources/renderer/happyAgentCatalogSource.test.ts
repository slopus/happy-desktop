import type { BotGroup, HappyAgentConnection, TaskGroup } from "happy-desktop-state";
import { expect, it } from "vitest";
import { happyAgentCatalogSourceCreate } from "./happyAgentCatalogSource";

/* What the server says the reader may change reaches the window, which greys
 * out Edit by it: an answer lost here reads as one that was never given. */

const session = (id: string) => ({
    id,
    title: id,
    updatedAt: 1,
    status: "idle",
    participants: [],
});

it("carries whether the reader may edit each task and bot", async () => {
    const task = (id: string, extra: Partial<TaskGroup>) =>
        ({
            id,
            workspaceId: `ws_${id}`,
            name: id,
            path: "",
            createdAt: 1,
            archived: false,
            canArchive: false,
            owner: null,
            ownerLeftAt: null,
            session: session(id),
            subtasks: [],
            ...extra,
        }) as unknown as TaskGroup;
    const bot = {
        id: "bot",
        workspaceId: "ws_bot",
        name: "bot",
        username: "bot",
        orderKey: "1",
        path: "",
        canRename: false,
        canEdit: true,
        session: session("ses_bot"),
        subtasks: [],
    } as unknown as BotGroup;
    const source = happyAgentCatalogSourceCreate(
        {
            connectGroups: ({ onChange }: Parameters<HappyAgentConnection["connectGroups"]>[0]) => {
                queueMicrotask(() =>
                    onChange(
                        [],
                        { sessionsComplete: true, chiefOfStaff: null } as never,
                        [bot],
                        [task("locked", { canEdit: false }), task("silent", {})],
                        undefined as never,
                    ),
                );
                return { close: () => undefined };
            },
        } as unknown as HappyAgentConnection,
        "https://cloud.test",
    );
    const {
        catalog: { tasks, bots },
    } = await source.read();
    source[Symbol.dispose]();
    expect(tasks.find((entry) => entry.id === "locked")?.canEdit).toBe(false);
    expect(tasks.find((entry) => entry.id === "silent")).not.toHaveProperty("canEdit");
    expect(bots[0]).toMatchObject({ canRename: false, canEdit: true });
});
