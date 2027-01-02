import { expect, it, vi } from "vitest";
import type { HappyAgentWorkspaceClient } from "./happyAgentClient.js";
import type { HappyAgentSessionListSnapshot } from "./happyAgentSessionListStore.js";
import type { HappyAgentBot, HappyAgentBotId, HappyAgentWorktreeId } from "./happyAgentTypes.js";
import { happyAgentWorkspaceStoreCreate } from "./happyAgentWorkspaceStore.js";

/* The conversation onboarding names opens even while its transcript is empty. */

function inert(): unknown {
    return new Proxy(() => undefined, {
        get: (_target, property) =>
            property === "then"
                ? undefined
                : property === Symbol.iterator
                  ? function* () {}
                  : inert(),
        apply: () => undefined,
    });
}

function bot(id: string, fields: Partial<HappyAgentBot>): HappyAgentBot {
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
        ...fields,
    };
}

const CHIEF = bot("chief", {
    name: "Chief of Staff",
    kind: "personal",
    systemKey: "chief_of_staff",
    editable: false,
});

function store() {
    const list = {
        projects: { type: "ready", value: [] },
        bots: [CHIEF],
        botsCreating: [],
        archivedSessions: [],
        catalogRevision: 1,
        sessionCreateFailures: new Map(),
        worktreeCreateFailures: new Map(),
        projectCreateFailures: new Map(),
        subtaskFailures: new Map(),
        tasks: [],
        taskDirectory: [],
        tasksArchived: [],
        tasksJoining: new Set(),
        taskFailures: new Map(),
    } as unknown as HappyAgentSessionListSnapshot;
    const loading = { type: "loading" } as const;
    const client = new Proxy(
        {
            models: {
                get: () => loading,
                load: () => new Promise(() => undefined),
                subscribe: () => () => undefined,
            },
            sessionList: () =>
                new Proxy(
                    {
                        get: () => list,
                        subscribe: () => () => undefined,
                        botFailureDismiss: () => undefined,
                    },
                    {
                        get: (target, property) =>
                            property in target ? target[property as keyof typeof target] : inert(),
                    },
                ),
            chat: () => new Promise(() => undefined),
            openInTargetsRead: () => new Promise(() => undefined),
            workspaceFilesSubscribe: () => () => undefined,
        } as Record<PropertyKey, unknown>,
        { get: (target, property) => (property in target ? target[property] : inert()) },
    ) as unknown as HappyAgentWorkspaceClient;
    const workspace = happyAgentWorkspaceStoreCreate(client, {});
    const unsubscribe = workspace.subscribe(() => undefined);
    return { workspace, unsubscribe };
}

it("opens the named conversation after a bounded grace even if its transcript is empty", async () => {
    vi.useFakeTimers();
    const { workspace, unsubscribe } = store();
    try {
        const open = vi.fn(
            ({
                sessionId,
                groupId,
            }: import("./happyAgentSessionListStore.js").HappyAgentSessionLocation) =>
                workspace.conversationOpen(sessionId, groupId),
        );
        const signal = new AbortController().signal;
        const resolved = vi.fn();
        const opening = workspace
            .onboardingConversationOpen(CHIEF.conversation.id, open, signal)
            .then(resolved);
        await vi.advanceTimersByTimeAsync(5_999);
        expect(open).toHaveBeenCalledExactlyOnceWith({
            sessionId: CHIEF.conversation.id,
            groupId: CHIEF.workspaceId,
        });
        expect(workspace.get().conversation.type).toBe("ready");
        expect(resolved).not.toHaveBeenCalled();
        await vi.advanceTimersByTimeAsync(1);
        await opening;
        expect(resolved).toHaveBeenCalledOnce();
    } finally {
        unsubscribe();
        vi.useRealTimers();
    }
});
