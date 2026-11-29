import { afterEach, expect, it, vi } from "vitest";
import { connectHappyAgent } from "./connectHappyAgent.js";
import { MessageRefusedError } from "./errors.js";
import { happyAgentChatStoreCreate } from "../happyAgent/happyAgentChatStore.js";
import { happyAgentModelCatalogProject } from "../happyAgent/happyAgentProject.js";
import type { HappyAgentSessionId } from "../happyAgent/happyAgentTypes.js";
import { MINIMUM_HAPPY_AGENT_VERSION } from "./compatibility.js";
import {
    HAPPY_AGENT_PROTOCOL_VERSION,
    HappyAgentApiError,
    HappyAgentClient,
    MESSAGE_PARTIAL_GRACE_MS,
    type Message,
    type MessageMode,
    type Question,
} from "@slopus/happy-agent-client";
import type {
    ChatDelta,
    ChatElement,
    GroupsState,
    MutationRejectedDelta,
    ProjectGroup,
    HappyAgentConnection,
    SessionState,
    TaskGroup,
} from "./types.js";
import { sidebarReadAheadOrder } from "./types.js";
import {
    fakeAgentMessage,
    fakeHappyAgentDaemonCreate,
    fakeRun,
    fakeUserMessage,
    type FakeHappyAgentDaemon,
} from "../testing/fakeHappyAgentDaemon.js";

interface Harness {
    daemon: FakeHappyAgentDaemon;
    connection: HappyAgentConnection;
    waits: number[];
    rejections: MutationRejectedDelta[];
}

const openConnections: HappyAgentConnection[] = [];

afterEach(() => {
    for (const connection of openConnections.splice(0)) connection.close();
});

function harnessOpen(
    daemon = fakeHappyAgentDaemonCreate(),
    options: {
        readonly memberProfileRequired?: boolean;
        readonly preloadedSessions?: number;
        /** Holds a wait of its own; `undefined` leaves it to pass at once, as every other does. */
        readonly wait?: (milliseconds: number) => Promise<void> | undefined;
    } = {},
): Harness {
    const waits: number[] = [];
    const rejections: MutationRejectedDelta[] = [];
    const connection = connectHappyAgent({
        ...options,
        endpoint: "http://happy-agent.test/",
        token: "token",
        client: daemon.client,
        // Record every backoff but never actually sleep; a macrotask hop keeps
        // the reconnect loop from starving the test.
        wait: (milliseconds) => {
            waits.push(milliseconds);
            return options.wait?.(milliseconds) ?? new Promise((resolve) => setTimeout(resolve, 0));
        },
        now: () => 1_000,
        onMutationRejected: (rejection) => rejections.push(rejection),
    });
    openConnections.push(connection);
    return { connection, daemon, rejections, waits };
}

interface GroupsWatch {
    projects: readonly ProjectGroup[];
    state: GroupsState;
    errors: unknown[];
}

function groupsWatch(connection: HappyAgentConnection): GroupsWatch {
    const watch: GroupsWatch = {
        projects: [],
        state: { connection: "connecting", sessionsComplete: false },
        errors: [],
    };
    connection.connectGroups({
        onChange(projects, state) {
            watch.projects = projects;
            watch.state = state;
        },
        onError(error) {
            watch.errors.push(error);
        },
    });
    return watch;
}

interface SessionWatch {
    elements: readonly ChatElement[];
    session: SessionState | undefined;
    errors: unknown[];
    deltas: ChatDelta[];
}

function sessionWatch(connection: HappyAgentConnection, sessionId: string): SessionWatch {
    const watch: SessionWatch = { elements: [], session: undefined, errors: [], deltas: [] };
    connection.connectSession({
        sessionId,
        onChange(elements, session) {
            watch.elements = elements;
            watch.session = session;
        },
        onDelta(delta) {
            watch.deltas.push(delta);
        },
        onError(error) {
            watch.errors.push(error);
        },
    });
    return watch;
}

const userMessages = (
    elements: readonly ChatElement[],
): readonly Extract<ChatElement, { kind: "user_message" }>[] =>
    elements.filter((element) => element.kind === "user_message");

const agentTexts = (
    elements: readonly ChatElement[],
): readonly Extract<ChatElement, { kind: "agent_text" }>[] =>
    elements.filter((element) => element.kind === "agent_text");

async function liveHarness(): Promise<
    Harness & { groups: GroupsWatch; chat: SessionWatch; sessionId: string }
> {
    const harness = harnessOpen();
    const project = harness.daemon.projectSeed({ id: "project-a" });
    const agent = harness.daemon.agentSeed(project.id, { id: "agent-a" });
    const groups = groupsWatch(harness.connection);
    const chat = sessionWatch(harness.connection, agent.id);
    await vi.waitFor(() => {
        expect(groups.state.connection).toBe("live");
        expect(chat.session?.connection).toBe("live");
    });
    return { ...harness, groups, chat, sessionId: agent.id };
}

it("shows a delegated session's own speed choices while history and activity are still loading", async () => {
    const daemon = fakeHappyAgentDaemonCreate();
    const config = daemon.configGet();
    const selectedModel = config.defaults.modelId;
    const selectedProvider = config.defaults.providerId;
    daemon.configSet({
        ...config,
        defaults: { ...config.defaults, modelId: "regular-only" },
        models: {
            ...config.models,
            [selectedModel]: {
                ...config.models[selectedModel]!,
                serviceTierOptions: [
                    { id: null, label: "Regular" },
                    { id: "priority", label: "Fast" },
                ],
            },
            "regular-only": {
                ...config.models[selectedModel]!,
                name: "Regular only",
                serviceTierOptions: [{ id: null, label: "Regular" }],
            },
        },
        providers: {
            ...config.providers,
            [selectedProvider]: {
                ...config.providers[selectedProvider]!,
                models: [
                    ...config.providers[selectedProvider]!.models,
                    { id: "regular-only", enabled: true },
                ],
            },
        },
    });
    const project = daemon.projectSeed({ id: "project-speed" });
    const parent = daemon.agentSeed(project.id, { id: "parent-speed" });
    const child = daemon.agentSeed(project.id, {
        id: "child-speed",
        parentAgentId: parent.id,
    });
    daemon.modeSeed(child.id, {
        ...config.defaults,
        modelId: selectedModel,
        providerId: selectedProvider,
        serviceTier: "priority",
    });
    const releaseHistory = daemon.pause("getMessages");
    const releaseActivity = daemon.pause("getAgentActivity");
    const releaseQuestion = daemon.pause("getPendingQuestion");
    const { connection } = harnessOpen(daemon);
    const groups = groupsWatch(connection);
    const chat = happyAgentChatStoreCreate(child.id as HappyAgentSessionId, {
        catalog: happyAgentModelCatalogProject(daemon.configGet()),
        connectActions: connection,
        connectMutationSubscribe: () => () => undefined,
        transcriptConnect: ({ sessionId, onChange, onError }) => {
            const transcript = connection.connectSession({
                sessionId,
                onChange: (elements, session) => onChange(elements, session, []),
                onError,
            });
            return {
                close: () => transcript.close(),
                loadMore: (token) => transcript.loadMore(token),
            };
        },
    });
    const unsubscribe = chat.subscribe(() => undefined);
    try {
        expect(chat.get().menus).toBeUndefined();
        await vi.waitFor(() => {
            expect(chat.get().menus?.currentModelId).toBe(selectedModel);
            expect(chat.get().menus?.serviceTierOptions).toEqual([
                { tier: null, label: "Regular", current: false },
                { tier: "priority", label: "Fast", current: true },
            ]);
        });
        expect(chat.get().ready).toBe(false);
        expect(chat.get().modelLocked).toBe(false);
        expect(chat.get().entries).toEqual([]);
        expect(chat.get().menus?.currentProviderId).toBe(selectedProvider);
        expect(chat.get().menus?.currentPermissionMode).toBe(config.defaults.permissionMode);
        expect(
            groups.projects[0]?.sessions.find((session) => session.id === child.id)
                ?.parentSessionId,
        ).toBe(parent.id);
        releaseHistory();
        releaseActivity();
        releaseQuestion();
        await vi.waitFor(() => expect(chat.get().ready).toBe(true));
        expect(chat.get().menus?.currentServiceTier).toBe("priority");
        expect(chat.get().modelLocked).toBe(false);
    } finally {
        releaseHistory();
        releaseActivity();
        releaseQuestion();
        unsubscribe();
        chat[Symbol.dispose]();
    }
});

it("keeps local speed edits through stale bootstrap and deferred history snapshots", async () => {
    const daemon = fakeHappyAgentDaemonCreate();
    const project = daemon.projectSeed({ id: "project-speed-race" });
    const agent = daemon.agentSeed(project.id, { id: "agent-speed-race" });
    const getBootstrap = daemon.client.getAgentBootstrap.bind(daemon.client);
    let releaseBootstrap!: () => void;
    const bootstrapGate = new Promise<void>((resolve) => {
        releaseBootstrap = resolve;
    });
    let bootstrapCaptured!: () => void;
    const captured = new Promise<void>((resolve) => {
        bootstrapCaptured = resolve;
    });
    vi.spyOn(daemon.client, "getAgentBootstrap").mockImplementation(async (...args) => {
        const snapshot = await getBootstrap(...args);
        bootstrapCaptured();
        await bootstrapGate;
        return snapshot;
    });
    const releaseHistory = daemon.pause("getMessages");
    const { connection } = harnessOpen(daemon);
    const groups = groupsWatch(connection);
    const chat = sessionWatch(connection, agent.id);
    await captured;
    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));
    connection.setServiceTier(agent.id, "ultrafast");
    await vi.waitFor(() => {
        expect(chat.session?.serviceTier).toBe("ultrafast");
        expect(daemon.callCount("saveAgentDraft")).toBe(1);
    });
    releaseBootstrap();
    await vi.waitFor(() => expect(chat.session?.selectionKnown).toBe(true));
    expect(chat.session?.historyLoading).toBe(true);
    expect(chat.session?.serviceTier).toBe("ultrafast");
    releaseHistory();
    await vi.waitFor(() => expect(chat.session?.historyLoading).not.toBe(true));
    expect(chat.session?.serviceTier).toBe("ultrafast");
});

// --- startup and SSE reconnection ---------------------------------------

it("sends the selected Ultrafast wire tier with the user message, then clears it for Regular", async () => {
    const { connection, daemon, chat, sessionId } = await liveHarness();
    connection.setServiceTier(sessionId, "ultrafast");
    expect(chat.session?.serviceTier).toBe("ultrafast");
    connection.sendMessage(sessionId, "first");
    await vi.waitFor(() => expect(daemon.callCount("sendMessage")).toBe(1));
    expect(daemon.calls.find((call) => call.method === "sendMessage")?.args[1]).toMatchObject({
        mode: { serviceTier: "ultrafast" },
    });
    connection.setServiceTier(sessionId, undefined);
    connection.sendMessage(sessionId, "second");
    await vi.waitFor(() => expect(daemon.callCount("sendMessage")).toBe(2));
    expect(daemon.calls.filter((call) => call.method === "sendMessage")[1]?.args[1]).toMatchObject({
        mode: { serviceTier: null },
    });
});

it("keeps 523 untouched catalog sessions identical when one session changes", async () => {
    const { connection, daemon } = harnessOpen();
    const project = daemon.projectSeed({ id: "project-large" });
    for (let index = 0; index < 524; index += 1) {
        daemon.agentSeed(project.id, { id: `agent-${index}`, title: `Conversation ${index}` });
    }
    const groups = groupsWatch(connection);
    await vi.waitFor(() => expect(groups.projects[0]?.sessions.length).toBe(524));
    const before = new Map(groups.projects[0]!.sessions.map((session) => [session.id, session]));
    const current = daemon.agentGet("agent-0");
    daemon.eventEmit("agent.updated", {
        agentId: current.id,
        previousVersion: current.version,
        version: daemon.versionNext(),
        changes: { title: "Changed conversation", status: "working", updatedAt: 42_000 },
    });
    await vi.waitFor(() =>
        expect(groups.projects[0]?.sessions.find((s) => s.id === current.id)?.title).toBe(
            "Changed conversation",
        ),
    );
    for (const session of groups.projects[0]!.sessions) {
        if (session.id === current.id) {
            expect(session).not.toBe(before.get(session.id));
            expect(session.status).toBe("running");
            expect(session.updatedAt).toBe(42_000);
        } else expect(session).toBe(before.get(session.id));
    }
});

it("starts in one round trip: the bootstrap is read beside the feed, and nothing else", async () => {
    const { connection, daemon } = harnessOpen();
    daemon.projectSeed({ id: "project-a" });
    const groups = groupsWatch(connection);

    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));
    expect(groups.state.sessionsComplete).toBe(true);
    expect(groups.projects.map((project) => project.id)).toEqual(["project-a"]);
    // The feed opened at the same time as the bootstrap, from the journal's head, and the
    // bootstrap was the health check: no health, onboarding, profile, or config read.
    expect(daemon.calls.slice(0, 2).map((call) => call.method)).toEqual([
        "getDesktopBootstrap",
        "streamEvents",
    ]);
    expect(daemon.streamOpens).toEqual([undefined]);
    expect(daemon.callCount("getHealth")).toBe(0);
    expect(daemon.callCount("getOnboarding")).toBe(0);
    expect(daemon.callCount("getProfile")).toBe(0);
    expect(daemon.callCount("getConfig")).toBe(0);
    expect(connection.compatibility().status).toBe("compatible");
    expect(connection.sync.health()).toMatchObject({ ready: true });
    expect(connection.config()).toEqual(daemon.configGet());
});

/**
 * The browser's HTTP/1.1 connections to the one proxy origin every connection of a window
 * shares: a few at a time, taken by requests in the order they were sent. A response holds its
 * connection until its body ends, so an event stream holds one for as long as it is open.
 */
function connectionSlotsCreate(slots: number): {
    /** A fetch answering from one fake daemon through these shared connections. */
    readonly fetch: (daemon: FakeHappyAgentDaemon) => typeof globalThis.fetch;
    readonly open: () => { readonly streams: number; readonly waiting: readonly string[] };
    /** Takes one connection for good, as a terminal's stream on the same origin does. */
    readonly hold: () => void;
} {
    let busy = 0;
    let streams = 0;
    const waiting: { readonly path: string; readonly start: () => void }[] = [];
    const release = (): void => {
        busy -= 1;
        const nextUp = waiting.shift();
        if (nextUp === undefined) return;
        busy += 1;
        nextUp.start();
    };
    const take = (path: string, signal: AbortSignal | null | undefined): Promise<void> =>
        new Promise((resolve, reject) => {
            if (busy < slots) {
                busy += 1;
                resolve();
                return;
            }
            const entry = { path, start: resolve };
            waiting.push(entry);
            signal?.addEventListener(
                "abort",
                () => {
                    const index = waiting.indexOf(entry);
                    if (index < 0) return;
                    waiting.splice(index, 1);
                    reject(signal.reason);
                },
                { once: true },
            );
        });
    const sse = (name: string, data: unknown, id?: string): string =>
        `${id === undefined ? "" : `id: ${id}\n`}event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
    return {
        fetch: (daemon) => async (input, init) => {
            const path = new URL(String(input)).pathname;
            const signal = init?.signal;
            // Queued as it is sent, before anything else here awaits.
            await take(path, signal);
            if (path.endsWith("/v0/events/stream")) {
                streams += 1;
                const after = new URL(String(input)).searchParams.get("after") ?? undefined;
                const controller = new AbortController();
                const frames = daemon.client
                    .streamEvents({
                        ...(after === undefined ? {} : { after }),
                        signal: AbortSignal.any([controller.signal, ...(signal ? [signal] : [])]),
                    })
                    [Symbol.asyncIterator]();
                let ended = false;
                const end = (): void => {
                    if (ended) return;
                    ended = true;
                    streams -= 1;
                    controller.abort();
                    release();
                };
                signal?.addEventListener("abort", end, { once: true });
                const encoder = new TextEncoder();
                const body = new ReadableStream<Uint8Array>({
                    async pull(stream) {
                        const step = await frames.next();
                        if (step.done === true || ended) {
                            end();
                            stream.close();
                            return;
                        }
                        const frame = step.value;
                        stream.enqueue(
                            encoder.encode(
                                frame.kind === "hello"
                                    ? sse("hello", frame.hello)
                                    : frame.kind === "event"
                                      ? sse(frame.event.type, frame.event, frame.cursor)
                                      : frame.kind === "viewers"
                                        ? sse("viewers.updated", frame.frame)
                                        : sse(frame.frame.type, frame.frame.data),
                            ),
                        );
                    },
                    cancel: end,
                });
                return new Response(body, { headers: { "content-type": "text/event-stream" } });
            }
            try {
                if (path.endsWith("/v0/bootstrap/desktop")) {
                    await new Promise((resolve) => setTimeout(resolve, 10));
                    return Response.json(await daemon.client.getDesktopBootstrap());
                }
                if (path.endsWith("/v0/health"))
                    return Response.json(await daemon.client.getHealth());
                return Response.json(
                    { error: { code: "not_found", message: "Not found." } },
                    { status: 404 },
                );
            } finally {
                release();
            }
        },
        open: () => ({ streams, waiting: waiting.map((entry) => entry.path) }),
        hold: () => {
            busy += 1;
        },
    };
}

function slotHarnessOpen(
    slots: ReturnType<typeof connectionSlotsCreate>,
    index: number,
): { readonly connection: HappyAgentConnection; readonly groups: GroupsWatch } {
    const daemon = fakeHappyAgentDaemonCreate();
    daemon.projectSeed({ id: `project-${String(index)}` });
    const endpoint = `http://proxy.test/connections/${String(index)}/`;
    const connection = connectHappyAgent({
        endpoint,
        token: "token",
        client: new HappyAgentClient({ endpoint, token: "token", fetch: slots.fetch(daemon) }),
        wait: () => new Promise((resolve) => setTimeout(resolve, 0)),
        now: () => 1_000,
    });
    openConnections.push(connection);
    return { connection, groups: groupsWatch(connection) };
}

it("gets every bootstrap through when the connections starting together share six HTTP connections", async () => {
    const slots = connectionSlotsCreate(6);
    const started = Array.from({ length: 6 }, (_, index) => slotHarnessOpen(slots, index));

    await vi.waitFor(() =>
        expect(started.map(({ groups }) => groups.state.connection)).toEqual(
            Array.from({ length: 6 }, () => "live"),
        ),
    );
    await vi.waitFor(() => expect(slots.open().streams).toBe(6));
    // Six feeds fill all six connections, so whatever is sent after them waits for one to
    // close, but no bootstrap was ever left behind them.
    expect(slots.open().waiting.filter((path) => !path.endsWith("/v0/git/watch"))).toEqual([]);
    expect(started.map(({ groups }) => groups.projects.map((project) => project.id))).toEqual(
        started.map((_, index) => [`project-${String(index)}`]),
    );
});

it("gets every bootstrap through when a stream of another kind already holds one of the six", async () => {
    const slots = connectionSlotsCreate(6);
    slots.hold();
    const started = Array.from({ length: 5 }, (_, index) => slotHarnessOpen(slots, index));

    await vi.waitFor(() =>
        expect(started.map(({ groups }) => groups.state.connection)).toEqual(
            Array.from({ length: 5 }, () => "live"),
        ),
    );
    await vi.waitFor(() => expect(slots.open().streams).toBe(5));
    expect(slots.open().waiting.filter((path) => !path.endsWith("/v0/git/watch"))).toEqual([]);
});

it("asks an older daemon whose bootstrap carries no health for it apart, after the bootstrap", async () => {
    const daemon = fakeHappyAgentDaemonCreate();
    daemon.bootstrapHealthSet(false);
    daemon.projectSeed({ id: "project-a" });
    const { connection } = harnessOpen(daemon);
    const groups = groupsWatch(connection);

    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));
    expect(groups.projects.map((project) => project.id)).toEqual(["project-a"]);
    const methods = daemon.calls.map((call) => call.method);
    expect(methods.indexOf("getHealth")).toBeGreaterThan(methods.indexOf("getDesktopBootstrap"));
    expect(daemon.callCount("getHealth")).toBe(1);
    expect(daemon.callCount("getDesktopBootstrap")).toBe(1);
    expect(daemon.callCount("getOnboarding")).toBe(0);
    expect(daemon.streamOpens).toEqual([undefined]);
    expect(connection.compatibility().status).toBe("compatible");
});

it("takes nothing from an older daemon of an unsupported version found by its health after the bootstrap", async () => {
    const daemon = fakeHappyAgentDaemonCreate();
    daemon.bootstrapHealthSet(false);
    daemon.healthSet({ daemon: "0.0.1" });
    daemon.projectSeed({ id: "project-a" });
    const { connection } = harnessOpen(daemon);
    const groups = groupsWatch(connection);

    await vi.waitFor(() =>
        expect(connection.compatibility()).toMatchObject({ status: "server_outdated" }),
    );
    await vi.waitFor(() => expect(daemon.streamLiveCount()).toBe(0));
    expect(groups.state.connection).toBe("connecting");
    expect(groups.projects).toEqual([]);
    expect(connection.config()).toBeUndefined();
});

it("holds updates that arrive before the bootstrap and applies only the ones past its cursor", async () => {
    const daemon = fakeHappyAgentDaemonCreate();
    const project = daemon.projectSeed({ id: "project-a" });
    const agent = daemon.agentSeed(project.id, { id: "agent-a", title: "First" });
    const releaseBootstrap = daemon.pause("getDesktopBootstrap");
    const { connection } = harnessOpen(daemon);
    const groups = groupsWatch(connection);
    const titled = (title: string, previousVersion: string) => {
        const version = daemon.versionNext();
        daemon.agentReplace({ ...daemon.agentGet(agent.id), title, version });
        daemon.eventEmit("agent.updated", {
            agentId: agent.id,
            previousVersion,
            version,
            changes: { title },
        });
    };

    // The feed is open while the bootstrap is out, and changes arrive on it meanwhile.
    await vi.waitFor(() => expect(daemon.streamLiveCount()).toBe(1));
    titled("Second", agent.version);
    titled("Third", daemon.agentGet(agent.id).version);
    await new Promise((resolve) => setTimeout(resolve, 5));
    // Nothing the feed brought is applied, or even announced, before the snapshot is.
    expect(groups.projects).toEqual([]);
    expect(groups.state.connection).toBe("connecting");

    // The snapshot already holds both changes. Applying either again would break the
    // version chain and read the agent again.
    releaseBootstrap();
    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));
    expect(groups.projects[0]?.sessions[0]?.title).toBe("Third");

    titled("Fourth", daemon.agentGet(agent.id).version);
    await vi.waitFor(() => expect(groups.projects[0]?.sessions[0]?.title).toBe("Fourth"));
    expect(daemon.callCount("getAgent")).toBe(0);
    expect(daemon.streamOpens).toEqual([undefined]);
});

it("follows from the bootstrap's cursor when the feed beside it opened past it", async () => {
    const daemon = fakeHappyAgentDaemonCreate();
    const project = daemon.projectSeed({ id: "project-a" });
    const agent = daemon.agentSeed(project.id, { id: "agent-a", title: "First" });
    const releaseStream = daemon.pause("streamEvents");
    const { connection } = harnessOpen(daemon);
    const groups = groupsWatch(connection);

    // The snapshot is taken while the feed is still opening...
    await vi.waitFor(() => expect(groups.projects[0]?.sessions[0]?.title).toBe("First"));
    const bootstrapCursor = daemon.cursorLatest();
    // ...and a change lands between the snapshot and the feed's hello.
    const version = daemon.versionNext();
    daemon.agentReplace({ ...daemon.agentGet(agent.id), title: "Between", version });
    daemon.eventEmit("agent.updated", {
        agentId: agent.id,
        previousVersion: agent.version,
        version,
        changes: { title: "Between" },
    });
    releaseStream();

    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));
    await vi.waitFor(() => expect(groups.projects[0]?.sessions[0]?.title).toBe("Between"));
    // The change was in neither, so the feed was opened again from the snapshot's cursor.
    expect(daemon.streamOpens).toEqual([undefined, bootstrapCursor]);
    expect(daemon.callCount("getDesktopBootstrap")).toBe(1);
    expect(daemon.callCount("getAgent")).toBe(0);
});

it("does not hold the live feed for the git watch", async () => {
    const daemon = fakeHappyAgentDaemonCreate();
    daemon.projectSeed({ id: "project-a" });
    const releaseWatch = daemon.pause("watchGit");
    const { connection } = harnessOpen(daemon);
    const groups = groupsWatch(connection);

    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));
    expect(groups.projects.map((project) => project.id)).toEqual(["project-a"]);
    expect(daemon.callCount("watchGit")).toBe(1);
    releaseWatch();
});

it("watches git for the hundred most recently active finished checkouts, and renews as that changes", async () => {
    const daemon = fakeHappyAgentDaemonCreate();
    daemon.projectSeed({ id: "project-a" });
    // Workspace n was last worked in at 1000 + n, through its session or, with none, itself.
    const agents: ReturnType<typeof daemon.agentSeed>[] = [];
    for (let n = 0; n < 105; n += 1) {
        const workspace = daemon.workspaceSeed("project-a", {
            id: `workspace-${String(n)}`,
            updatedAt: 1000 + n,
        });
        if (n % 2 === 0) agents.push(daemon.agentSeed(workspace.id, { updatedAt: 1000 + n }));
    }
    daemon.workspaceSeed("project-a", {
        id: "workspace-failed",
        updatedAt: 5000,
        initialization: { attempt: 1, error: "No checkout.", status: "failed" },
    });
    const creating = daemon.workspaceSeed("project-a", {
        id: "workspace-creating",
        updatedAt: 5000,
        initialization: { attempt: 1, error: null, status: "initializing" },
    });
    const { connection } = harnessOpen(daemon);
    const groups = groupsWatch(connection);
    const watched = () =>
        daemon.calls
            .filter((call) => call.method === "watchGit")
            .map((call) => (call.args[0] as { readonly workspaceIds: string[] }).workspaceIds);
    const newest = (from: number, to: number) =>
        Array.from({ length: to - from + 1 }, (_, at) => `workspace-${String(to - at)}`);

    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));
    await vi.waitFor(() => expect(watched()).toEqual([["project-a", ...newest(5, 104)]]));

    // The checkout being made joins as soon as it is ready, as the most recent of all.
    daemon.eventEmit("workspace.updated", {
        workspaceId: creating.id,
        previousVersion: creating.version,
        version: "v-ready",
        changes: { initialization: { attempt: 1, error: null, status: "ready" }, updatedAt: 5000 },
    });
    await vi.waitFor(() =>
        expect(watched().at(-1)).toEqual(["project-a", "workspace-creating", ...newest(6, 104)]),
    );

    // Work in the oldest workspace brings it back among the hundred.
    const oldest = agents[0]!;
    daemon.eventEmit("agent.updated", {
        agentId: oldest.id,
        previousVersion: oldest.version,
        version: "v-active",
        changes: { updatedAt: 6000 },
    });
    await vi.waitFor(() =>
        expect(watched().at(-1)).toEqual([
            "project-a",
            "workspace-0",
            "workspace-creating",
            ...newest(7, 104),
        ]),
    );
    const renewals = watched().length;
    // Work already among the watched ones sends nothing.
    const recent = agents.at(-1)!;
    daemon.eventEmit("agent.updated", {
        agentId: recent.id,
        previousVersion: recent.version,
        version: "v-recent",
        changes: { updatedAt: 7000 },
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(watched()).toHaveLength(renewals);
});

it("reports reconnecting after a server drop and resumes from the last applied cursor", async () => {
    const { daemon, groups, chat, sessionId } = await liveHarness();
    const event = daemon.eventEmit("message.created", {
        agentId: sessionId,
        message: fakeUserMessage({ id: "m1" }),
        runId: null,
    });
    await vi.waitFor(() => expect(userMessages(chat.elements)).toHaveLength(1));

    daemon.streamDropAll();
    await vi.waitFor(() => expect(daemon.streamOpens).toHaveLength(2));
    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));
    expect(daemon.streamOpens[1]).toBe(event.cursor);
    // The transcript survived the reconnect untouched.
    expect(userMessages(chat.elements)).toHaveLength(1);
});

it("reads a replacement daemon's health and reports its version after reconciling", async () => {
    const { connection, daemon } = harnessOpen();
    daemon.projectSeed({ id: "project-a" });
    const groups = groupsWatch(connection);
    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));
    expect(connection.compatibility()).toMatchObject({
        status: "compatible",
        serverVersion: MINIMUM_HAPPY_AGENT_VERSION,
    });

    // The same endpoint now answers from another process on another version.
    daemon.daemonReplace({ version: "0.4.75" });

    await vi.waitFor(() =>
        expect(connection.compatibility()).toMatchObject({
            status: "compatible",
            serverVersion: "0.4.75",
        }),
    );
    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));
    // The first process's health came with its bootstrap; only the replacement's is read.
    expect(daemon.callCount("getHealth")).toBe(1);
    expect(daemon.callCount("getDesktopBootstrap")).toBe(2);
    expect(groups.projects.map((project) => project.id)).toEqual(["project-a"]);
});

it("takes nothing from an incompatible replacement until its health admits it", async () => {
    const { connection, daemon } = harnessOpen();
    const groups = groupsWatch(connection);
    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));

    daemon.daemonReplace({ version: "0.0.1" });
    await vi.waitFor(() =>
        expect(connection.compatibility()).toMatchObject({
            status: "server_outdated",
            serverVersion: "0.0.1",
        }),
    );
    await vi.waitFor(() => expect(daemon.callCount("getHealth")).toBeGreaterThanOrEqual(3));
    expect(groups.state.connection).toBe("reconnecting");
    expect(daemon.callCount("getDesktopBootstrap")).toBe(1);
    expect(daemon.callCount("streamEvents")).toBe(2);

    daemon.healthSet({ daemon: "0.4.75" });
    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));
    expect(connection.compatibility()).toMatchObject({
        status: "compatible",
        serverVersion: "0.4.75",
    });
    expect(daemon.callCount("getDesktopBootstrap")).toBe(2);
});

it("does not read health again when the same daemon's feed only reconnects", async () => {
    const { connection, daemon } = harnessOpen();
    const groups = groupsWatch(connection);
    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));

    daemon.streamDropAll();
    await vi.waitFor(() => expect(daemon.streamOpens).toHaveLength(2));
    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));
    expect(daemon.callCount("getHealth")).toBe(0);
    expect(daemon.callCount("getDesktopBootstrap")).toBe(1);
});

it("rechecks blocked admission when a ready daemon reconnects without a replacement signal", async () => {
    const { connection, daemon, groups, chat, sessionId } = await liveHarness();
    daemon.failOnce(
        "sendMessage",
        new HappyAgentApiError(503, "Happy Agent is draining.", "draining", null),
    );
    const refused = connection.sendMessage(sessionId, "Before reconnecting");
    await expect(connection.sendAcceptanceWait(refused)).rejects.toBeInstanceOf(
        MessageRefusedError,
    );
    expect(groups.state.admitting).toBe(false);

    // A healthy hello by itself carries no admission field in HappyAgentUpdate.
    // Without another daemon_started/state_lost, the old refusal used to stick.
    daemon.streamDropAll();
    await vi.waitFor(() => expect(daemon.streamOpens).toHaveLength(2));
    await vi.waitFor(() => {
        expect(groups.state.connection).toBe("live");
        expect(groups.state.admitting).toBeUndefined();
    });
    expect(daemon.callCount("getHealth")).toBe(1);
    expect(daemon.callCount("getDesktopBootstrap")).toBe(1);

    const accepted = connection.sendMessage(sessionId, "After reconnecting");
    await connection.sendAcceptanceWait(accepted);
    await vi.waitFor(() => expect(userMessages(chat.elements)).toHaveLength(1));
    expect(userMessages(chat.elements)[0]?.text).toBe("After reconnecting");
    expect(daemon.callCount("sendMessage")).toBe(2);
});

it("keeps admission blocked when a reconnected daemon still reports draining", async () => {
    const { connection, daemon, groups, sessionId } = await liveHarness();
    const getHealth = daemon.client.getHealth.bind(daemon.client);
    vi.spyOn(daemon.client, "getHealth").mockImplementation(async (options) => ({
        ...(await getHealth(options)),
        draining: true,
    }));
    daemon.failOnce(
        "sendMessage",
        new HappyAgentApiError(503, "Happy Agent is draining.", "draining", null),
    );
    const refused = connection.sendMessage(sessionId, "While draining");
    await expect(connection.sendAcceptanceWait(refused)).rejects.toBeInstanceOf(
        MessageRefusedError,
    );

    daemon.streamDropAll();
    await vi.waitFor(() => expect(daemon.callCount("getHealth")).toBe(1));
    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));
    expect(groups.state.admitting).toBe(false);
    expect(daemon.streamOpens).toHaveLength(2);
    expect(daemon.callCount("getDesktopBootstrap")).toBe(1);
    expect(daemon.callCount("sendMessage")).toBe(1);
});

it("saves a held draft once after the forwarding connection returns to a ready daemon", async () => {
    const { connection, daemon, groups, chat, sessionId } = await liveHarness();
    daemon.failOnce(
        "saveAgentDraft",
        new HappyAgentApiError(503, "Happy Agent is draining.", "draining", null),
    );
    const mutationId = connection.setDraft(sessionId, "Keep this draft");
    await vi.waitFor(() => expect(groups.state.admitting).toBe(false));
    expect(daemon.callCount("saveAgentDraft")).toBe(1);
    expect(chat.session?.draft).toBe("Keep this draft");

    daemon.streamDropAll();
    await vi.waitFor(() => expect(daemon.callCount("saveAgentDraft")).toBe(2));
    await vi.waitFor(() => expect(chat.session?.draft).toBe("Keep this draft"));
    expect(groups.state.admitting).toBeUndefined();
    expect(daemon.callCount("getHealth")).toBe(1);
    expect(daemon.callCount("getDesktopBootstrap")).toBe(1);
    const saves = daemon.calls.filter((call) => call.method === "saveAgentDraft");
    expect(saves.map((call) => call.args[1])).toEqual([
        expect.objectContaining({ mutationId }),
        expect.objectContaining({ mutationId }),
    ]);
    expect(daemon.callCount("sendMessage")).toBe(0);
});

it("still adopts a same-process refusal after a newer health check", async () => {
    const { connection, daemon, groups, sessionId } = await liveHarness();
    const releaseSend = daemon.pause("sendMessage");
    daemon.failOnce(
        "sendMessage",
        new HappyAgentApiError(503, "Happy Agent is draining.", "draining", null),
    );
    const refused = connection.sendMessage(sessionId, "Before the health check");
    await vi.waitFor(() => expect(daemon.callCount("sendMessage")).toBe(1));

    // A journal gap verifies health without changing the answering process.
    daemon.gapOnNextStream();
    daemon.streamDropAll();
    await vi.waitFor(() => expect(daemon.callCount("getHealth")).toBe(1));
    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));
    releaseSend();
    await expect(connection.sendAcceptanceWait(refused)).rejects.toBeInstanceOf(
        MessageRefusedError,
    );
    expect(groups.state.admitting).toBe(false);
});

it("does not adopt reconnect health that finishes after the connection closes", async () => {
    const { connection, daemon, groups, sessionId } = await liveHarness();
    daemon.failOnce(
        "sendMessage",
        new HappyAgentApiError(503, "Happy Agent is draining.", "draining", null),
    );
    const refused = connection.sendMessage(sessionId, "Before closing");
    await expect(connection.sendAcceptanceWait(refused)).rejects.toBeInstanceOf(
        MessageRefusedError,
    );
    const releaseHealth = daemon.pause("getHealth");
    const getHealth = daemon.client.getHealth.bind(daemon.client);
    let healthFinished!: () => void;
    const finished = new Promise<void>((resolve) => {
        healthFinished = resolve;
    });
    vi.spyOn(daemon.client, "getHealth").mockImplementation(async (options) => {
        const health = await getHealth(options);
        healthFinished();
        return health;
    });
    daemon.streamDropAll();
    await vi.waitFor(() => expect(daemon.callCount("getHealth")).toBe(1));
    connection.close();
    const closedState = groups.state;

    releaseHealth();
    await finished;
    await vi.waitFor(() => expect(daemon.streamLiveCount()).toBe(0));
    expect(groups.state).toBe(closedState);
    expect(groups.state.connection).toBe("closed");
    expect(daemon.callCount("getDesktopBootstrap")).toBe(1);
});

it("retries an unreachable daemon with exponential backoff and surfaces the error", async () => {
    const daemon = fakeHappyAgentDaemonCreate();
    daemon.projectSeed({ id: "project-a" });
    // Each attempt's bootstrap fails, and so does the health asked why.
    for (let attempt = 0; attempt < 3; attempt += 1) {
        daemon.failOnce("getDesktopBootstrap", new Error("down"));
        daemon.failOnce("getHealth", new Error("down"));
    }
    const { connection, waits } = harnessOpen(daemon);
    const groups = groupsWatch(connection);

    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));
    expect(waits.slice(0, 3)).toEqual([250, 500, 1_000]);
    expect(groups.errors.length).toBeGreaterThanOrEqual(3);
});

it("asks health why a failed bootstrap failed, then polls it until the daemon is ready", async () => {
    const daemon = fakeHappyAgentDaemonCreate();
    daemon.projectSeed({ id: "project-a" });
    daemon.healthSet({ ready: false });
    const { connection, waits } = harnessOpen(daemon);
    const groups = groupsWatch(connection);

    await vi.waitFor(() => expect(waits.length).toBeGreaterThanOrEqual(2));
    // Each attempt's bootstrap is refused, health says why, and the feed opened beside it is
    // closed again: nothing of a starting daemon is taken.
    expect(daemon.callCount("getHealth")).toBe(daemon.callCount("getDesktopBootstrap"));
    expect(daemon.callCount("getOnboarding")).toBe(0);
    expect(daemon.streamLiveCount()).toBe(0);
    expect(groups.state.connection).toBe("connecting");

    daemon.healthSet({ ready: true });
    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));
    expect(groups.projects.map((project) => project.id)).toEqual(["project-a"]);
});

it("starts step by step when a refused bootstrap turns out to come from a healthy daemon", async () => {
    const daemon = fakeHappyAgentDaemonCreate();
    daemon.projectSeed({ id: "project-a" });
    daemon.failOnce(
        "getDesktopBootstrap",
        new HappyAgentApiError(401, "Unauthorized", "unauthorized", null),
    );
    const { connection } = harnessOpen(daemon);
    const groups = groupsWatch(connection);

    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));
    expect(groups.projects.map((project) => project.id)).toEqual(["project-a"]);
    // Health explains the refusal, then the start goes the way it always went.
    expect(
        daemon.calls
            .map((call) => call.method)
            .filter((method) => method !== "streamEvents" && method !== "watchGit"),
    ).toEqual([
        "getDesktopBootstrap",
        "getHealth",
        "getOnboarding",
        "getProfile",
        "getDesktopBootstrap",
    ]);
    expect(daemon.streamOpens).toEqual([undefined, daemon.cursorLatest()]);
});

it("takes nothing from a daemon whose bootstrap health names an unsupported version", async () => {
    const daemon = fakeHappyAgentDaemonCreate();
    daemon.healthSet({ daemon: "0.0.1" });
    daemon.projectSeed({ id: "project-a" });
    const { connection } = harnessOpen(daemon);
    const groups = groupsWatch(connection);

    await vi.waitFor(() =>
        expect(connection.compatibility()).toMatchObject({
            status: "server_outdated",
            serverVersion: "0.0.1",
        }),
    );
    await vi.waitFor(() => expect(daemon.callCount("getHealth")).toBeGreaterThanOrEqual(1));
    expect(daemon.streamLiveCount()).toBe(0);
    expect(groups.state.connection).toBe("connecting");
    expect(groups.projects).toEqual([]);

    daemon.healthSet({ daemon: MINIMUM_HAPPY_AGENT_VERSION });
    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));
    expect(groups.projects.map((project) => project.id)).toEqual(["project-a"]);
});

const freshMachineOnboarding = {
    completed: false,
    steps: {
        profile: { done: false },
        project: { done: false },
        providers: { done: true, signedIn: ["claude"] },
    },
};

it("holds a team member without a profile before bootstrap and the stream", async () => {
    const daemon = fakeHappyAgentDaemonCreate();
    daemon.onboardingSet(freshMachineOnboarding);
    const { connection } = harnessOpen(daemon);
    const groups = groupsWatch(connection);

    await vi.waitFor(() => expect(daemon.callCount("getOnboarding")).toBeGreaterThanOrEqual(2));
    // Only the bootstrap tried beside the feed, which said a profile is still owed; the feed
    // opened beside it is closed and nothing of it is applied.
    expect(daemon.callCount("getDesktopBootstrap")).toBe(1);
    expect(daemon.streamLiveCount()).toBe(0);
    expect(groups.state.connection).toBe("connecting");
    expect(groups.projects).toEqual([]);
});

it("bootstraps a fresh solo machine that has no profile", async () => {
    const daemon = fakeHappyAgentDaemonCreate();
    daemon.onboardingSet(freshMachineOnboarding);
    daemon.projectSeed({ id: "project-a" });
    const { connection } = harnessOpen(daemon, { memberProfileRequired: false });
    const groups = groupsWatch(connection);

    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));
    expect(groups.projects.map((project) => project.id)).toEqual(["project-a"]);
    expect(daemon.callCount("getDesktopBootstrap")).toBe(1);
});

it("accepts a newer additive protocol", async () => {
    const daemon = fakeHappyAgentDaemonCreate();
    daemon.healthSet({ protocol: HAPPY_AGENT_PROTOCOL_VERSION + 1 });
    const { connection } = harnessOpen(daemon);
    const groups = groupsWatch(connection);

    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));
    expect(connection.compatibility().status).toBe("compatible");
    expect(daemon.callCount("streamEvents")).toBe(1);
    expect(daemon.callCount("getDesktopBootstrap")).toBeGreaterThan(0);
});

it("close() severs the live stream and stops the reconnect loop", async () => {
    const { connection, daemon } = await liveHarness();
    expect(daemon.streamLiveCount()).toBe(1);
    connection.close();
    await vi.waitFor(() => expect(daemon.streamLiveCount()).toBe(0));
    const streamsOpened = daemon.callCount("streamEvents");
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(daemon.callCount("streamEvents")).toBe(streamsOpened);
});

it("propagates connection state into open session snapshots", async () => {
    const { daemon, chat } = await liveHarness();
    expect(chat.session?.connection).toBe("live");
    // The feed is reopened at once, so the reopened stream is held before its hello.
    daemon.pause("streamEvents");
    daemon.streamDropAll();
    await vi.waitFor(() => expect(chat.session?.connection).toBe("reconnecting"));
});

// --- duplicated events ---------------------------------------------------

it("applies a redelivered message.created only once", async () => {
    const { daemon, chat, sessionId } = await liveHarness();
    const event = daemon.eventEmit("message.created", {
        agentId: sessionId,
        message: fakeUserMessage({ id: "m1", content: [{ type: "text", text: "once" }] }),
        runId: null,
    });
    await vi.waitFor(() => expect(userMessages(chat.elements)).toHaveLength(1));

    daemon.eventRedeliver(event);
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(userMessages(chat.elements)).toHaveLength(1);
    expect(userMessages(chat.elements)[0]?.text).toBe("once");
});

it("preserves configuration and diagnostic identities from live delivery through history reload", async () => {
    const { daemon, connection, chat, sessionId } = await liveHarness();
    const before: MessageMode = {
        providerId: "claude",
        providerType: "claude",
        account: { id: "work", label: "Work" },
        modelId: "opus",
        effort: "high",
        serviceTier: null,
        permissionMode: "auto",
    };
    const after: MessageMode = {
        ...before,
        providerId: "claude_extra",
        account: { id: "personal", label: "Personal" },
    };
    const messages: Message[] = [
        {
            id: "baseline",
            role: "service",
            createdAt: 1,
            metadata: {},
            content: [
                { type: "configuration", before: null, after: before, beforeMessageId: null },
            ],
        },
        {
            id: "configuration",
            role: "service",
            createdAt: 2,
            metadata: {},
            content: [{ type: "configuration", before, after, beforeMessageId: "baseline" }],
        },
        {
            id: "opaque-durable-history-id",
            role: "service",
            createdAt: 3,
            metadata: {},
            content: [{ type: "text", text: "Authentication failed\n  preserved details" }],
            error: {
                code: "authentication_failed",
                mode: after,
                credentialSource: {
                    kind: "native_login",
                    location: "Claude Code sign-in",
                    host: "Agent host",
                },
                recovery: { steps: ["Retry first."], actions: ["ask_chief"] },
            },
        },
    ];
    const run = fakeRun({ id: "configuration-run", status: "running", messages });
    daemon.historySet(sessionId, [run]);
    daemon.eventEmit("run.started", { agentId: sessionId, run, acceptedMessageIds: [] });
    for (const message of messages) {
        const event = daemon.eventEmit("message.created", {
            agentId: sessionId,
            message,
            runId: run.id,
        });
        daemon.eventRedeliver(event);
    }
    const diagnosticElements = (elements: readonly ChatElement[]) =>
        elements.filter(
            (element) => element.kind === "configuration" || element.kind === "failure",
        );
    await vi.waitFor(() => expect(diagnosticElements(chat.elements)).toHaveLength(2));
    const live = diagnosticElements(chat.elements);
    expect(live[1]).toMatchObject({
        kind: "failure",
        messageId: "opaque-durable-history-id",
        error: { mode: after },
    });
    expect(chat.elements.some((element) => element.id.includes("baseline"))).toBe(false);
    connection.close();
    const reloaded = harnessOpen(daemon);
    groupsWatch(reloaded.connection);
    const replay = sessionWatch(reloaded.connection, sessionId);
    await vi.waitFor(() => expect(diagnosticElements(replay.elements)).toEqual(live));
});

it("ignores a redelivered message.delta instead of appending its text twice", async () => {
    const { daemon, chat, sessionId } = await liveHarness();
    daemon.eventEmit("run.started", {
        agentId: sessionId,
        run: fakeRun({ id: "r1", status: "running" }),
        acceptedMessageIds: [],
    });
    daemon.eventEmit("message.created", {
        agentId: sessionId,
        message: fakeAgentMessage({ id: "a1", content: [{ type: "text", text: "Hel" }] }),
        runId: "r1",
    });
    const delta = daemon.eventEmit("message.delta", {
        agentId: sessionId,
        runId: "r1",
        messageId: "a1",
        blockIndex: 0,
        offset: 3,
        append: "lo",
    });
    await vi.waitFor(() => expect(agentTexts(chat.elements)[0]?.text).toBe("Hello"));

    daemon.eventRedeliver(delta);
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(agentTexts(chat.elements)).toHaveLength(1);
    expect(agentTexts(chat.elements)[0]?.text).toBe("Hello");
});

/** A turn streaming "Hello" into a1, one delta in. */
async function streamingHarness() {
    const harness = await liveHarness();
    const { daemon, chat, sessionId } = harness;
    turnStartEmit(daemon, sessionId, "r1");
    daemon.eventEmit("message.created", {
        agentId: sessionId,
        message: fakeAgentMessage({ id: "a1", content: [{ type: "text", text: "Hel" }] }),
        runId: "r1",
    });
    daemon.eventEmit("message.delta", {
        agentId: sessionId,
        runId: "r1",
        messageId: "a1",
        blockIndex: 0,
        offset: 3,
        append: "lo",
    });
    await vi.waitFor(() => expect(agentTexts(chat.elements)[0]?.text).toBe("Hello"));
    const delta = (offset: number, append: string) =>
        daemon.eventEmit("message.delta", {
            agentId: sessionId,
            runId: "r1",
            messageId: "a1",
            blockIndex: 0,
            offset,
            append,
        });
    const history = (text: string) =>
        daemon.historySet(sessionId, [
            fakeRun({
                id: "r1",
                status: "running",
                messages: [fakeAgentMessage({ id: "a1", content: [{ type: "text", text }] })],
            }),
        ]);
    return { ...harness, delta, history };
}

it("reads a message again when a delta goes missing mid-stream, and streams on from there", async () => {
    const { daemon, chat, waits, delta, history } = await streamingHarness();
    const loads = daemon.callCount("getMessages");
    // ", " at offset 5 never arrives; the server has it.
    history("Hello, world");
    delta(7, "world");
    await vi.waitFor(() => expect(agentTexts(chat.elements)[0]?.text).toBe("Hello, world"));
    expect(daemon.callCount("getMessages")).toBe(loads + 1);
    expect(waits).toContain(300);

    // The stream carries on from the text read, before any complete snapshot.
    delta(12, "!");
    await vi.waitFor(() => expect(agentTexts(chat.elements)[0]?.text).toBe("Hello, world!"));
    expect(agentTexts(chat.elements)).toHaveLength(1);

    // A later gap in the same message is read for again.
    history("Hello, world! How are you?");
    delta(18, "are you?");
    await vi.waitFor(() =>
        expect(agentTexts(chat.elements)[0]?.text).toBe("Hello, world! How are you?"),
    );
    expect(daemon.callCount("getMessages")).toBe(loads + 2);
});

it("reads once for a gap the read does not mend, then waits for the complete message", async () => {
    const { daemon, chat, sessionId, delta, history } = await streamingHarness();
    const loads = daemon.callCount("getMessages");
    // History lags the stream: the read cannot mend it.
    history("Hello");
    delta(7, "world");
    await vi.waitFor(() => expect(daemon.callCount("getMessages")).toBe(loads + 1));
    await new Promise((resolve) => setTimeout(resolve, 5));
    delta(12, "!");
    delta(13, " Bye");
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(daemon.callCount("getMessages")).toBe(loads + 1);
    expect(agentTexts(chat.elements)[0]?.text).toBe("Hello");

    daemon.eventEmit("message.updated", {
        agentId: sessionId,
        runId: "r1",
        message: fakeAgentMessage({
            id: "a1",
            content: [{ type: "text", text: "Hello, world! Bye" }],
        }),
    });
    await vi.waitFor(() => expect(agentTexts(chat.elements)[0]?.text).toBe("Hello, world! Bye"));
    expect(daemon.callCount("getMessages")).toBe(loads + 1);
});

/**
 * A turn streaming "Hello" into a1 from a daemon that sends `message.partial`, its two deltas
 * numbered 1 and 2. The grace a gap waits for a partial passes only when the test says so.
 */
async function partialStreamingHarness() {
    const daemon = fakeHappyAgentDaemonCreate();
    daemon.messagePartialsSupportedSet(true);
    const graces: (() => void)[] = [];
    const harness = harnessOpen(daemon, {
        wait: (milliseconds) =>
            milliseconds === MESSAGE_PARTIAL_GRACE_MS
                ? new Promise((resolve) => graces.push(resolve))
                : undefined,
    });
    const project = daemon.projectSeed({ id: "project-a" });
    const agent = daemon.agentSeed(project.id, { id: "agent-a" });
    const sessionId = agent.id;
    groupsWatch(harness.connection);
    const chat = sessionWatch(harness.connection, sessionId);
    await vi.waitFor(() => expect(chat.session?.connection).toBe("live"));
    turnStartEmit(daemon, sessionId, "r1");
    daemon.eventEmit("message.created", {
        agentId: sessionId,
        message: fakeAgentMessage({ id: "a1", content: [{ type: "text", text: "" }] }),
        runId: "r1",
    });
    const delta = (seq: number, offset: number, append: string) =>
        daemon.eventEmit("message.delta", {
            agentId: sessionId,
            runId: "r1",
            messageId: "a1",
            blockIndex: 0,
            offset,
            append,
            seq,
        });
    const partial = (seq: number, text: string, messageId = "a1") =>
        daemon.eventEmit("message.partial", {
            agentId: sessionId,
            runId: "r1",
            message: fakeAgentMessage({ id: messageId, content: [{ type: "text", text }] }),
            seq,
        });
    delta(1, 0, "Hel");
    delta(2, 3, "lo");
    await vi.waitFor(() => expect(agentTexts(chat.elements)[0]?.text).toBe("Hello"));
    const gracesPass = () => {
        for (const resolve of graces.splice(0)) resolve();
    };
    return { ...harness, chat, sessionId, delta, partial, graces, gracesPass };
}

it("mends a skipped delta from the next message.partial without reading the session again", async () => {
    const { daemon, chat, waits, delta, partial, graces, gracesPass } =
        await partialStreamingHarness();
    const loads = daemon.callCount("getMessages");
    // Delta 3, ", world", never arrives; 4 waits behind the gap with the text kept.
    delta(4, 12, "!");
    await vi.waitFor(() => expect(graces).toHaveLength(1));
    expect(waits).toContain(MESSAGE_PARTIAL_GRACE_MS);
    expect(agentTexts(chat.elements)[0]?.text).toBe("Hello");

    // The partial holds 3; the held 4 goes on after it.
    partial(3, "Hello, world");
    await vi.waitFor(() => expect(agentTexts(chat.elements)[0]?.text).toBe("Hello, world!"));
    gracesPass();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(daemon.callCount("getMessages")).toBe(loads);

    // The stream carries on from the mended copy.
    delta(5, 13, " Bye");
    await vi.waitFor(() => expect(agentTexts(chat.elements)[0]?.text).toBe("Hello, world! Bye"));
    expect(agentTexts(chat.elements)).toHaveLength(1);
    expect(daemon.callCount("getMessages")).toBe(loads);
});

it("reads the session again once a skipped delta waits out its grace with no whole copy", async () => {
    const { daemon, chat, sessionId, delta, graces, gracesPass } = await partialStreamingHarness();
    const loads = daemon.callCount("getMessages");
    daemon.historySet(sessionId, [
        fakeRun({
            id: "r1",
            status: "running",
            messages: [
                fakeAgentMessage({ id: "a1", content: [{ type: "text", text: "Hello, world!" }] }),
            ],
        }),
    ]);
    delta(4, 12, "!");
    await vi.waitFor(() => expect(graces).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(daemon.callCount("getMessages")).toBe(loads);

    gracesPass();
    await vi.waitFor(() => expect(agentTexts(chat.elements)[0]?.text).toBe("Hello, world!"));
    expect(daemon.callCount("getMessages")).toBe(loads + 1);
});

it("starts a message this connection never saw from its message.partial", async () => {
    const { daemon, chat, sessionId, partial } = await partialStreamingHarness();
    const loads = daemon.callCount("getMessages");
    partial(4, "Joined late", "a2");
    await vi.waitFor(() =>
        expect(agentTexts(chat.elements).map((element) => element.text)).toEqual([
            "Hello",
            "Joined late",
        ]),
    );
    daemon.eventEmit("message.delta", {
        agentId: sessionId,
        runId: "r1",
        messageId: "a2",
        blockIndex: 0,
        offset: 11,
        append: ", then streamed",
        seq: 5,
    });
    await vi.waitFor(() =>
        expect(agentTexts(chat.elements)[1]?.text).toBe("Joined late, then streamed"),
    );
    expect(daemon.callCount("getMessages")).toBe(loads);
});

it("ignores a message.partial older than the copy, and the deltas a newer one already holds", async () => {
    const { daemon, chat, delta, partial } = await partialStreamingHarness();
    const loads = daemon.callCount("getMessages");
    // A stale partial, relayed after the deltas past it.
    partial(1, "Hel");
    delta(3, 5, ", world");
    await vi.waitFor(() => expect(agentTexts(chat.elements)[0]?.text).toBe("Hello, world"));

    // A partial ahead of the deltas it holds: they then change nothing.
    partial(5, "Hello, world! Bye");
    await vi.waitFor(() => expect(agentTexts(chat.elements)[0]?.text).toBe("Hello, world! Bye"));
    delta(4, 12, "!");
    delta(5, 13, " Bye");
    delta(6, 17, ".");
    await vi.waitFor(() => expect(agentTexts(chat.elements)[0]?.text).toBe("Hello, world! Bye."));
    expect(agentTexts(chat.elements)).toHaveLength(1);
    expect(daemon.callCount("getMessages")).toBe(loads);
});

it("keeps the final copy and the finished run over a message.partial that arrives after them", async () => {
    const { daemon, chat, sessionId, partial } = await partialStreamingHarness();
    const loads = daemon.callCount("getMessages");
    daemon.eventEmit("message.updated", {
        agentId: sessionId,
        runId: "r1",
        message: fakeAgentMessage({ id: "a1", content: [{ type: "text", text: "Hello, world" }] }),
        seq: 3,
    });
    await vi.waitFor(() => expect(agentTexts(chat.elements)[0]?.text).toBe("Hello, world"));
    // Written before the final copy, delivered after it.
    partial(3, "Hello, wor");
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(agentTexts(chat.elements)[0]?.text).toBe("Hello, world");

    daemon.eventEmit("run.finished", {
        agentId: sessionId,
        run: fakeRun({ id: "r1", status: "completed", endedAt: 2 }),
    });
    await vi.waitFor(() => expect(chat.session?.status).toBe("idle"));
    // Even one numbered past the copy: the run is over.
    partial(9, "Hello, world and more");
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(agentTexts(chat.elements).map((element) => element.text)).toEqual(["Hello, world"]);
    expect(daemon.callCount("getMessages")).toBe(loads);
});

it("reads the session at once when the run finishes before a skipped delta is mended", async () => {
    const { daemon, chat, sessionId, delta, gracesPass } = await partialStreamingHarness();
    const loads = daemon.callCount("getMessages");
    daemon.historySet(sessionId, [
        fakeRun({
            id: "r1",
            status: "completed",
            endedAt: 2,
            messages: [
                fakeAgentMessage({ id: "a1", content: [{ type: "text", text: "Hello, world!" }] }),
            ],
        }),
    ]);
    delta(4, 12, "!");
    daemon.eventEmit("run.finished", {
        agentId: sessionId,
        run: fakeRun({ id: "r1", status: "completed", endedAt: 2 }),
    });
    await vi.waitFor(() => expect(agentTexts(chat.elements)[0]?.text).toBe("Hello, world!"));
    expect(daemon.callCount("getMessages")).toBe(loads + 1);
    gracesPass();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(daemon.callCount("getMessages")).toBe(loads + 1);
});

it("keeps the newer agent when its agent.created arrives again after an update", async () => {
    const { connection, daemon } = harnessOpen();
    const project = daemon.projectSeed({ id: "project-a" });
    const created = daemon.agentSeed(project.id, { id: "agent-a", title: "First" });
    const groups = groupsWatch(connection);
    const title = () => groups.projects[0]?.sessions.find(({ id }) => id === created.id)?.title;
    await vi.waitFor(() => expect(title()).toBe("First"));
    daemon.eventEmit("agent.updated", {
        agentId: created.id,
        previousVersion: created.version,
        version: daemon.versionNext(),
        changes: { title: "Renamed", updatedAt: 42_000 },
    });
    await vi.waitFor(() => expect(title()).toBe("Renamed"));

    // A relay that sends a batch again gives it new cursors, so only the version tells it apart.
    daemon.eventEmit("agent.created", { agent: created });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(title()).toBe("Renamed");
});

it("resumes from the snapshot's cursor after a gap, even one that sorts below the cursor held", async () => {
    const { connection, daemon } = harnessOpen();
    const project = daemon.projectSeed({ id: "project-a" });
    const agent = daemon.agentSeed(project.id, { id: "agent-a", title: "First" });
    const groups = groupsWatch(connection);
    const title = () => groups.projects[0]?.sessions.find(({ id }) => id === agent.id)?.title;
    await vi.waitFor(() => expect(title()).toBe("First"));
    daemon.eventEmit("agent.updated", {
        agentId: agent.id,
        previousVersion: agent.version,
        version: daemon.versionNext(),
        changes: { title: "Before the cutover", updatedAt: 2 },
    });
    await vi.waitFor(() => expect(title()).toBe("Before the cutover"));
    const held = daemon.cursorLatest();
    const bootstraps = daemon.callCount("getDesktopBootstrap");

    // A new event store: its head sorts below every cursor this connection has seen.
    daemon.journalRestart();
    await vi.waitFor(() =>
        expect(daemon.callCount("getDesktopBootstrap")).toBeGreaterThan(bootstraps),
    );
    await vi.waitFor(() => expect(daemon.streamLiveCount()).toBe(1));
    const resumed = daemon.streamOpens.at(-1)!;
    expect(resumed.localeCompare(held)).toBeLessThan(0);
    daemon.eventEmit("agent.updated", {
        agentId: agent.id,
        previousVersion: daemon.agentGet(agent.id).version,
        version: daemon.versionNext(),
        changes: { title: "After the cutover", updatedAt: 3 },
    });
    await vi.waitFor(() => expect(title()).toBe("After the cutover"));
    // One gap, one snapshot: the feed is not answered with the gap again.
    expect(daemon.callCount("getDesktopBootstrap")).toBe(bootstraps + 1);
});

it("drops an event replayed from before the bootstrap cursor", async () => {
    const daemon = fakeHappyAgentDaemonCreate();
    const project = daemon.projectSeed({ id: "project-a" });
    daemon.agentSeed(project.id, { id: "agent-a" });
    // Journaled before the client ever connected: bootstrap already covers it.
    const stale = daemon.eventEmit("message.created", {
        agentId: "agent-a",
        message: fakeUserMessage({ id: "old", content: [{ type: "text", text: "stale" }] }),
        runId: null,
    });
    const { connection } = harnessOpen(daemon);
    const groups = groupsWatch(connection);
    const chat = sessionWatch(connection, "agent-a");
    await vi.waitFor(() => {
        expect(groups.state.connection).toBe("live");
        expect(chat.session?.connection).toBe("live");
    });

    daemon.eventRedeliver(stale);
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(userMessages(chat.elements)).toHaveLength(0);
});

it("keeps one run group when run.started is redelivered", async () => {
    const { daemon, chat, sessionId } = await liveHarness();
    const started = daemon.eventEmit("run.started", {
        agentId: sessionId,
        run: fakeRun({ id: "r1", status: "running" }),
        acceptedMessageIds: [],
    });
    await vi.waitFor(() => expect(chat.session?.status).toBe("running"));

    daemon.eventRedeliver(started);
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(chat.elements.filter((element) => element.kind === "inference")).toHaveLength(1);
});

it("refetches on an out-of-order agent.updated instead of clobbering newer state", async () => {
    const { daemon, chat, sessionId } = await liveHarness();
    const fresh = daemon.versionNext();
    const current = { ...daemon.agentGet(sessionId), title: "Fresh", version: fresh };
    daemon.agentReplace(current);
    daemon.eventEmit("agent.updated", {
        agentId: sessionId,
        previousVersion: daemon.agentGet(sessionId).version,
        version: fresh,
        changes: { title: "Fresh" },
    });
    await vi.waitFor(() => expect(chat.session?.title).toBe("Fresh"));

    // A late event from an older lineage: its previousVersion matches nothing
    // the client holds, so the truth must come from a refetch.
    daemon.eventEmit("agent.updated", {
        agentId: sessionId,
        previousVersion: "version-000000000000",
        version: "version-000000000001",
        changes: { title: "Stale" },
    });
    await vi.waitFor(() => expect(daemon.callCount("getAgent")).toBeGreaterThanOrEqual(2));
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(chat.session?.title).toBe("Fresh");
});

it("does not duplicate the session row when agent.created is redelivered", async () => {
    const { daemon, groups } = await liveHarness();
    const created = daemon.eventEmit("agent.created", {
        agent: daemon.agentSeed("project-a", { id: "agent-b" }),
    });
    await vi.waitFor(() =>
        expect(groups.projects[0]?.sessions.map((session) => session.id)).toContain("agent-b"),
    );

    daemon.eventRedeliver(created);
    await new Promise((resolve) => setTimeout(resolve, 5));
    const ids = groups.projects[0]?.sessions.map((session) => session.id) ?? [];
    expect(ids.filter((id) => id === "agent-b")).toHaveLength(1);
});

// --- sent message reconciliation ------------------------------------------

it("voice acceptance waits for authority and preserves the optimistic row identity", async () => {
    const { connection, daemon, chat, sessionId } = await liveHarness();
    const release = daemon.pause("sendMessage");
    let accepted = false;
    const sent = connection.sendMessageConfirmed(sessionId, "Reviewed voice text").then(() => {
        accepted = true;
    });
    const optimistic = userMessages(chat.elements)[0]!;
    expect(optimistic.authority).toBe("local");
    await Promise.resolve();
    expect(accepted).toBe(false);
    release();
    await sent;
    expect(accepted).toBe(true);
    const authoritative = userMessages(chat.elements)[0]!;
    expect(authoritative.authority).toBe("server");
    expect(authoritative.id).toBe(optimistic.id);
    expect(authoritative.messageId).toBe(optimistic.messageId);
    expect(daemon.callCount("sendMessage")).toBe(1);
});

it("voice acceptance resolves from an authoritative event before the HTTP response", async () => {
    const { connection, daemon, chat, sessionId } = await liveHarness();
    const release = daemon.pause("sendMessage:respond");
    try {
        await connection.sendMessageConfirmed(sessionId, "Exact confirmed text");
        expect(userMessages(chat.elements)).toHaveLength(1);
        expect(userMessages(chat.elements)[0]?.authority).toBe("server");
        expect(daemon.callCount("sendMessage")).toBe(1);
    } finally {
        release();
    }
});

it("voice acceptance rejects a delayed daemon refusal without claiming delivery or retrying", async () => {
    const { connection, daemon, chat, sessionId } = await liveHarness();
    daemon.failOnce("sendMessage", new HappyAgentApiError(400, "refused", "invalid_request", null));
    const sent = connection.sendMessageConfirmed(sessionId, "Do not claim this was sent");
    expect(userMessages(chat.elements)[0]?.authority).toBe("local");
    await expect(sent).rejects.toThrow("not accepted");
    expect(userMessages(chat.elements)).toEqual([]);
    expect(daemon.callCount("sendMessage")).toBe(1);
});

it("fails a send a draining daemon refuses at once, and says the daemon takes nothing new", async () => {
    const { connection, daemon, chat, groups, sessionId } = await liveHarness();
    expect(groups.state.admitting).toBeUndefined();
    daemon.failOnce(
        "sendMessage",
        new HappyAgentApiError(503, "Happy Agent is draining.", "draining", null),
    );
    const mutationId = connection.sendMessage(sessionId, "Racing the start of a drain");
    expect(userMessages(chat.elements)).toHaveLength(1);
    await expect(connection.sendAcceptanceWait(mutationId)).rejects.toBeInstanceOf(
        MessageRefusedError,
    );
    // Refused for good rather than retried for minutes, and its one row gone.
    expect(daemon.callCount("sendMessage")).toBe(1);
    expect(userMessages(chat.elements)).toEqual([]);
    expect(groups.state.admitting).toBe(false);
});

it("shows an optimistic message immediately and keeps its identity once the daemon takes it", async () => {
    const { connection, daemon, chat, sessionId } = await liveHarness();
    const release = daemon.pause("sendMessage");
    const mutationId = connection.sendMessage(sessionId, "hello there");

    expect(userMessages(chat.elements)).toHaveLength(1);
    expect(userMessages(chat.elements)[0]?.messageId).toBe(mutationId);
    expect(userMessages(chat.elements)[0]?.text).toBe("hello there");

    release();
    // The identity is the client's own and the daemon adopts it — "reusing it
    // returns the existing message" — so a send that lands changes nothing the
    // reader can see. That is the whole point: there is no identity swap to
    // survive, and the row drawn before the request cannot be replaced by a
    // second one carrying the same message under another name.
    await vi.waitFor(() => expect(daemon.callCount("sendMessage")).toBe(1));
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(userMessages(chat.elements)).toHaveLength(1);
    expect(userMessages(chat.elements)[0]?.messageId).toBe(mutationId);
    expect(userMessages(chat.elements)[0]?.id).toBe(`message:${mutationId}`);
    // The id the row was drawn under is the id the daemon was asked to use.
    const sent = daemon.calls.find((call) => call.method === "sendMessage");
    expect((sent?.args[1] as { id?: string } | undefined)?.id).toBe(mutationId);
});

it("does not duplicate the sent message when its event beats the HTTP response", async () => {
    const { connection, daemon, chat, sessionId } = await liveHarness();
    const release = daemon.pause("sendMessage:respond");
    const mutationId = connection.sendMessage(sessionId, "race");

    // The stream event arrives while the response is still held. It carries the
    // client's own identity, so it lands on the row already there instead of
    // adding a second one beside it.
    await vi.waitFor(() => expect(daemon.callCount("sendMessage")).toBe(1));
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(userMessages(chat.elements)).toHaveLength(1);
    expect(userMessages(chat.elements)[0]?.messageId).toBe(mutationId);

    release();
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(userMessages(chat.elements)).toHaveLength(1);
    expect(userMessages(chat.elements)[0]?.messageId).toBe(mutationId);
});

it("removes the optimistic message and reports the rejection when the send fails", async () => {
    const { connection, daemon, chat, rejections, sessionId } = await liveHarness();
    // Refused rather than lost: a send is retried through anything that might
    // be transport, so only a failure the daemon owns ends the attempt and
    // takes the message off the screen.
    daemon.failOnce(
        "sendMessage",
        new HappyAgentApiError(400, "the daemon refused", "invalid_request", null),
    );
    const mutationId = connection.sendMessage(sessionId, "doomed");
    expect(userMessages(chat.elements)).toHaveLength(1);

    await vi.waitFor(() => expect(rejections).toHaveLength(1));
    expect(rejections[0]).toMatchObject({
        action: "send_message",
        mutationId,
        type: "mutation_rejected",
    });
    expect(userMessages(chat.elements)).toHaveLength(0);
    expect(chat.deltas.filter((delta) => delta.type === "mutation_rejected")).toHaveLength(1);
});

it("retries a send the daemon never answered and reports nothing when it lands", async () => {
    const { connection, daemon, chat, rejections, sessionId } = await liveHarness();
    daemon.failOnce("sendMessage", new Error("connection reset"));
    const mutationId = connection.sendMessage(sessionId, "kept");

    await vi.waitFor(() => expect(daemon.callCount("sendMessage")).toBe(2));
    await new Promise((resolve) => setTimeout(resolve, 5));
    // The retry reuses the same identity, so the message the reader has been
    // looking at throughout is the one that landed — not a second copy of it.
    expect(rejections).toHaveLength(0);
    expect(userMessages(chat.elements)).toHaveLength(1);
    expect(userMessages(chat.elements)[0]?.messageId).toBe(mutationId);
});

it("marks pending messages accepted and moves them under the run that took them", async () => {
    const { daemon, chat, sessionId } = await liveHarness();
    daemon.eventEmit("message.created", {
        agentId: sessionId,
        message: fakeUserMessage({ id: "m1" }),
        runId: null,
    });
    await vi.waitFor(() => expect(userMessages(chat.elements)).toHaveLength(1));
    expect(userMessages(chat.elements)[0]?.groupId).toBe("pending:m1");

    daemon.eventEmit("run.started", {
        agentId: sessionId,
        run: fakeRun({ id: "r1", status: "running" }),
        acceptedMessageIds: ["m1"],
    });
    await vi.waitFor(() => expect(userMessages(chat.elements)[0]?.groupId).toBe("r1"));
    expect(userMessages(chat.elements)).toHaveLength(1);
    expect(chat.session?.status).toBe("running");
});

it.each(["run.started", "run.boundary"] as const)(
    "keeps an accepted message visible in every %s snapshot",
    async (eventType) => {
        const { daemon, chat, sessionId } = await liveHarness();
        const previous = fakeRun({ id: "previous", status: "running", startedAt: 1 });
        daemon.eventEmit("run.started", {
            agentId: sessionId,
            run: previous,
            acceptedMessageIds: [],
        });
        daemon.eventEmit("message.created", {
            agentId: sessionId,
            message: fakeUserMessage({ id: "next", delivery: "steer" }),
            runId: null,
        });
        await vi.waitFor(() => expect(userMessages(chat.elements)).toHaveLength(1));
        const before = chat.deltas.length;
        const startedRun = fakeRun({ id: "next-run", status: "running", startedAt: 2 });
        if (eventType === "run.started") {
            daemon.eventEmit(eventType, {
                agentId: sessionId,
                run: startedRun,
                acceptedMessageIds: ["next"],
            });
        } else {
            daemon.eventEmit(eventType, {
                agentId: sessionId,
                finishedRun: { ...previous, status: "completed", endedAt: 2 },
                startedRun,
                acceptedMessageIds: ["next"],
            });
        }
        await vi.waitFor(() => expect(userMessages(chat.elements)[0]?.groupId).toBe(startedRun.id));
        const published = chat.deltas
            .slice(before)
            .filter((delta) => delta.type === "elements_changed");
        expect(published.length).toBeGreaterThan(0);
        for (const delta of published)
            expect(userMessages(delta.elements).map((message) => message.messageId)).toEqual([
                "next",
            ]);
    },
);

it("preserves the daemon's message order when timestamps tie", async () => {
    const daemon = fakeHappyAgentDaemonCreate();
    const project = daemon.projectSeed({ id: "project-a" });
    daemon.agentSeed(project.id, { id: "agent-a" });
    daemon.historySet("agent-a", [
        fakeRun({
            id: "z-first-run",
            startedAt: 1,
            messages: [
                fakeAgentMessage({ id: "z-first", content: [{ type: "text", text: "First" }] }),
                fakeAgentMessage({ id: "a-second", content: [{ type: "text", text: "Second" }] }),
            ],
        }),
        fakeRun({
            id: "a-second-run",
            startedAt: 2,
            messages: [fakeAgentMessage({ id: "last", content: [{ type: "text", text: "Last" }] })],
        }),
    ]);
    const { connection } = harnessOpen(daemon);
    groupsWatch(connection);
    const chat = sessionWatch(connection, "agent-a");
    await vi.waitFor(() => expect(agentTexts(chat.elements)).toHaveLength(3));
    expect(agentTexts(chat.elements).map((element) => element.text)).toEqual([
        "First",
        "Second",
        "Last",
    ]);
});

it("preserves live run order when their start timestamps tie", async () => {
    const { daemon, chat, sessionId } = await liveHarness();
    for (const [id, text] of [
        ["z-first-run", "First"],
        ["a-second-run", "Second"],
    ] as const) {
        const run = fakeRun({ id, startedAt: 1 });
        daemon.eventEmit("run.started", { agentId: sessionId, run, acceptedMessageIds: [] });
        daemon.eventEmit("message.created", {
            agentId: sessionId,
            message: fakeAgentMessage({ id, content: [{ type: "text", text }] }),
            runId: run.id,
        });
    }
    await vi.waitFor(() => expect(agentTexts(chat.elements)).toHaveLength(2));
    expect(agentTexts(chat.elements).map((element) => element.text)).toEqual(["First", "Second"]);
});

it("starts sends without waiting for draft persistence or another send", async () => {
    const { connection, daemon, sessionId } = await liveHarness();
    const releaseDraft = daemon.pause("saveAgentDraft");
    const release = daemon.pause("sendMessage");
    connection.setDraft(sessionId, "");
    await vi.waitFor(() => expect(daemon.callCount("saveAgentDraft")).toBe(1));
    connection.sendMessage(sessionId, "first");
    connection.sendMessage(sessionId, "second");
    await vi.waitFor(() => expect(daemon.callCount("sendMessage")).toBe(2));
    const texts = daemon.calls
        .filter((call) => call.method === "sendMessage")
        .map((call) => (call.args[1] as { text: string }).text);
    expect(texts).toEqual(["first", "second"]);
    release();
    releaseDraft();
});

// --- streaming content reconciliation --------------------------------------

it("merges a cumulative message.updated snapshot without duplicating streamed text", async () => {
    const { daemon, chat, sessionId } = await liveHarness();
    daemon.eventEmit("run.started", {
        agentId: sessionId,
        run: fakeRun({ id: "r1", status: "running" }),
        acceptedMessageIds: [],
    });
    daemon.eventEmit("message.created", {
        agentId: sessionId,
        message: fakeAgentMessage({ id: "a1", content: [{ type: "text", text: "Hel" }] }),
        runId: "r1",
    });
    daemon.eventEmit("message.delta", {
        agentId: sessionId,
        runId: "r1",
        messageId: "a1",
        blockIndex: 0,
        offset: 3,
        append: "lo",
    });
    daemon.eventEmit("message.updated", {
        agentId: sessionId,
        runId: "r1",
        message: fakeAgentMessage({ id: "a1", content: [{ type: "text", text: "Hello" }] }),
    });
    await vi.waitFor(() => expect(agentTexts(chat.elements)[0]?.text).toBe("Hello"));
    expect(agentTexts(chat.elements)).toHaveLength(1);
});

it("keeps one tool row while its arguments stream and shows it finished at the end", async () => {
    const { daemon, chat, sessionId } = await liveHarness();
    daemon.eventEmit("run.started", {
        agentId: sessionId,
        run: fakeRun({ id: "r1", status: "running" }),
        acceptedMessageIds: [],
    });
    daemon.eventEmit("message.created", {
        agentId: sessionId,
        message: fakeAgentMessage({ id: "a1", content: [{ type: "text", text: "Running it" }] }),
        runId: "r1",
    });
    // The provider streams the call's arguments: every snapshot of the same
    // still-running block carries more of them.
    for (const args of [{ command: "ls" }, { command: "ls -la" }, { command: "ls -la /tmp" }]) {
        daemon.eventEmit("message.updated", {
            agentId: sessionId,
            runId: "r1",
            message: fakeAgentMessage({
                id: "a1",
                content: [
                    { type: "text", text: "Running it" },
                    {
                        type: "tool_call",
                        id: "tool-a1-1",
                        name: "Bash",
                        status: "running",
                        arguments: args,
                    },
                ],
            }),
        });
    }
    daemon.eventEmit("message.updated", {
        agentId: sessionId,
        runId: "r1",
        message: fakeAgentMessage({
            id: "a1",
            content: [
                { type: "text", text: "Running it" },
                {
                    type: "tool_call",
                    id: "tool-a1-1",
                    name: "Bash",
                    status: "completed",
                    arguments: { command: "ls -la /tmp" },
                    result: { output: "ok" },
                },
            ],
        }),
    });

    await vi.waitFor(() => {
        const tools = chat.elements.filter((element) => element.kind === "tool_call");
        expect(tools).toHaveLength(1);
        expect(tools[0]?.status).toBe("succeeded");
    });
    expect(agentTexts(chat.elements).map((element) => element.text)).toEqual(["Running it"]);
});

it("shows a message.updated wholesale, never merged with the copy it replaces", async () => {
    const { daemon, chat, sessionId } = await liveHarness();
    daemon.eventEmit("run.started", {
        agentId: sessionId,
        run: fakeRun({ id: "r1", status: "running" }),
        acceptedMessageIds: [],
    });
    daemon.eventEmit("message.created", {
        agentId: sessionId,
        message: fakeAgentMessage({
            id: "a1",
            content: [
                { type: "text", text: "Hello world" },
                {
                    type: "tool_call",
                    id: "tool-a1-1",
                    name: "Bash",
                    status: "completed",
                    arguments: { command: "ls" },
                    result: { output: "ok" },
                },
            ],
        }),
        runId: "r1",
    });
    await vi.waitFor(() => expect(agentTexts(chat.elements)).toHaveLength(1));

    // A whole copy is the message as the daemon holds it now, whatever the copy before it held.
    daemon.eventEmit("message.updated", {
        agentId: sessionId,
        runId: "r1",
        message: fakeAgentMessage({
            id: "a1",
            content: [
                { type: "text", text: "Hello wor" },
                {
                    type: "tool_call",
                    id: "tool-a1-1",
                    name: "Bash",
                    status: "running",
                    arguments: { command: "ls" },
                },
            ],
        }),
    });
    await vi.waitFor(() =>
        expect(agentTexts(chat.elements).map((element) => element.text)).toEqual(["Hello wor"]),
    );
    const tools = chat.elements.filter((element) => element.kind === "tool_call");
    expect(tools).toHaveLength(1);
    expect(tools[0]?.status).toBe("running");
});

it("takes a whole copy's reasoning over what streamed before it", async () => {
    const { daemon, chat, sessionId } = await liveHarness();
    daemon.eventEmit("run.started", {
        agentId: sessionId,
        run: fakeRun({ id: "r1", status: "running" }),
        acceptedMessageIds: [],
    });
    daemon.eventEmit("message.created", {
        agentId: sessionId,
        message: fakeAgentMessage({ id: "a1", content: [{ type: "reasoning", text: "th" }] }),
        runId: "r1",
    });
    daemon.eventEmit("message.delta", {
        agentId: sessionId,
        runId: "r1",
        messageId: "a1",
        blockIndex: 0,
        offset: 2,
        append: "inking",
    });
    // The next whole copy is the message as the daemon holds it, its tool call included.
    daemon.eventEmit("message.updated", {
        agentId: sessionId,
        runId: "r1",
        message: fakeAgentMessage({
            id: "a1",
            content: [
                { type: "reasoning", text: "" },
                {
                    type: "tool_call",
                    id: "tool-a1-1",
                    name: "Bash",
                    status: "running",
                    arguments: {},
                },
            ],
        }),
    });

    await vi.waitFor(() =>
        expect(chat.elements.filter((element) => element.kind === "tool_call")).toHaveLength(1),
    );
    const thinking = chat.elements.filter((element) => element.kind === "thinking");
    expect(thinking).toHaveLength(1);
    expect(thinking[0]?.kind === "thinking" && thinking[0].text).toBe("");
});

it("adds a second same-named tool call as its own row without disturbing the first", async () => {
    const { daemon, chat, sessionId } = await liveHarness();
    daemon.eventEmit("run.started", {
        agentId: sessionId,
        run: fakeRun({ id: "r1", status: "running" }),
        acceptedMessageIds: [],
    });
    const first = {
        type: "tool_call" as const,
        id: "tool-a1-1",
        name: "Bash",
        status: "completed" as const,
        arguments: { command: "first" },
        result: { output: "done" },
    };
    daemon.eventEmit("message.created", {
        agentId: sessionId,
        message: fakeAgentMessage({ id: "a1", content: [first] }),
        runId: "r1",
    });
    daemon.eventEmit("message.updated", {
        agentId: sessionId,
        runId: "r1",
        message: fakeAgentMessage({
            id: "a1",
            content: [
                first,
                {
                    type: "tool_call",
                    id: "tool-a1-2",
                    name: "Bash",
                    status: "running",
                    arguments: { command: "second" },
                },
            ],
        }),
    });

    await vi.waitFor(() => {
        const tools = chat.elements.filter((element) => element.kind === "tool_call");
        expect(tools).toHaveLength(2);
    });
    const tools = chat.elements.filter((element) => element.kind === "tool_call");
    expect(tools[0]?.status).toBe("succeeded");
    expect(tools[1]?.status).toBe("running");
});

it("shows a later provider segment from the whole copy that carries every segment", async () => {
    const { daemon, chat, sessionId } = await liveHarness();
    daemon.eventEmit("run.started", {
        agentId: sessionId,
        run: fakeRun({ id: "r1", status: "running" }),
        acceptedMessageIds: [],
    });
    daemon.eventEmit("message.created", {
        agentId: sessionId,
        message: fakeAgentMessage({ id: "a1", content: [{ type: "text", text: "Before" }] }),
        runId: "r1",
    });
    await vi.waitFor(() => expect(agentTexts(chat.elements)).toHaveLength(1));
    // The model moved on: the message accumulates its segments, so the copy carries both.
    daemon.eventEmit("message.updated", {
        agentId: sessionId,
        runId: "r1",
        message: fakeAgentMessage({
            id: "a1",
            content: [
                { type: "text", text: "Before" },
                { type: "text", text: "After" },
            ],
        }),
    });
    await vi.waitFor(() => expect(agentTexts(chat.elements)).toHaveLength(2));
    expect(agentTexts(chat.elements).map((element) => element.text)).toEqual(["Before", "After"]);
});

it("settles a finished run on the stream alone, without refetching history", async () => {
    const { daemon, chat, sessionId } = await liveHarness();
    daemon.eventEmit("run.started", {
        agentId: sessionId,
        run: fakeRun({ id: "r1", status: "running" }),
        acceptedMessageIds: [],
    });
    daemon.eventEmit("message.created", {
        agentId: sessionId,
        message: fakeAgentMessage({ id: "a1", content: [{ type: "text", text: "final text" }] }),
        runId: "r1",
    });
    await vi.waitFor(() => expect(agentTexts(chat.elements)).toHaveLength(1));
    const loads = daemon.callCount("getMessages");

    daemon.eventEmit("run.finished", {
        agentId: sessionId,
        run: fakeRun({ id: "r1", status: "completed", endedAt: 2 }),
    });
    await vi.waitFor(() => expect(chat.session?.status).toBe("idle"));

    // The stream already carried the whole turn, so ending it reads nothing
    // back: the transcript is what the events built.
    expect(daemon.callCount("getMessages")).toBe(loads);
    expect(agentTexts(chat.elements).map((element) => element.text)).toEqual(["final text"]);
});

/** Moves the agent's own status, as the host's `agent.updated` does. */
function agentStatusEmit(
    daemon: FakeHappyAgentDaemon,
    agentId: string,
    status: "idle" | "working",
): void {
    const current = daemon.agentGet(agentId);
    const version = daemon.versionNext();
    daemon.agentReplace({ ...current, status, version });
    daemon.eventEmit("agent.updated", {
        agentId,
        previousVersion: current.version,
        version,
        changes: { status },
    });
}

/** Starts a turn the way the host announces one. */
function turnStartEmit(daemon: FakeHappyAgentDaemon, agentId: string, runId: string): void {
    daemon.eventEmit("run.started", {
        agentId,
        run: fakeRun({ id: runId, status: "running" }),
        acceptedMessageIds: [],
    });
    agentStatusEmit(daemon, agentId, "working");
}

it("reads a session again when its agent goes idle and the turn's run.finished never came", async () => {
    const { daemon, chat, sessionId } = await liveHarness();
    turnStartEmit(daemon, sessionId, "r1");
    await vi.waitFor(() => expect(chat.session?.status).toBe("running"));
    const loads = daemon.callCount("getMessages");

    daemon.historySet(sessionId, [fakeRun({ id: "r1", status: "completed", endedAt: 2 })]);
    agentStatusEmit(daemon, sessionId, "idle");

    await vi.waitFor(() => expect(chat.session?.status).toBe("idle"));
    expect(daemon.callCount("getMessages")).toBe(loads + 1);
});

it("reads a stuck session once per agent version, and Stop reads it again", async () => {
    const { connection, daemon, chat, sessionId } = await liveHarness();
    turnStartEmit(daemon, sessionId, "r1");
    await vi.waitFor(() => expect(chat.session?.status).toBe("running"));
    const loads = daemon.callCount("getMessages");

    // The host itself still holds the turn running beside an idle agent: reading it again
    // cannot end it, and must not be repeated for the same answer.
    daemon.historySet(sessionId, [fakeRun({ id: "r1", status: "running" })]);
    agentStatusEmit(daemon, sessionId, "idle");
    await vi.waitFor(() => expect(daemon.callCount("getMessages")).toBe(loads + 1));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(daemon.callCount("getMessages")).toBe(loads + 1);
    expect(chat.session?.status).toBe("running");

    // Stop answers with a new idle agent, which is worth one more read.
    daemon.historySet(sessionId, [fakeRun({ id: "r1", status: "aborted", endedAt: 2 })]);
    connection.stopRun(sessionId);
    await vi.waitFor(() => expect(chat.session?.status).toBe("idle"));
    expect(daemon.callCount("getMessages")).toBe(loads + 2);
});

it("requests full described tool data on initial history and pagination", async () => {
    const daemon = fakeHappyAgentDaemonCreate();
    const project = daemon.projectSeed({ id: "project-tool-details" });
    const agent = daemon.agentSeed(project.id, { id: "agent-tool-details" });
    const run = (id: string, startedAt: number) =>
        fakeRun({
            id,
            startedAt,
            status: "completed",
            messages: [
                fakeAgentMessage({
                    id: `message-${id}`,
                    content: [
                        {
                            type: "tool_call",
                            id: `tool-${id}`,
                            name: "exec_command",
                            status: "completed",
                            arguments: {
                                description: "Run account tests",
                                cmd: "pnpm test accounts",
                            },
                            result: { output: "All account tests passed" },
                            presentation: {
                                type: "exec_command",
                                command: "pnpm test accounts",
                                output: "All account tests passed",
                            },
                        },
                    ],
                }),
            ],
        });
    const latest = run("latest", 2);
    daemon.historySet(agent.id, [latest]);
    daemon.historyHasMoreSet(agent.id, true);
    const { connection } = harnessOpen(daemon);
    groupsWatch(connection);
    let elements: readonly ChatElement[] = [];
    const transcript = connection.connectSession({
        sessionId: agent.id,
        onChange: (next) => {
            elements = next;
        },
        onError: (error) => {
            throw error;
        },
    });
    await vi.waitFor(() =>
        expect(elements.some((element) => element.kind === "tool_call")).toBe(true),
    );
    daemon.historySet(agent.id, [run("earlier", 1), latest]);
    await transcript.loadMore("latest");
    await vi.waitFor(() =>
        expect(elements.filter((element) => element.kind === "tool_call")).toHaveLength(2),
    );
    const reads = daemon.calls.filter((call) => call.method === "getMessages");
    expect(reads).toHaveLength(2);
    expect(reads.map((call) => call.args[1])).toEqual([
        expect.objectContaining({ omitToolData: false }),
        expect.objectContaining({ before: "latest", omitToolData: false }),
    ]);
    for (const element of elements) {
        if (element.kind !== "tool_call") continue;
        expect(element.arguments).toEqual({
            description: "Run account tests",
            cmd: "pnpm test accounts",
        });
        expect(element.result).toContain("All account tests passed");
    }
});

it("reopens a session that streamed while unwatched without reading its history again", async () => {
    const { connection, daemon } = harnessOpen();
    const project = daemon.projectSeed({ id: "project-a" });
    const agent = daemon.agentSeed(project.id, { id: "agent-a" });
    const groups = groupsWatch(connection);
    const first: SessionWatch = { elements: [], session: undefined, errors: [], deltas: [] };
    const handle = connection.connectSession({
        sessionId: agent.id,
        onChange(elements, session) {
            first.elements = elements;
            first.session = session;
        },
    });
    await vi.waitFor(() => {
        expect(groups.state.connection).toBe("live");
        expect(first.session?.connection).toBe("live");
    });
    handle.close();
    const loads = daemon.callCount("getMessages");

    // The reader is elsewhere while the whole turn streams.
    daemon.eventEmit("run.started", {
        agentId: agent.id,
        run: fakeRun({ id: "r1", status: "running" }),
        acceptedMessageIds: [],
    });
    daemon.eventEmit("message.created", {
        agentId: agent.id,
        message: fakeAgentMessage({ id: "a1", content: [{ type: "text", text: "Hel" }] }),
        runId: "r1",
    });
    daemon.eventEmit("message.delta", {
        agentId: agent.id,
        runId: "r1",
        messageId: "a1",
        blockIndex: 0,
        offset: 3,
        append: "lo",
    });
    await vi.waitFor(() => expect(daemon.streamOpens.length).toBeGreaterThan(0));
    await new Promise((resolve) => setTimeout(resolve, 5));

    // Coming back shows the streamed text at once, without a history read.
    const reopened = sessionWatch(connection, agent.id);
    expect(agentTexts(reopened.elements).map((element) => element.text)).toEqual(["Hello"]);

    daemon.eventEmit("run.finished", {
        agentId: agent.id,
        run: fakeRun({ id: "r1", status: "completed", endedAt: 2 }),
    });
    await vi.waitFor(() => expect(reopened.session?.status).toBe("idle"));
    expect(daemon.callCount("getMessages")).toBe(loads);
});

it("opens a prefetched session with its transcript already there, reading history once", async () => {
    const { connection, daemon } = harnessOpen();
    const project = daemon.projectSeed({ id: "project-a" });
    const agent = daemon.agentSeed(project.id, { id: "agent-a" });
    daemon.historySet(agent.id, [
        fakeRun({
            id: "r1",
            status: "completed",
            endedAt: 2,
            messages: [fakeUserMessage({ id: "m1", content: [{ type: "text", text: "earlier" }] })],
        }),
    ]);
    const groups = groupsWatch(connection);
    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));

    connection.prefetchSession(agent.id);
    connection.prefetchSession(agent.id);
    await vi.waitFor(() => expect(daemon.callCount("getMessages")).toBe(1));
    await new Promise((resolve) => setTimeout(resolve, 5));

    // The first snapshot a reader gets is the loaded transcript, not a loading one.
    const reopened = sessionWatch(connection, agent.id);
    expect(reopened.session?.historyLoading).not.toBe(true);
    expect(userMessages(reopened.elements).map((element) => element.text)).toEqual(["earlier"]);
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(daemon.callCount("getMessages")).toBe(1);
});

it("ranks the sidebar's rows on screen first, top to bottom, then the nearest off it, below before above", () => {
    const agentIds = ["a", "b", "c", "d", "e", "f", "g"];
    expect(sidebarReadAheadOrder({ agentIds, firstVisible: 2, lastVisible: 3 })).toEqual([
        "c",
        "d",
        "e",
        "b",
        "f",
        "a",
        "g",
    ]);
    // Rows on screen at the very end of the list leave only rows above.
    expect(sidebarReadAheadOrder({ agentIds, firstVisible: 5, lastVisible: 6 })).toEqual([
        "f",
        "g",
        "e",
        "d",
        "c",
        "b",
        "a",
    ]);
    // Before the sidebar has measured, the rows go in order.
    expect(sidebarReadAheadOrder({ agentIds, firstVisible: -1, lastVisible: -1 })).toEqual(
        agentIds,
    );
    expect(sidebarReadAheadOrder({ agentIds: [], firstVisible: -1, lastVisible: -1 })).toEqual([]);
});

const historyReads = (daemon: FakeHappyAgentDaemon): readonly unknown[] =>
    daemon.calls.filter((call) => call.method === "getMessages").map((call) => call.args[0]);

it("reads ahead the sessions whose sidebar rows are on screen, so opening one shows its transcript", async () => {
    const { connection, daemon } = harnessOpen(undefined, { preloadedSessions: 2 });
    const project = daemon.projectSeed({ id: "project-a" });
    const above = daemon.agentSeed(project.id, { id: "agent-above", updatedAt: 9 });
    const shown = daemon.agentSeed(project.id, { id: "agent-shown", updatedAt: 1 });
    const below = daemon.agentSeed(project.id, { id: "agent-below", updatedAt: 2 });
    const far = daemon.agentSeed(project.id, { id: "agent-far", updatedAt: 8 });
    daemon.historySet(shown.id, [
        fakeRun({
            id: "r1",
            status: "completed",
            endedAt: 2,
            messages: [fakeUserMessage({ id: "m1", content: [{ type: "text", text: "earlier" }] })],
        }),
    ]);
    const groups = groupsWatch(connection);
    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));
    // Nothing is read ahead before the sidebar says what it shows.
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(daemon.callCount("getMessages")).toBe(0);

    connection.sidebarRowsUpdate({
        agentIds: [above.id, shown.id, below.id, far.id],
        firstVisible: 1,
        lastVisible: 1,
    });
    await vi.waitFor(() => expect(daemon.callCount("getMessages")).toBe(2));
    await new Promise((resolve) => setTimeout(resolve, 5));
    // The row on screen first, then the one just below it; not the most recently updated.
    expect(historyReads(daemon)).toEqual([shown.id, below.id]);

    const reopened = sessionWatch(connection, shown.id);
    expect(reopened.session?.historyLoading).not.toBe(true);
    expect(userMessages(reopened.elements).map((element) => element.text)).toEqual(["earlier"]);
    sessionWatch(connection, below.id);
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(daemon.callCount("getMessages")).toBe(2);
    // A row further off screen was not read ahead, so opening it reads it.
    sessionWatch(connection, far.id);
    await vi.waitFor(() => expect(daemon.callCount("getMessages")).toBe(3));
});

it("reads ahead again when the sidebar scrolls, letting go of rows that left the read-ahead", async () => {
    const { connection, daemon } = harnessOpen(undefined, { preloadedSessions: 2 });
    const project = daemon.projectSeed({ id: "project-a" });
    const agentIds = ["agent-1", "agent-2", "agent-3", "agent-4", "agent-5", "agent-6"];
    for (const id of agentIds) daemon.agentSeed(project.id, { id });
    const groups = groupsWatch(connection);
    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));

    connection.sidebarRowsUpdate({ agentIds, firstVisible: 0, lastVisible: 1 });
    await vi.waitFor(() => expect(daemon.callCount("getMessages")).toBe(2));
    // The same rows on screen again read nothing more.
    connection.sidebarRowsUpdate({ agentIds, firstVisible: 0, lastVisible: 1 });
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(daemon.callCount("getMessages")).toBe(2);

    connection.sidebarRowsUpdate({ agentIds, firstVisible: 4, lastVisible: 5 });
    await vi.waitFor(() => expect(daemon.callCount("getMessages")).toBe(4));
    expect(historyReads(daemon)).toEqual(["agent-1", "agent-2", "agent-5", "agent-6"]);
    // The rows scrolled away from were let go, so opening one reads it again.
    sessionWatch(connection, "agent-1");
    await vi.waitFor(() => expect(daemon.callCount("getMessages")).toBe(5));
});

it("starts a read-ahead pass over when the sidebar scrolls during it, after the load in flight", async () => {
    const { connection, daemon } = harnessOpen(undefined, { preloadedSessions: 3 });
    const project = daemon.projectSeed({ id: "project-a" });
    const agentIds = ["agent-1", "agent-2", "agent-3", "agent-4", "agent-5", "agent-6", "agent-7"];
    for (const id of agentIds) daemon.agentSeed(project.id, { id });
    const groups = groupsWatch(connection);
    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));

    const releaseHistory = daemon.pause("getMessages");
    connection.sidebarRowsUpdate({ agentIds, firstVisible: 0, lastVisible: 0 });
    await vi.waitFor(() => expect(daemon.callCount("getMessages")).toBe(1));
    connection.sidebarRowsUpdate({ agentIds, firstVisible: 6, lastVisible: 6 });
    releaseHistory();
    await vi.waitFor(() => expect(daemon.callCount("getMessages")).toBe(4));
    await new Promise((resolve) => setTimeout(resolve, 5));
    // The rows of the first ranking after the one in flight were never read.
    expect(historyReads(daemon)).toEqual(["agent-1", "agent-7", "agent-6", "agent-5"]);
});

it("keeps an open session's question current while another loads in the background", async () => {
    const { connection, daemon } = harnessOpen();
    const project = daemon.projectSeed({ id: "project-a" });
    const open = daemon.agentSeed(project.id, { id: "agent-open", pendingQuestionId: "q1" });
    const background = daemon.agentSeed(project.id, { id: "agent-background" });
    const question: Question = {
        id: "q1",
        agentId: open.id,
        runId: "r1",
        status: "pending",
        questions: [],
        autoResolveAt: null,
        answers: null,
        version: daemon.versionNext(),
        createdAt: 1,
        answeredAt: null,
    };
    daemon.questionSet(open.id, question);
    const groups = groupsWatch(connection);
    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));
    const watched = sessionWatch(connection, open.id);
    await vi.waitFor(() => expect(watched.session?.historyLoading).not.toBe(true));
    const questionReads = daemon.callCount("getPendingQuestion");

    const releaseHistory = daemon.pause("getMessages");
    connection.prefetchSession(background.id);
    await vi.waitFor(() => expect(daemon.callCount("getMessages")).toBe(2));
    daemon.eventEmit("question.updated", {
        questionId: "q1",
        previousVersion: daemon.versionNext(),
        version: daemon.versionNext(),
        changes: { updatedAt: 2 } as never,
    });
    // The open session reads its changed question at once, not when the other load lands.
    await vi.waitFor(() => expect(daemon.callCount("getPendingQuestion")).toBe(questionReads + 1));

    releaseHistory();
    await new Promise((resolve) => setTimeout(resolve, 5));
    // The background session's snapshot may predate that update, so opening it reads it again,
    // behind the transcript it already has.
    const reopened = sessionWatch(connection, background.id);
    expect(reopened.session?.historyLoading).not.toBe(true);
    await vi.waitFor(() => expect(daemon.callCount("getMessages")).toBe(3));
});

it("lets held question updates through once the session that held them is closed mid-load", async () => {
    const { connection, daemon } = harnessOpen();
    const project = daemon.projectSeed({ id: "project-a" });
    const open = daemon.agentSeed(project.id, { id: "agent-open", pendingQuestionId: "q1" });
    const other = daemon.agentSeed(project.id, { id: "agent-other" });
    daemon.questionSet(open.id, {
        id: "q1",
        agentId: open.id,
        runId: "r1",
        status: "pending",
        questions: [],
        autoResolveAt: null,
        answers: null,
        version: daemon.versionNext(),
        createdAt: 1,
        answeredAt: null,
    });
    const groups = groupsWatch(connection);
    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));
    const watched = sessionWatch(connection, open.id);
    await vi.waitFor(() => expect(watched.session?.historyLoading).not.toBe(true));
    const openQuestionReads = () =>
        daemon.calls.filter(
            (call) => call.method === "getPendingQuestion" && call.args[0] === open.id,
        ).length;
    const questionReads = openQuestionReads();

    const releaseHistory = daemon.pause("getMessages");
    const otherSession = connection.connectSession({
        sessionId: other.id,
        onChange: () => undefined,
    });
    await vi.waitFor(() => expect(daemon.callCount("getMessages")).toBe(2));
    daemon.eventEmit("question.updated", {
        questionId: "q1",
        previousVersion: daemon.versionNext(),
        version: daemon.versionNext(),
        changes: { updatedAt: 2 } as never,
    });
    await new Promise((resolve) => setTimeout(resolve, 5));
    // Held while someone reads the loading session.
    expect(openQuestionReads()).toBe(questionReads);

    otherSession.close();
    await vi.waitFor(() => expect(openQuestionReads()).toBe(questionReads + 1));
    releaseHistory();
});

it("keeps only the newest few prefetched sessions that were never opened", async () => {
    const { connection, daemon } = harnessOpen();
    const project = daemon.projectSeed({ id: "project-a" });
    const ids = Array.from(
        { length: 8 },
        (_, index) => daemon.agentSeed(project.id, { id: `agent-${String(index)}` }).id,
    );
    const groups = groupsWatch(connection);
    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));

    for (const [index, id] of ids.entries()) {
        connection.prefetchSession(id);
        await vi.waitFor(() => expect(daemon.callCount("getMessages")).toBe(index + 1));
        await new Promise((resolve) => setTimeout(resolve, 2));
    }
    // The oldest were dropped, so opening one reads it again; a recent one is still cached.
    sessionWatch(connection, ids[0]!);
    await vi.waitFor(() => expect(daemon.callCount("getMessages")).toBe(ids.length + 1));
    sessionWatch(connection, ids.at(-1)!);
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(daemon.callCount("getMessages")).toBe(ids.length + 1);
});

it("keeps a prefetched session whose read is still loading when older ones are loading too", async () => {
    const { connection, daemon } = harnessOpen();
    const project = daemon.projectSeed({ id: "project-a" });
    const ids = Array.from(
        { length: 7 },
        (_, index) => daemon.agentSeed(project.id, { id: `agent-${String(index)}` }).id,
    );
    const groups = groupsWatch(connection);
    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));
    const releaseHistory = daemon.pause("getMessages");

    for (const id of ids) connection.prefetchSession(id);
    await vi.waitFor(() => expect(daemon.callCount("getMessages")).toBe(ids.length));
    // Opening the newest joins its read instead of starting another.
    sessionWatch(connection, ids.at(-1)!);
    releaseHistory();
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(daemon.callCount("getMessages")).toBe(ids.length);
});

it("lets go of the prefetched sessions it kept while they loaded once their reads land", async () => {
    const { connection, daemon } = harnessOpen();
    const project = daemon.projectSeed({ id: "project-a" });
    const ids = Array.from(
        { length: 12 },
        (_, index) => daemon.agentSeed(project.id, { id: `agent-${String(index)}` }).id,
    );
    const groups = groupsWatch(connection);
    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));
    const releaseHistory = daemon.pause("getMessages");

    for (const id of ids) connection.prefetchSession(id);
    await vi.waitFor(() => expect(daemon.callCount("getMessages")).toBe(ids.length));
    releaseHistory();
    await new Promise((resolve) => setTimeout(resolve, 10));
    // Only the newest six stay; opening each of the rest reads it again.
    for (const id of ids) sessionWatch(connection, id);
    await vi.waitFor(() => expect(daemon.callCount("getMessages")).toBe(ids.length + 6));
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(daemon.callCount("getMessages")).toBe(ids.length + 6);
});

it("updates a session's sidebar row while its transcript is still being read", async () => {
    const { connection, daemon } = harnessOpen();
    const project = daemon.projectSeed({ id: "project-a" });
    const agent = daemon.agentSeed(project.id, { id: "agent-a", title: "Before" });
    const groups = groupsWatch(connection);
    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));
    const releaseHistory = daemon.pause("getMessages");
    connection.prefetchSession(agent.id);
    await vi.waitFor(() => expect(daemon.callCount("getMessages")).toBe(1));

    daemon.eventEmit("agent.updated", {
        agentId: agent.id,
        previousVersion: agent.version,
        version: daemon.versionNext(),
        changes: { title: "After", status: "working", updatedAt: 2 },
    });
    const row = () => groups.projects[0]?.sessions.find((session) => session.id === agent.id);
    await vi.waitFor(() => expect(row()?.title).toBe("After"));

    // The load landing with its older snapshot does not put the old title back.
    releaseHistory();
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(row()?.title).toBe("After");
    expect(sessionWatch(connection, agent.id).session?.title).toBe("After");
});

it("keeps only the latest page of a session that streams while nobody reads it", async () => {
    const { connection, daemon } = harnessOpen();
    const project = daemon.projectSeed({ id: "project-a" });
    const agent = daemon.agentSeed(project.id, { id: "agent-a" });
    const groups = groupsWatch(connection);
    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));
    let firstLoading: boolean | undefined = true;
    const first = connection.connectSession({
        sessionId: agent.id,
        onChange(_elements, session) {
            firstLoading = session.historyLoading;
        },
    });
    await vi.waitFor(() => expect(firstLoading).not.toBe(true));
    first.close();
    const loads = daemon.callCount("getMessages");

    const runs = [];
    for (let index = 0; index < 150; index += 1) {
        const runId = `r${String(index)}`;
        const message = fakeAgentMessage({
            id: `a${String(index)}`,
            createdAt: index + 1,
            content: [{ type: "text", text: `answer ${String(index)}` }],
        });
        daemon.eventEmit("run.started", {
            agentId: agent.id,
            run: fakeRun({ id: runId, status: "running", startedAt: index + 1 }),
            acceptedMessageIds: [],
        });
        daemon.eventEmit("message.created", { agentId: agent.id, message, runId });
        const finished = {
            id: runId,
            status: "completed",
            startedAt: index + 1,
            endedAt: index + 2,
        } as const;
        runs.push(fakeRun({ ...finished, messages: [message] }));
        daemon.eventEmit("run.finished", { agentId: agent.id, run: fakeRun(finished) });
    }
    daemon.historySet(agent.id, runs);
    await new Promise((resolve) => setTimeout(resolve, 10));

    // Reopening shows the newest hundred at once, without a read, and the rest are a scroll away.
    const reopened = sessionWatch(connection, agent.id);
    const answers = agentTexts(reopened.elements).map((element) => element.text);
    expect(answers).toHaveLength(100);
    expect(answers.at(-1)).toBe("answer 149");
    expect(answers[0]).toBe("answer 50");
    expect(reopened.session?.transcriptComplete).toBe(false);
    expect(reopened.session?.loadMoreToken).toBe("r50");
    expect(daemon.callCount("getMessages")).toBe(loads);
});

it("lets a session on screen shed its oldest page only while its reader follows the newest", async () => {
    const { connection, daemon } = harnessOpen();
    const project = daemon.projectSeed({ id: "project-a" });
    const agent = daemon.agentSeed(project.id, { id: "agent-a" });
    const groups = groupsWatch(connection);
    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));
    let elements: readonly ChatElement[] = [];
    let session: SessionState | undefined;
    const reader = connection.connectSession({
        sessionId: agent.id,
        onChange(next, state) {
            elements = next;
            session = state;
        },
    });
    await vi.waitFor(() => expect(session?.historyLoading).not.toBe(true));
    let next = 0;
    const stream = async (count: number): Promise<void> => {
        for (const end = next + count; next < end; next += 1) {
            const runId = `r${String(next)}`;
            const message = fakeAgentMessage({
                id: `a${String(next)}`,
                createdAt: next + 1,
                content: [{ type: "text", text: `answer ${String(next)}` }],
            });
            daemon.eventEmit("run.started", {
                agentId: agent.id,
                run: fakeRun({ id: runId, status: "running", startedAt: next + 1 }),
                acceptedMessageIds: [],
            });
            daemon.eventEmit("message.created", { agentId: agent.id, message, runId });
            daemon.eventEmit("run.finished", {
                agentId: agent.id,
                run: fakeRun({
                    id: runId,
                    status: "completed",
                    startedAt: next + 1,
                    endedAt: next + 2,
                }),
            });
        }
        await vi.waitFor(() =>
            expect(agentTexts(elements).at(-1)?.text).toBe(`answer ${String(next - 1)}`),
        );
    };

    // A reader who never said they follow, or who scrolled back, keeps everything.
    await stream(250);
    expect(agentTexts(elements)).toHaveLength(250);
    reader.followingSet?.(false);
    await stream(10);
    expect(agentTexts(elements)).toHaveLength(260);

    // Following again, the next finished run leaves the newest page, and the rest a scroll away.
    reader.followingSet?.(true);
    await stream(1);
    const answers = agentTexts(elements).map((element) => element.text);
    expect(answers).toHaveLength(100);
    expect(answers[0]).toBe("answer 161");
    expect(session?.transcriptComplete).toBe(false);
    expect(session?.loadMoreToken).toBe("r161");

    // It grows to two pages before it sheds again.
    await stream(99);
    expect(agentTexts(elements)).toHaveLength(199);
    reader.close();
});

it("lets a session its reader left shed every page but the newest, however far they scrolled", async () => {
    const { connection, daemon } = harnessOpen();
    const project = daemon.projectSeed({ id: "project-a" });
    const agent = daemon.agentSeed(project.id, { id: "agent-a" });
    const groups = groupsWatch(connection);
    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));
    let elements: readonly ChatElement[] = [];
    let session: SessionState | undefined;
    const reader = connection.connectSession({
        sessionId: agent.id,
        onChange(next, state) {
            elements = next;
            session = state;
        },
    });
    await vi.waitFor(() => expect(session?.historyLoading).not.toBe(true));
    // A reader scrolled back keeps everything while they read.
    reader.followingSet?.(false);
    for (let index = 0; index < 260; index += 1) {
        const runId = `r${String(index)}`;
        daemon.eventEmit("run.started", {
            agentId: agent.id,
            run: fakeRun({ id: runId, status: "running", startedAt: index + 1 }),
            acceptedMessageIds: [],
        });
        daemon.eventEmit("message.created", {
            agentId: agent.id,
            message: fakeAgentMessage({
                id: `a${String(index)}`,
                createdAt: index + 1,
                content: [{ type: "text", text: `answer ${String(index)}` }],
            }),
            runId,
        });
        daemon.eventEmit("run.finished", {
            agentId: agent.id,
            run: fakeRun({
                id: runId,
                status: "completed",
                startedAt: index + 1,
                endedAt: index + 2,
            }),
        });
    }
    await vi.waitFor(() => expect(agentTexts(elements)).toHaveLength(260));

    // Once they leave, it is cached like a session nobody opened: one page, the rest a scroll away.
    reader.close();
    const reopened = sessionWatch(connection, agent.id);
    const answers = agentTexts(reopened.elements).map((element) => element.text);
    expect(answers).toHaveLength(100);
    expect(answers[0]).toBe("answer 160");
    expect(reopened.session?.loadMoreToken).toBe("r160");
});

it("keeps only the sessions its reader left most recently cached", async () => {
    const { connection, daemon } = harnessOpen();
    const project = daemon.projectSeed({ id: "project-a" });
    const agents = Array.from({ length: 18 }, (_, index) =>
        daemon.agentSeed(project.id, { id: `agent-${String(index)}` }),
    );
    for (const agent of agents) {
        daemon.historySet(agent.id, [
            fakeRun({
                id: `run-${agent.id}`,
                status: "completed",
                endedAt: 2,
                messages: [
                    fakeUserMessage({
                        id: `m-${agent.id}`,
                        content: [{ type: "text", text: agent.id }],
                    }),
                ],
            }),
        ]);
    }
    const groups = groupsWatch(connection);
    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));
    for (const agent of agents) {
        let loaded = false;
        const reader = connection.connectSession({
            sessionId: agent.id,
            onChange(elements) {
                loaded = userMessages(elements).length === 1;
            },
        });
        await vi.waitFor(() => expect(loaded).toBe(true));
        reader.close();
    }
    const reads = daemon.callCount("getMessages");

    // The sixteen left last open at once; the two left first are read again.
    const recent = sessionWatch(connection, agents[17]!.id);
    expect(userMessages(recent.elements).map((element) => element.text)).toEqual(["agent-17"]);
    const oldest = sessionWatch(connection, agents[0]!.id);
    expect(oldest.elements).toHaveLength(0);
    await vi.waitFor(() => expect(daemon.callCount("getMessages")).toBe(reads + 1));
    await vi.waitFor(() =>
        expect(userMessages(oldest.elements).map((element) => element.text)).toEqual(["agent-0"]),
    );
});

// --- lost cursor and full resync -------------------------------------------

it("resyncs the catalog and every open chat when the hello reports a cursor gap", async () => {
    const { daemon, groups, chat, sessionId } = await liveHarness();

    // While the client is away the server moves on: a new project appears and
    // the chat gains a run the client never saw an event for.
    daemon.projectSeed({ id: "project-b" });
    daemon.historySet(sessionId, [
        fakeRun({
            id: "r1",
            status: "completed",
            endedAt: 2,
            messages: [fakeUserMessage({ id: "m1", content: [{ type: "text", text: "missed" }] })],
        }),
    ]);
    daemon.cursorNext();
    daemon.gapOnNextStream();
    daemon.streamDropAll();

    await vi.waitFor(() => {
        expect(groups.projects.map((project) => project.id)).toEqual(["project-a", "project-b"]);
        expect(userMessages(chat.elements)).toHaveLength(1);
    });
    expect(userMessages(chat.elements)[0]?.text).toBe("missed");
    expect(daemon.callCount("getDesktopBootstrap")).toBe(2);
    // The gap stream was replaced by a fresh one resumed from the new cursor.
    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));
    expect(daemon.streamOpens).toHaveLength(3);
    expect(daemon.streamOpens[2]).toBe(daemon.cursorLatest());
});

it("reopens the feed after a gap without waiting for an open chat to be read again", async () => {
    const { daemon, groups, chat, sessionId } = await liveHarness();
    daemon.historySet(sessionId, [
        fakeRun({
            id: "r1",
            status: "completed",
            endedAt: 2,
            messages: [fakeUserMessage({ id: "m1", content: [{ type: "text", text: "missed" }] })],
        }),
    ]);
    const releaseHistory = daemon.pause("getMessages");
    daemon.gapOnNextStream();
    daemon.streamDropAll();

    // The catalog is reconciled and the feed is live while the chat is still being read.
    await vi.waitFor(() => {
        expect(daemon.streamOpens).toHaveLength(3);
        expect(groups.state.connection).toBe("live");
    });
    expect(userMessages(chat.elements)).toHaveLength(0);
    releaseHistory();
    await vi.waitFor(() => expect(userMessages(chat.elements)).toHaveLength(1));
});

it("replaces chat history across a gap resync instead of appending to it", async () => {
    const { daemon, chat, sessionId } = await liveHarness();
    daemon.eventEmit("message.created", {
        agentId: sessionId,
        message: fakeUserMessage({ id: "m1", content: [{ type: "text", text: "kept" }] }),
        runId: null,
    });
    await vi.waitFor(() => expect(userMessages(chat.elements)).toHaveLength(1));

    // The server deleted the pending message while the client was away.
    daemon.historySet(sessionId, [], []);
    daemon.gapOnNextStream();
    daemon.streamDropAll();

    await vi.waitFor(() => expect(userMessages(chat.elements)).toHaveLength(0));
});

it("buffers events during a resync and drops the ones the bootstrap already covers", async () => {
    const { daemon, chat, sessionId } = await liveHarness();
    const releaseBootstrap = daemon.pause("getDesktopBootstrap");
    daemon.gapOnNextStream();
    daemon.streamDropAll();

    // The resync is stalled on bootstrap when a new message event arrives. Its
    // change is also part of the bootstrap snapshot, as it would be on a real
    // daemon whose snapshot cursor is taken after the event.
    await vi.waitFor(() => expect(daemon.callCount("getDesktopBootstrap")).toBe(2));
    const message = fakeUserMessage({ id: "m1", content: [{ type: "text", text: "covered" }] });
    daemon.historySet(sessionId, [], [message]);
    daemon.eventEmit("message.created", { agentId: sessionId, message, runId: null });
    releaseBootstrap();

    await vi.waitFor(() => expect(userMessages(chat.elements)).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(userMessages(chat.elements)).toHaveLength(1);
    expect(userMessages(chat.elements)[0]?.text).toBe("covered");
});

it("lays a whole copy that buffers during hydration over the history read before it", async () => {
    const daemon = fakeHappyAgentDaemonCreate();
    const project = daemon.projectSeed({ id: "project-a" });
    const agent = daemon.agentSeed(project.id, { id: "agent-a", status: "working" });
    daemon.historySet(agent.id, [
        fakeRun({
            id: "r1",
            status: "running",
            messages: [
                fakeAgentMessage({
                    id: "a1",
                    content: [
                        { type: "text", text: "Hello wor" },
                        {
                            type: "tool_call",
                            id: "tool-a1-1",
                            name: "Bash",
                            status: "running",
                            arguments: {},
                        },
                    ],
                }),
            ],
        }),
    ]);
    const { connection } = harnessOpen(daemon);
    const groups = groupsWatch(connection);
    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));

    // Open the chat mid-run and stall its history load; a whole copy of the same message arrives
    // meanwhile and buffers. It comes after the read's cursor, so it is laid over the history.
    const release = daemon.pause("getMessages");
    const chat = sessionWatch(connection, agent.id);
    await vi.waitFor(() => expect(daemon.callCount("getMessages")).toBe(1));
    daemon.eventEmit("message.updated", {
        agentId: agent.id,
        runId: "r1",
        message: fakeAgentMessage({
            id: "a1",
            content: [
                { type: "text", text: "Hello world" },
                {
                    type: "tool_call",
                    id: "tool-a1-1",
                    name: "Bash",
                    status: "completed",
                    arguments: {},
                },
            ],
        }),
    });
    daemon.agentReplace({ ...daemon.agentGet(agent.id), lastCursor: daemon.cursorLatest() });
    release();

    await vi.waitFor(() =>
        expect(agentTexts(chat.elements).map((element) => element.text)).toEqual(["Hello world"]),
    );
    expect(chat.elements.filter((element) => element.kind === "tool_call")).toHaveLength(1);
});

it("does not duplicate a streaming segment when a stale snapshot buffers during a gap resync", async () => {
    const { daemon, chat, sessionId } = await liveHarness();
    daemon.eventEmit("run.started", {
        agentId: sessionId,
        run: fakeRun({ id: "r1", status: "running" }),
        acceptedMessageIds: [],
    });
    daemon.eventEmit("message.created", {
        agentId: sessionId,
        message: fakeAgentMessage({
            id: "a1",
            content: [
                { type: "text", text: "Para" },
                {
                    type: "tool_call",
                    id: "tool-a1-1",
                    name: "Bash",
                    status: "running",
                    arguments: {},
                },
            ],
        }),
        runId: "r1",
    });
    await vi.waitFor(() => expect(agentTexts(chat.elements)).toHaveLength(1));

    // The connection drops with a lost cursor. While the resync waits on the
    // chat reload, one last in-flight snapshot of the streaming segment lands;
    // the history that arrives afterwards already contains its final form.
    const release = daemon.pause("getMessages");
    daemon.gapOnNextStream();
    daemon.streamDropAll();
    await vi.waitFor(() => expect(daemon.callCount("getDesktopBootstrap")).toBe(2));
    daemon.eventEmit("message.updated", {
        agentId: sessionId,
        runId: "r1",
        message: fakeAgentMessage({
            id: "a1",
            content: [
                { type: "text", text: "Para" },
                {
                    type: "tool_call",
                    id: "tool-a1-1",
                    name: "Bash",
                    status: "running",
                    arguments: {},
                },
            ],
        }),
    });
    daemon.historySet(sessionId, [
        fakeRun({
            id: "r1",
            status: "running",
            messages: [
                fakeAgentMessage({
                    id: "a1",
                    content: [
                        { type: "text", text: "Para" },
                        {
                            type: "tool_call",
                            id: "tool-a1-1",
                            name: "Bash",
                            status: "completed",
                            arguments: {},
                            result: {},
                        },
                    ],
                }),
            ],
        }),
    ]);
    daemon.agentReplace({ ...daemon.agentGet(sessionId), lastCursor: daemon.cursorLatest() });
    release();

    await vi.waitFor(() => {
        const tools = chat.elements.filter((element) => element.kind === "tool_call");
        expect(tools.length).toBeGreaterThan(0);
        expect(tools[0]?.status).toBe("succeeded");
    });
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(agentTexts(chat.elements).map((element) => element.text)).toEqual(["Para"]);
    expect(chat.elements.filter((element) => element.kind === "tool_call")).toHaveLength(1);
});

it("resumes the stream from the newest applied event cursor after events advanced it", async () => {
    const { daemon, chat, sessionId } = await liveHarness();
    daemon.eventEmit("message.created", {
        agentId: sessionId,
        message: fakeUserMessage({ id: "m1" }),
        runId: null,
    });
    const newest = daemon.eventEmit("message.created", {
        agentId: sessionId,
        message: fakeUserMessage({ id: "m2" }),
        runId: null,
    });
    await vi.waitFor(() => expect(userMessages(chat.elements)).toHaveLength(2));

    daemon.streamDropAll();
    await vi.waitFor(() => expect(daemon.streamOpens).toHaveLength(2));
    expect(daemon.streamOpens[1]).toBe(newest.cursor);
});

it("preserves unavailable Git scans and recovers from the next live snapshot", async () => {
    const { daemon, connection } = harnessOpen();
    daemon.projectSeed({ id: "project-git" });
    const groups = groupsWatch(connection);
    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));
    const git = {
        facts: {
            branch: null,
            detached: false,
            head: "abc123",
            upstream: null,
            ahead: 0,
            behind: 0,
        },
        comparison: "unavailable" as const,
        base: null,
        changedFiles: 0,
        insertions: 0,
        deletions: 0,
        countsExact: false,
        conflicted: false,
        files: [],
        filesTruncated: false,
        scannedAt: 1000,
    };
    daemon.eventEmit("git.updated", { workspaceId: "project-git", git });
    await vi.waitFor(() => expect(groups.projects[0]?.git?.comparison).toBe("unavailable"));
    daemon.eventEmit("git.updated", {
        workspaceId: "project-git",
        git: {
            ...git,
            comparison: "ready",
            base: "abc123",
            changedFiles: 1,
            insertions: 1,
            countsExact: true,
            scannedAt: 2000,
            files: [
                {
                    path: "lol.txt",
                    status: "untracked",
                    staged: false,
                    unstaged: true,
                    binary: false,
                    insertions: 1,
                    deletions: 0,
                },
            ],
        },
    });
    await vi.waitFor(() =>
        expect(groups.projects[0]?.git).toMatchObject({
            comparison: "ready",
            changedFiles: 1,
            files: [{ path: "lol.txt" }],
        }),
    );
});

it("retains the last successful Git comparison through failed scans and clears it after a real clean scan", async () => {
    const { daemon, connection } = harnessOpen();
    daemon.projectSeed({ id: "project-git-stale" });
    const groups = groupsWatch(connection);
    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));
    const git = {
        facts: {
            branch: "main",
            detached: false,
            head: "head1",
            upstream: null,
            ahead: 0,
            behind: 0,
        },
        comparison: "ready" as const,
        base: "base1",
        changedFiles: 1,
        insertions: 1,
        deletions: 0,
        countsExact: true,
        conflicted: false,
        files: [
            {
                path: "lol.txt",
                status: "untracked" as const,
                staged: false,
                unstaged: true,
                binary: false,
                insertions: 1,
                deletions: 0,
            },
        ],
        filesTruncated: false,
        scannedAt: 1000,
    };
    daemon.eventEmit("git.updated", { workspaceId: "project-git-stale", git });
    await vi.waitFor(() => expect(groups.projects[0]?.git?.comparison).toBe("ready"));
    const files = groups.projects[0]!.git!.files;
    daemon.eventEmit("git.updated", {
        workspaceId: "project-git-stale",
        git: {
            ...git,
            comparison: "unavailable",
            base: null,
            files: [],
            changedFiles: 0,
            insertions: 0,
            countsExact: false,
            scannedAt: 2000,
        },
    });
    await vi.waitFor(() => expect(groups.projects[0]?.git?.comparison).toBe("stale"));
    expect(groups.projects[0]!.git).toMatchObject({
        changedFiles: 1,
        insertions: 1,
        baseRevision: "base1",
        version: 1000,
    });
    expect(groups.projects[0]!.git!.files).toBe(files);

    // Reconnect hydration must preserve the same cache when the new scan fails.
    vi.spyOn(daemon.client, "watchGit").mockResolvedValueOnce({
        snapshots: {
            "project-git-stale": {
                ...git,
                comparison: "unavailable",
                files: [],
                changedFiles: 0,
                insertions: 0,
                scannedAt: 2500,
            },
        },
    });
    daemon.gapOnNextStream();
    daemon.streamDropAll();
    await vi.waitFor(() => {
        expect(daemon.callCount("getDesktopBootstrap")).toBe(2);
        expect(groups.state.connection).toBe("live");
    });
    expect(groups.projects[0]!.git).toMatchObject({ comparison: "stale", changedFiles: 1 });
    expect(groups.projects[0]!.git!.files).toBe(files);

    // Losing the watch response entirely must not erase the list either.
    vi.spyOn(daemon.client, "watchGit").mockRejectedValueOnce(new Error("watch unavailable"));
    daemon.gapOnNextStream();
    daemon.streamDropAll();
    await vi.waitFor(() => {
        expect(daemon.callCount("getDesktopBootstrap")).toBe(3);
        expect(groups.state.connection).toBe("live");
    });
    expect(groups.projects[0]!.git).toMatchObject({ comparison: "stale", changedFiles: 1 });
    expect(groups.projects[0]!.git!.files).toBe(files);
    daemon.eventEmit("git.updated", {
        workspaceId: "project-git-stale",
        git: { ...git, files: [], changedFiles: 0, insertions: 0, scannedAt: 3000 },
    });
    await vi.waitFor(() =>
        expect(groups.projects[0]?.git).toMatchObject({
            comparison: "ready",
            changedFiles: 0,
            files: [],
            version: 3000,
        }),
    );

    vi.spyOn(daemon.client, "watchGit").mockRejectedValueOnce(new Error("watch unavailable"));
    daemon.gapOnNextStream();
    daemon.streamDropAll();
    await vi.waitFor(() => {
        expect(daemon.callCount("getDesktopBootstrap")).toBe(4);
        expect(groups.state.connection).toBe("live");
    });
    expect(groups.projects[0]!.git).toMatchObject({ comparison: "stale", changedFiles: 0 });
    // A successful refresh of the same scan restores freshness, even at the same timestamp.
    daemon.eventEmit("git.updated", {
        workspaceId: "project-git-stale",
        git: { ...git, files: [], changedFiles: 0, insertions: 0, scannedAt: 3000 },
    });
    await vi.waitFor(() => expect(groups.projects[0]?.git?.comparison).toBe("ready"));
});

/**
 * A send reply as Happy Cloud gives it: accepted, before run.started, naming
 * the run it has yet to announce.
 */
function cloudSendReplyHold(daemon: FakeHappyAgentDaemon, runId: string) {
    let reply: (() => void) | undefined;
    let sentId: string | undefined;
    (daemon.client as unknown as { sendMessage: unknown }).sendMessage = (
        _agentId: string,
        request: { id: string; text: string; mode: unknown; delivery: unknown },
    ) =>
        new Promise((resolve) => {
            sentId = request.id;
            reply = () =>
                resolve({
                    cursor: "cursor-999999999999",
                    message: {
                        content: [{ type: "text", text: request.text }],
                        createdAt: 1,
                        delivery: request.delivery,
                        id: request.id,
                        metadata: {},
                        mode: request.mode,
                        role: "user",
                        status: "accepted",
                        runId,
                    },
                });
        });
    return {
        reply: () => reply!(),
        sentId: () => sentId,
    };
}

it("leaves a message its run already took where it is when a late reply names its run", async () => {
    const { daemon, chat, sessionId, connection } = await liveHarness();
    const send = cloudSendReplyHold(daemon, "cloud-run");
    connection.sendMessage(sessionId, "hello");
    await vi.waitFor(() => expect(send.sentId()).toBeDefined());
    const id = send.sentId()!;
    const run = fakeRun({ id: "cloud-run", status: "running" });
    daemon.eventEmit("run.started", { agentId: sessionId, run, acceptedMessageIds: [id] });
    await vi.waitFor(() =>
        expect(userMessages(chat.elements)).toMatchObject([
            { messageId: id, groupId: "cloud-run" },
        ]),
    );
    send.reply();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(userMessages(chat.elements)).toMatchObject([
        { messageId: id, groupId: "cloud-run", delivery: "sent" },
    ]);
});

it("keeps a sent message in place when Happy Cloud's answer names a run not yet announced", async () => {
    const { daemon, chat, sessionId, connection } = await liveHarness();
    const send = cloudSendReplyHold(daemon, "cloud-run");
    connection.sendMessage(sessionId, "hello");
    await vi.waitFor(() => expect(send.sentId()).toBeDefined());
    const id = send.sentId()!;
    expect(userMessages(chat.elements).map((element) => element.messageId)).toEqual([id]);

    // The reply reaches the desktop first, then the events of the same send
    // in the order Happy Cloud commits them.
    send.reply();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(userMessages(chat.elements)).toMatchObject([
        { messageId: id, groupId: `pending:${id}`, delivery: "pending_steering" },
    ]);

    daemon.eventEmit("message.created", {
        agentId: sessionId,
        runId: null,
        message: fakeUserMessage({ id, delivery: "steer" }),
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(userMessages(chat.elements)).toMatchObject([
        { messageId: id, groupId: `pending:${id}`, delivery: "pending_steering" },
    ]);

    const run = fakeRun({ id: "cloud-run", status: "running" });
    daemon.eventEmit("run.started", { agentId: sessionId, run, acceptedMessageIds: [id] });
    await vi.waitFor(() =>
        expect(userMessages(chat.elements)).toMatchObject([
            { messageId: id, groupId: "cloud-run", delivery: "sent" },
        ]),
    );
});

it("asks a drained daemon that stopped a bounded number of times, and comes back when it does", async () => {
    const daemon = fakeHappyAgentDaemonCreate();
    daemon.projectSeed({ id: "project-a" });
    // Each pause the connection takes, with how many streams had been opened when it began.
    const pauses: { readonly ms: number; readonly opens: number }[] = [];
    const connection = connectHappyAgent({
        endpoint: "http://happy-agent.test/",
        token: "token",
        client: daemon.client,
        wait: (milliseconds) => {
            pauses.push({ ms: milliseconds, opens: daemon.streamOpens.length });
            return new Promise((resolve) => setTimeout(resolve, 0));
        },
        // Inside the replacement window the whole time: the fastest the feed is ever asked.
        now: () => 1_000,
    });
    openConnections.push(connection);
    const groups = groupsWatch(connection);
    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));

    const opensBefore = daemon.streamOpens.length;
    const pausesBefore = pauses.length;
    daemon.eventEmit("daemon.draining", {
        daemonId: "daemon-1" as Parameters<
            typeof daemon.eventEmit<"daemon.draining">
        >[1]["daemonId"],
        draining: true,
    });
    daemon.streamRefuse(new HappyAgentApiError(502, "Bad gateway", "bad_gateway", null));
    daemon.streamDropAll();

    // Twenty seconds of the outage, as the connection's own pauses add up.
    const outage = () => pauses.slice(pausesBefore);
    await vi.waitFor(
        () => expect(outage().reduce((sum, pause) => sum + pause.ms, 0)).toBeGreaterThan(20_000),
        { timeout: 2_000 },
    );
    let elapsed = 0;
    const crossing = outage().find((pause) => (elapsed += pause.ms) > 20_000)!;
    const asked = crossing.opens - opensBefore;
    expect(groups.state.connection).toBe("reconnecting");
    expect(asked).toBeGreaterThan(2);
    expect(asked).toBeLessThanOrEqual(25);
    // A replacement is still found within a second of answering.
    expect(Math.max(...outage().map((pause) => pause.ms))).toBeLessThanOrEqual(1_000);

    daemon.streamRefuse(undefined);
    await vi.waitFor(() => expect(groups.state.connection).toBe("live"));
});

it("keeps a loading session's activity with its buffered turn while the task row moves at once", async () => {
    const daemon = fakeHappyAgentDaemonCreate();
    const { connection } = harnessOpen(daemon);
    let tasks: readonly TaskGroup[] = [];
    let groupsLive = false;
    connection.connectGroups({
        onChange(_projects, state, _bots, next) {
            groupsLive = state.connection === "live";
            tasks = next;
        },
        onError: () => undefined,
    });
    await vi.waitFor(() => expect(groupsLive).toBe(true));
    // The new task's history read is still in flight when its first turn starts.
    const releaseHistory = daemon.pause("getMessages");
    const creation = connection.createTask();
    const sessionId = creation.agentId;
    const chat = happyAgentChatStoreCreate(sessionId as HappyAgentSessionId, {
        catalog: happyAgentModelCatalogProject(daemon.configGet()),
        connectActions: connection,
        connectMutationSubscribe: () => () => undefined,
        transcriptConnect: ({ sessionId: id, onChange, onError }) => {
            const transcript = connection.connectSession({
                sessionId: id,
                onChange: (elements, session) => onChange(elements, session, []),
                onError,
            });
            return {
                close: () => transcript.close(),
                loadMore: (token) => transcript.loadMore(token),
            };
        },
    });
    const turnlessThinking: string[] = [];
    const unsubscribe = chat.subscribe(() => {
        const snapshot = chat.get();
        if (snapshot.workingPhase === "thinking" && snapshot.runId === undefined)
            turnlessThinking.push(snapshot.runStatus);
    });
    const session = sessionWatch(connection, sessionId);
    try {
        connection.sendMessage(sessionId, "hello");
        await creation.task;
        await vi.waitFor(() => {
            expect(daemon.callCount("getMessages")).toBe(1);
            expect(daemon.callCount("sendMessage")).toBe(1);
        });
        const sent = daemon.calls.find((call) => call.method === "sendMessage")!.args[1] as {
            id: string;
        };
        daemon.eventEmit("run.started", {
            agentId: sessionId,
            run: fakeRun({ id: "r1", status: "running" }),
            acceptedMessageIds: [sent.id],
        });
        const idle = daemon.agentGet(sessionId);
        const thinking = { ...idle, status: "thinking" as const, version: daemon.versionNext() };
        daemon.agentReplace(thinking);
        daemon.eventEmit("agent.updated", {
            agentId: sessionId,
            previousVersion: idle.version,
            version: thinking.version,
            changes: { status: "thinking" },
        });
        await vi.waitFor(() =>
            expect(tasks.find((task) => task.id === creation.taskId)?.session.status).toBe(
                "running",
            ),
        );
        // The turn that status describes is still buffered behind the history read.
        expect(chat.get().runId).toBeUndefined();
        expect(turnlessThinking).toEqual([]);
        expect(session.session?.activity.kind).toBe("idle");

        releaseHistory();
        await vi.waitFor(() => {
            expect(chat.get().runId).toBe("r1");
            expect(session.session?.activity.kind).toBe("thinking");
        });
        // The replay left the session on the newest version: the next change applies to it.
        const getAgentCalls = daemon.callCount("getAgent");
        const working = { ...thinking, status: "working" as const, version: daemon.versionNext() };
        daemon.agentReplace(working);
        daemon.eventEmit("agent.updated", {
            agentId: sessionId,
            previousVersion: thinking.version,
            version: working.version,
            changes: { status: "working" },
        });
        await vi.waitFor(() => expect(session.session?.activity.kind).toBe("generating_message"));
        expect(daemon.callCount("getAgent")).toBe(getAgentCalls);
        expect(turnlessThinking).toEqual([]);
    } finally {
        releaseHistory();
        unsubscribe();
        chat[Symbol.dispose]();
    }
});
