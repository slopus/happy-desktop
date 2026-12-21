import { expect, it, vi } from "vitest";
import { botAccessChangedRead } from "../happyAgentConnection/clusterBot.js";
import { HAPPY_AGENT_BOT_DISABLED_REFUSAL } from "./happyAgentGroupAccess.js";
import {
    happyAgentSessionListStoreCreate,
    type HappyAgentSessionCatalogSnapshot,
    type HappyAgentSessionListDeps,
} from "./happyAgentSessionListStore.js";
import type {
    HappyAgentBot,
    HappyAgentBotId,
    HappyAgentSessionId,
    HappyAgentWorktreeId,
} from "./happyAgentTypes.js";

const BOT: HappyAgentBot = {
    id: "bot_support" as HappyAgentBotId,
    workspaceId: "ws_support" as HappyAgentWorktreeId,
    conversation: {
        id: "ses_support",
        title: "Support",
        subtitle: "~/Bots/support",
        updatedAt: 1_763_999_000_000,
        activity: "idle",
        participants: [],
    },
    name: "Support",
    username: "support",
    orderKey: "a",
    path: "/Users/happy/Bots/support",
    displayPath: "~/Bots/support",
    subtasks: [],
};

/** A list over a catalog the test replaces, as the connection does on `bot.access.changed`. */
function listCreate() {
    let bot = BOT;
    let notify: (() => void) | undefined;
    const snapshot = (): HappyAgentSessionCatalogSnapshot => ({
        catalog: { bots: [bot], chiefOfStaff: null, projects: [], tasks: [], worktrees: [] },
        sessions: [],
        archivedSessions: [],
    });
    const deps = {
        client: {},
        catalogSource: {
            read: () => Promise.resolve(snapshot()),
            subscribe: (listener: () => void) => {
                notify = listener;
                return () => undefined;
            },
            [Symbol.dispose]: () => undefined,
        },
        connectActions: {},
        connectMutationSubscribe: () => () => undefined,
    } as unknown as HappyAgentSessionListDeps;
    return {
        list: happyAgentSessionListStoreCreate(deps),
        botReplace(next: HappyAgentBot): void {
            bot = next;
            notify?.();
        },
    };
}

it("refuses a bot conversation the policies took, and opens it again when given back", async () => {
    const { list, botReplace } = listCreate();
    const unsubscribe = list.subscribe(() => undefined);
    await vi.waitFor(() => expect(list.get().bots).toHaveLength(1));
    const session = "ses_support" as HappyAgentSessionId;
    expect(list.groupConversationRefusal(BOT.workspaceId, session)).toBeUndefined();

    botReplace({ ...BOT, disabledAt: 1_765_000_000_000 });
    await vi.waitFor(() => expect(list.get().bots[0]?.disabledAt).toBe(1_765_000_000_000));
    // Still listed, so its history stays to read; nothing new is taken.
    expect(list.groupConversationRefusal(BOT.workspaceId, session)).toBe(
        HAPPY_AGENT_BOT_DISABLED_REFUSAL,
    );
    expect(list.groupWriteRefusal(BOT.workspaceId, session)).toBe(HAPPY_AGENT_BOT_DISABLED_REFUSAL);

    botReplace(BOT);
    await vi.waitFor(() => expect(list.get().bots[0]?.disabledAt).toBeUndefined());
    expect(list.groupConversationRefusal(BOT.workspaceId, session)).toBeUndefined();
    unsubscribe();
    list[Symbol.dispose]();
});

it("reads bot.access.changed as the cluster sends it", () => {
    expect(
        botAccessChangedRead({
            conversation: {
                botId: "bot_support",
                agentId: "ses_support",
                disabled: true,
                disabledAt: 1_765_000_000_000,
            },
        }),
    ).toEqual({
        botId: "bot_support",
        agentId: "ses_support",
        disabled: true,
        disabledAt: 1_765_000_000_000,
    });
    expect(
        botAccessChangedRead({
            conversation: {
                botId: "bot_support",
                agentId: "ses_support",
                disabled: false,
                disabledAt: null,
            },
        }),
    ).toEqual({ botId: "bot_support", agentId: "ses_support", disabled: false, disabledAt: null });
    expect(botAccessChangedRead({ conversation: { botId: "bot_support" } })).toBeUndefined();
    expect(botAccessChangedRead(null)).toBeUndefined();
});
