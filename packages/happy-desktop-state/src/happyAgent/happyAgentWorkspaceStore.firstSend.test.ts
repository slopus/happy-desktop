import type { DaemonConfig } from "happy-desktop-client";
import { HappyAgentApiError } from "happy-desktop-client";
import { afterEach, expect, it, vi } from "vitest";
import type { CloudJournal, CloudOutgoing } from "../happyAgentConnection/cloudOutbox.js";
import { connectHappyAgent } from "../happyAgentConnection/connectHappyAgent.js";
import { happyAgentTaskContentsCreate } from "../taskContent/taskContents.js";
import { fakeHappyAgentDaemonCreate } from "../testing/fakeHappyAgentDaemon.js";
import { happyAgentChatStoreCreate } from "./happyAgentChatStore.js";
import type { HappyAgentWorkspaceClient } from "./happyAgentClient.js";
import { happyAgentModelCatalogProject } from "./happyAgentProject.js";
import type { HappyAgentSessionListSnapshot } from "./happyAgentSessionListStore.js";
import type { HappyAgentGroupId, HappyAgentSessionId, HappyAgentTask } from "./happyAgentTypes.js";
import { happyAgentWorkspaceStoreCreate } from "./happyAgentWorkspaceStore.js";

/* A conversation opens with its first message, and only once the server took
 * it: until then the message stays in the composer and nothing else changes. */

const GROUP = "ws_first" as HappyAgentGroupId;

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
const over = (target: Record<PropertyKey, unknown>) =>
    new Proxy(target, {
        get: (held, property) => (property in held ? held[property] : inert()),
    });

const closers: (() => void)[] = [];
afterEach(() => {
    for (const close of closers.splice(0)) close();
    vi.useRealTimers();
});

function journalCreate() {
    const items = new Map<string, CloudOutgoing>();
    const journal: CloudJournal = {
        read: async (agentId) =>
            [...items.values()].filter((item) => !agentId || item.agentId === agentId),
        append: async (item, first) => {
            items.set(item.id, structuredClone(item));
            if (first) items.set(first.id, structuredClone(first));
        },
        update: async (item) => {
            if (!items.has(item.id)) return false;
            items.set(item.id, structuredClone(item));
            return true;
        },
        remove: async (id) => items.delete(id),
        subscribe: () => () => undefined,
        exclusive: (_agentId, _signal, work) => work(),
    };
    return { items, journal };
}

/** A draft thread open on a Happy Cloud server whose sends answer when told to. */
async function open() {
    const daemon = fakeHappyAgentDaemonCreate();
    const agentId = daemon.taskSeed({ id: "task_first", name: "First", joinedKey: "5" }).agent
        .id as HappyAgentSessionId;
    const bootstrap = daemon.client.getDesktopBootstrap;
    daemon.client.getDesktopBootstrap = async (...args) => {
        const source = await bootstrap(...args);
        return {
            ...source,
            projects: [],
            workspaces: [],
            health: { ...source.health!, instanceId: "cloud-one" },
            profile: { ...source.profile, userId: "member-one" },
        };
    };
    const send = daemon.client.sendMessage;
    const sends: { readonly take: () => void; readonly refuse: () => void }[] = [];
    daemon.client.sendMessage = (...args) =>
        new Promise((resolve, reject) => {
            sends.push({
                take: () => void send(...args).then(resolve, reject),
                refuse: () => reject(new HappyAgentApiError(422, "No room left.", "no_room", null)),
            });
        });
    const { items, journal } = journalCreate();
    const connection = connectHappyAgent({
        endpoint: "http://cloud.test/",
        token: "fixture",
        now: () => Date.now(),
        client: daemon.client,
        happyCloud: true,
        cloudJournal: () => journal,
    });
    const groups = connection.connectGroups({ onChange: () => undefined });
    await vi.waitFor(() => expect(groups.state().connection).toBe("live"));
    const store = happyAgentChatStoreCreate(agentId, {
        catalog: happyAgentModelCatalogProject(daemon.configGet()),
        transcriptConnect: (options) => {
            const session = connection.connectSession({
                sessionId: options.sessionId,
                onChange: (elements, state) => options.onChange(elements, state, []),
                onError: options.onError,
            });
            return { close: () => session.close(), loadMore: (token) => session.loadMore(token) };
        },
        connectActions: connection,
        connectMutationSubscribe: () => () => undefined,
    });
    const list = {
        projects: { type: "ready", value: [] },
        bots: [],
        botsCreating: [],
        archivedSessions: [],
        catalogRevision: 1,
        sessionCreateFailures: new Map(),
        worktreeCreateFailures: new Map(),
        projectCreateFailures: new Map(),
        subtaskFailures: new Map(),
        tasks: [
            {
                id: "task_first",
                workspaceId: GROUP,
                name: "First",
                draft: true,
                conversation: {
                    id: agentId,
                    title: "First",
                    subtitle: "",
                    updatedAt: 1,
                    activity: "idle",
                    participants: [],
                },
                subtasks: [],
                owner: null,
                ownerLeftAt: null,
                path: "/tasks/first",
                displayPath: "~/tasks/first",
                createdAt: 1,
                archived: false,
                canArchive: true,
                layout: null,
                membership: { orderKey: "a1" },
            } as unknown as HappyAgentTask,
        ],
        taskDirectory: [],
        tasksArchived: [],
        tasksJoining: new Set(),
        taskFailures: new Map(),
    } as unknown as HappyAgentSessionListSnapshot;
    const contents = happyAgentTaskContentsCreate({
        request: (() => Promise.reject(new Error("Nothing to read"))) as never,
        client: { endpoint: "http://cloud.test", getUsers: () => Promise.reject(new Error()) },
        sync: inert() as never,
        artifacts: { client: inert() as never },
        configFollow: (listener) => {
            listener({ featureFlags: [], taskContentKinds: [] } as unknown as DaemonConfig);
            return () => undefined;
        },
    });
    const creates: { readonly made: () => void; readonly refused: (error: Error) => void }[] = [];
    const client = over({
        happyCloud: true,
        models: {
            get: () => ({ type: "loading" }),
            load: () => new Promise(() => undefined),
            subscribe: () => () => undefined,
        },
        sessionList: () =>
            over({
                get: () => list,
                subscribe: () => () => undefined,
                sessionWriteRefusal: () => undefined,
                taskCreate: () => {
                    const created = new Promise<void>((made, refused) => {
                        creates.push({ made, refused });
                    });
                    return {
                        location: { groupId: "ws_project", sessionId: "agent_project" },
                        created,
                    };
                },
            }),
        memory: over({
            carriedDraftRead: () => undefined,
            quoteDraftRead: () => undefined,
            groupDraftRead: () => undefined,
        }),
        chat: () => Promise.resolve({ store, [Symbol.dispose]: () => undefined }),
        taskContents: () => contents.store,
        taskContentsWriter: () => contents.writer,
        teamProjects: () => undefined,
        openInTargetsRead: () => new Promise(() => undefined),
        workspaceFilesSubscribe: () => () => undefined,
    }) as unknown as HappyAgentWorkspaceClient;
    const workspace = happyAgentWorkspaceStoreCreate(client, {});
    closers.push(
        workspace.subscribe(() => undefined),
        () => connection.close(),
    );
    workspace.conversationOpen(agentId, GROUP);
    const conversation = () => {
        const { conversation: shown } = workspace.get();
        if (shown.type !== "ready") throw new Error("The conversation is not open");
        return shown.value;
    };
    await vi.waitFor(() => expect(store.get().ready).toBe(true));
    return {
        workspace,
        contents: contents.store,
        store,
        items,
        sends,
        creates,
        conversation,
        composer: () => conversation().composer.get(),
        write: (text: string) => workspace.composerTextUpdate(agentId, text),
        /** Every message and draft the window showed from here on. */
        shown: () => {
            const states: string[] = [];
            const read = () => {
                const { entries } = conversation();
                const state = `${conversation().composer.get().text || "-"}|${entries.length}`;
                if (states.at(-1) !== state) states.push(state);
            };
            read();
            closers.push(workspace.subscribe(read));
            return states;
        },
    };
}

it("keeps a first message in the composer until the server took it, then moves it once", async () => {
    const { workspace, sends, composer, conversation, write, shown } = await open();
    write("Plan the launch");
    const states = shown();
    workspace.composerTextSubmit();
    workspace.composerTextSubmit();
    await vi.waitFor(() => expect(sends).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(composer()).toMatchObject({
        text: "Plan the launch",
        submission: { status: "pending" },
    });
    expect(conversation()).toMatchObject({ entries: [], sendHeld: true, running: false });
    // Written while it is on its way: it is the next message.
    write("Plan the launch, then book the room");
    workspace.composerTextSubmit();

    sends[0]!.take();
    await vi.waitFor(() => expect(conversation().entries).toHaveLength(1));
    expect(composer()).toMatchObject({
        text: ", then book the room",
        submission: { status: "idle" },
    });
    expect(conversation().sendHeld).toBeUndefined();
    expect(sends).toHaveLength(1);
    // Never a frame with the message in neither place.
    expect(states).not.toContain("-|0");
    expect(states).not.toContain(", then book the room|0");
});

it("keeps a refused first message in the composer with the reason, and sends it again", async () => {
    const { workspace, sends, items, store, composer, conversation, write } = await open();
    write("Plan the launch");
    workspace.composerTextSubmit();
    await vi.waitFor(() => expect(sends).toHaveLength(1));
    sends[0]!.refuse();
    await vi.waitFor(() => expect(composer().submission.status).toBe("failed"));
    expect(composer()).toMatchObject({
        text: "Plan the launch",
        submission: { error: { message: expect.stringContaining("No room left") } },
    });
    expect(conversation().entries).toEqual([]);
    expect(conversation().sendHeld).toBeUndefined();
    // Nothing is left to go out on its own, and a restart finds the draft.
    await vi.waitFor(() => expect(items.size).toBe(0));
    expect(store.get().delivery).toBeUndefined();
    expect(store.get().draft).toBe("Plan the launch");

    workspace.composerTextSubmit();
    await vi.waitFor(() => expect(sends).toHaveLength(2));
    sends[1]!.take();
    await vi.waitFor(() => expect(conversation().entries).toHaveLength(1));
    expect(composer().text).toBe("");
    expect(store.get().draft ?? "").toBe("");
});

it("lets later messages leave the composer as soon as this device holds them", async () => {
    const { workspace, sends, composer, conversation, write } = await open();
    write("First");
    workspace.composerTextSubmit();
    await vi.waitFor(() => expect(sends).toHaveLength(1));
    sends[0]!.take();
    await vi.waitFor(() => expect(conversation().entries).toHaveLength(1));
    write("Second");
    workspace.composerTextSubmit();
    await vi.waitFor(() => expect(conversation().entries).toHaveLength(2));
    await vi.waitFor(() => expect(composer().text).toBe(""));
    await vi.waitFor(() => expect(sends).toHaveLength(2));
});

it("answers where a project opens only once it was made, however slow", async () => {
    const { workspace, contents, creates } = await open();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    let opens: unknown = "waiting";
    const options = { private: false, scope: "task_first" };
    void workspace.taskContentMake("project", options).then((at) => (opens = at));
    void workspace.taskContentMake("project", options);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(opens).toBe("waiting");
    expect(creates).toHaveLength(1);
    expect(contents.get().makeWaiting).toEqual({ scope: "task_first", kind: "project" });
    creates[0]!.made();
    await vi.advanceTimersByTimeAsync(0);
    expect(opens).toEqual({ groupId: "ws_project" });
    expect(contents.get().makeWaiting).toBeUndefined();

    let refused: unknown = "waiting";
    void workspace.taskContentMake("project", options).then((at) => (refused = at));
    creates[1]!.refused(new Error("Not now"));
    await vi.advanceTimersByTimeAsync(0);
    expect(refused).toBeUndefined();
    expect(contents.get()).toMatchObject({ makeFailure: { scope: "task_first" } });
});
