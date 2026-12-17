/**
 * Isolated, source-derived replay of Happy Cluster's desktop wire protocol
 * (happy-cluster 4bc02db611bfede9dcefb534f3a99d7717589014: hc-api routes/{bootstrap,tasks,
 * agents,messaging,events}.rs, hc-agent views/transition, hc-messaging and hc-events).
 * It serves real HTTP and SSE to the unmodified client. Memberships, channel history and
 * attached subtasks live only for this process; the text producers are scripted, not workers.
 * This measures the renderer under a repeatable workload, not Cluster, Redis, Postgres,
 * or model latency. There are no upstreams, disk writes, provider calls or real credentials.
 */
import { randomUUID } from "node:crypto";
import {
    Agent as HttpAgent,
    createServer,
    request,
    type IncomingMessage,
    type ServerResponse,
} from "node:http";
import type { AddressInfo } from "node:net";

export interface ClusterLeaveTrafficEvidence {
    readonly dmMessages: number;
    readonly groupMessages: number;
    /** Distinct scripted agent IDs for which this trial actually emitted a delta. */
    readonly streamingAgentCount: number;
    readonly agentDeltas: number;
    /** Deltas written to at least one reader SSE response, counted once per delta. */
    readonly readerAgentDeltas: number;
    readonly readerStreamingAgentCount: number;
    readonly eventKinds: readonly string[];
}

interface Target {
    readonly id: string;
    readonly label: string;
    readonly ownerId: string;
    readonly agentId: string;
}

interface Subtask {
    readonly id: string;
    readonly label: string;
    readonly parentTaskId: string;
}

type SeededTask = Target & {
    ownerLeftAt: number | null;
    version: string;
    updatedAt: number;
    readonly initialMemberIds: readonly string[];
};

export interface ClusterLeaveFixture {
    readonly kind: "isolated-protocol-replay";
    readonly baseUrl: string;
    readonly accessToken: string;
    readonly serverId: string;
    readonly memberId: string;
    readonly targets: readonly [Target, Target];
    readonly subtasks: readonly Subtask[];
    readonly dmChannelId: string;
    readonly groupChannelId: string;
    readonly streamingAgentIds: readonly string[];
    readonly streamTargets: readonly { readonly agentId: string; readonly label: string }[];
    /** The current run's first-delta marker; unavailable outside a mixed trial for this agent. */
    activeDeltaMarker(agentId: string): string;
    startTraffic(mode: "quiet" | "mixed"): Promise<void>;
    stopTraffic(): Promise<ClusterLeaveTrafficEvidence>;
    verifyLeft(taskId: string): Promise<void>;
    rejoin(taskId: string): Promise<void>;
    close(): Promise<void>;
}

type Agent = {
    id: string;
    title: string;
    ownerId: string;
    rootId: string;
    parentId: string | null;
    children: Agent[];
    status: "idle" | "thinking";
    version: string;
    updatedAt: number;
    runs: Run[];
};
type Run = {
    id: string;
    kind?: "standalone";
    status: "running" | "completed";
    reason: "completed" | null;
    startedAt: number;
    endedAt: number | null;
    costUsd: null;
    usage: object;
    messages: ChatMessage[];
};
type ChatMessage = {
    id: string;
    runId: string;
    role: "agent" | "service";
    createdAt: number;
    content: { type: "text"; text: string }[];
    metadata: { providerId?: string; modelId?: string; userId?: string };
    notice?: { kind: "member_left" | "member_joined"; userId: string };
    seq?: number;
};
type Membership = {
    taskId: string;
    userId: string;
    orderKey: string;
    joinedAt: number;
    unread: null;
    returnedAt: number | null;
};
type ChannelMessage = {
    id: string;
    channelId: string;
    authorUserId: string;
    seq: number;
    text: string;
    mentions: string[];
    attachments: [];
    status: "active";
    createdAt: number;
    editedAt: null;
    deletedAt: null;
    version: string;
};
type Channel = {
    id: string;
    userIds: string[];
    messages: ChannelMessage[];
    reads: Map<string, number>;
    version: string;
};
type Envelope = { cursor: string; type: string; occurredAt: number; payload: object };
type JournalEntry = { event: Envelope; audience: readonly string[] | undefined };

const HOST = "127.0.0.1";
const MODE = {
    providerId: "fixture",
    modelId: "fixture-text",
    effort: "medium",
    permissionMode: "auto",
};
const NEVER = "00000000-0000-7000-8000-000000000000";
const SANDBOX = { type: "sandbox" };
const EMPTY_ERROR = { code: "not_found", message: "No such fixture resource." };
const TRAFFIC_INTERVAL_MS = 75;
const JOURNAL_LIMIT = 8192;

function json(res: ServerResponse, body: object, status = 200): void {
    res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
    res.end(JSON.stringify(body));
}

async function bodyGet(req: IncomingMessage): Promise<Record<string, unknown>> {
    const chunks: Buffer[] = [];
    let length = 0;
    for await (const chunk of req) {
        length += (chunk as Buffer).byteLength;
        if (length > 64 * 1024) throw new Error("Fixture request body exceeds 64 KiB.");
        chunks.push(chunk as Buffer);
    }
    if (length === 0) return {};
    const body: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!body || typeof body !== "object" || Array.isArray(body))
        throw new Error("Expected a JSON object.");
    return body as Record<string, unknown>;
}

function sse(res: ServerResponse, type: string, payload: object, cursor?: string): void {
    res.write(
        `${cursor === undefined ? "" : `id: ${cursor}\n`}event: ${type}\ndata: ${JSON.stringify(payload)}\n\n`,
    );
}

/** Only supports the loopback server this function started; never reads a URL or credentials from the environment. */
export async function createClusterLeaveFixture(options: {
    readonly taskCount: number;
    readonly runningAgents: 0 | 1 | 2;
}): Promise<ClusterLeaveFixture> {
    const { taskCount, runningAgents } = options;
    if (!Number.isSafeInteger(taskCount) || taskCount < 2 || ![0, 1, 2].includes(runningAgents)) {
        throw new Error(
            "Cluster leave fixture needs at least two tasks and 0, 1 or 2 scripted agents.",
        );
    }

    const startedAt = Date.now();
    const serverId = randomUUID();
    const people = [
        { id: "fixturereader", name: "Casey Reader", role: "member" },
        { id: "fixturealex", name: "Alex Rivera", role: "owner" },
        { id: "fixturemia", name: "Mia Chen", role: "owner" },
        { id: "fixturesam", name: "Sam Patel", role: "member" },
        { id: "fixturelee", name: "Lee Brooks", role: "member" },
    ].map((person) => ({
        ...person,
        kind: "member",
        canLogIn: true,
        photo: null,
        follows: null,
        version: NEVER,
        updatedAt: startedAt,
    }));
    const [reader, alex, mia, sam, outsider] = people as [
        (typeof people)[number],
        (typeof people)[number],
        (typeof people)[number],
        (typeof people)[number],
        (typeof people)[number],
    ];
    const tokens = new Map(people.map(({ id }) => [id, randomUUID()]));
    const tokenFor = (id: string) => tokens.get(id)!;
    const agents = new Map<string, Agent>();
    const tasks = new Map<string, SeededTask>();
    const memberships = new Map(people.map(({ id }) => [id, new Map<string, Membership>()]));
    const channels = new Map<string, Channel>();
    const presence = new Map<string, { res: ServerResponse; userId: string }>();
    const journal: JournalEntry[] = [];
    let lowWater = "";
    let cursorSeq = 0;
    let versionSeq = 0;
    let identitySeq = 0;
    const cursor = () =>
        `${String(startedAt).padStart(13, "0")}-${String(cursorSeq).padStart(10, "0")}`;
    const version = () =>
        `00000000-0000-7000-8000-${(++versionSeq).toString(16).padStart(12, "0")}`;
    const id = (prefix: string) => `${prefix}${++identitySeq}`;

    const profileView = (userId: string) => {
        const person = people.find((each) => each.id === userId)!;
        return {
            userId,
            name: person.name,
            email: null,
            photo: null,
            version: person.version,
            updatedAt: person.updatedAt,
            role: person.role,
            follows: null,
            saved: true,
        };
    };
    const agentView = (agent: Agent): object => ({
        id: agent.id,
        title: agent.title,
        titleStatus: "ready",
        creatorUserId: agent.ownerId,
        rootAgentId: agent.rootId,
        parentAgentId: agent.parentId,
        subtask: agent.parentId !== null,
        subtasks: agent.children.map(agentView),
        subtaskOrderKey: agent.parentId === null ? null : "0",
        userVisible: true,
        managedByAnotherAgent: agent.parentId !== null,
        canSendMessages: true,
        status: agent.status,
        wait: null,
        retrying: null,
        subagents: {
            total: agent.children.length,
            running: agent.children.filter((child) => child.status === "thinking").length,
        },
        processes: { running: 0 },
        pendingQuestionId: null,
        unread: null,
        lastActivityAt: agent.updatedAt,
        statusLine: null,
        orderKey: null,
        lastCursor: cursor(),
        version: agent.version,
        createdAt: startedAt,
        updatedAt: agent.updatedAt,
        archivedAt: null,
        archivingAt: null,
        compute: SANDBOX,
        enforcedCompute: null,
        repository: null,
        scope: null,
    });
    const taskView = (task: SeededTask, userId: string) => ({
        id: task.id,
        name: task.label,
        visibility: "server",
        folderName: task.id,
        ownerUserId: task.ownerId,
        creatorAgentId: null,
        compute: SANDBOX,
        status: "active",
        agent: agentView(agents.get(task.agentId)!),
        version: task.version,
        createdAt: startedAt,
        updatedAt: task.updatedAt,
        archivedAt: null,
        archivingAt: null,
        ownerLeftAt: task.ownerLeftAt,
        draft: false,
        canArchive: userId === task.ownerId || userId === alex.id || userId === mia.id,
    });
    const taskRead = (task: SeededTask, userId: string) => ({
        task: taskView(task, userId),
        membership: memberships.get(userId)!.get(task.id) ?? null,
    });
    const joined = (userId: string) =>
        [...memberships.get(userId)!.values()].sort(
            (a, b) => Number(a.orderKey) - Number(b.orderKey),
        );
    const health = {
        healthy: true,
        ready: true,
        status: "ready",
        instanceId: serverId,
        version: { protocol: 35, daemon: "0.4.87" },
        capabilities: {
            taskDrafts: true,
            viewers: true,
            viewersPresence: true,
            messagePartials: true,
        },
    };
    const config = {
        defaults: MODE,
        providers: {},
        models: {},
        features: {},
        settings: {},
        network: {},
        presence: { states: {} },
    };
    const chiefStep = {
        done: true,
        name: "Chief of Staff",
        botId: "fixturechief",
        agentId: "fixturechiefagent",
        canTalk: true,
    };
    const providersStep = { done: true, signedIn: [], readyNow: [] };
    const onboarding = {
        completed: true,
        finished: true,
        blocking: [],
        gates: [],
        person: { finished: true, gates: [] },
        organization: { finished: true, gates: [] },
        steps: {
            profile: { done: true },
            project: { done: false },
            providers: providersStep,
            chiefOfStaff: chiefStep,
        },
        member: { completed: true, steps: { profile: { done: true }, providers: providersStep } },
        server: { completed: true, steps: { providers: providersStep, chiefOfStaff: chiefStep } },
    };
    const cloud = {
        status: "disconnected",
        environment: null,
        user: null,
        authorization: null,
        error: null,
        version: NEVER,
        updatedAt: 0,
    };
    const happyIntegration = {
        status: "disabled",
        configured: false,
        authorization: null,
        error: null,
        version: NEVER,
        updatedAt: 0,
    };
    const taskPins = { revision: 0, groups: [] };
    const feedCounts = { unread: 0, highlightsUnread: 0, unreadByView: { main: 0, team: 0 } };

    const runCreate = (agent: Agent, kind?: "standalone"): Run => {
        const run: Run = {
            id: id("run"),
            ...(kind === undefined ? {} : { kind }),
            status: "running",
            reason: null,
            startedAt: Date.now(),
            endedAt: null,
            costUsd: null,
            usage: {},
            messages: [],
        };
        agent.runs.push(run);
        return run;
    };
    const runComplete = (run: Run) => {
        run.status = "completed";
        run.reason = "completed";
        run.endedAt = Date.now();
    };
    const runHeader = ({ messages: _messages, ...run }: Run) => run;
    const agentMessage = (run: Run, text: string): ChatMessage => {
        const message: ChatMessage = {
            id: id("msg"),
            runId: run.id,
            role: "agent",
            createdAt: Date.now(),
            content: [{ type: "text", text }],
            metadata: { providerId: MODE.providerId, modelId: MODE.modelId },
        };
        run.messages.push(message);
        return message;
    };
    const agentCreate = (
        agentId: string,
        title: string,
        ownerId: string,
        parent?: Agent,
    ): Agent => {
        const agent: Agent = {
            id: agentId,
            title,
            ownerId,
            rootId: parent?.rootId ?? agentId,
            parentId: parent?.id ?? null,
            children: [],
            status: "idle",
            version: version(),
            updatedAt: startedAt,
            runs: [],
        };
        agents.set(agent.id, agent);
        parent?.children.push(agent);
        const run = runCreate(agent);
        agentMessage(
            run,
            `## ${title}\n\nI’ve checked the latest handoff and recorded the next steps for the team.`,
        );
        runComplete(run);
        return agent;
    };

    const chief = agentCreate(chiefStep.agentId, chiefStep.name, reader.id);
    const chiefBot = () => ({
        id: chiefStep.botId,
        name: chief.title,
        username: "chief",
        isAdmin: true,
        kind: "personal",
        revision: 1,
        systemKey: "chief_of_staff",
        stories: false,
        compute: SANDBOX,
        status: "active",
        avatar: null,
        agent: agentView(chief),
        orderKey: "0",
        version: NEVER,
        createdAt: startedAt,
        updatedAt: startedAt,
        archivedAt: null,
    });

    for (let index = 0; index < taskCount; index++) {
        const owner = index === 0 ? reader : index % 2 === 0 ? alex : mia;
        const initialMemberIds = [reader.id, owner.id === reader.id ? alex.id : owner.id, sam.id];
        const task: SeededTask = {
            id: `task${index + 1}`,
            agentId: `agent${index + 1}`,
            ownerId: owner.id,
            ownerLeftAt: null,
            version: version(),
            updatedAt: startedAt,
            initialMemberIds,
            label:
                index === 0
                    ? "Release handoff"
                    : index === 1
                      ? "Team planning"
                      : `Team work ${String(index + 1).padStart(4, "0")}`,
        };
        tasks.set(task.id, task);
        agentCreate(task.agentId, task.label, task.ownerId);
        for (const personId of initialMemberIds) {
            memberships.get(personId)!.set(task.id, {
                taskId: task.id,
                userId: personId,
                orderKey: String(index),
                joinedAt: startedAt,
                unread: null,
                returnedAt: null,
            });
        }
    }
    const targetTasks = [tasks.get("task1")!, tasks.get("task2")!] as const;
    const targetView = ({ id, label, ownerId, agentId }: SeededTask): Target => ({
        id,
        label,
        ownerId,
        agentId,
    });
    const targets: [Target, Target] = [targetView(targetTasks[0]), targetView(targetTasks[1])];
    const subtasks: Subtask[] = [];
    const nestedAgents = targets.map((target, index) => {
        const parent = agents.get(target.agentId)!;
        const child = agentCreate(
            `child${index + 1}`,
            index === 0 ? "Verify release notes" : "Review sprint scope",
            target.ownerId,
            parent,
        );
        const grandchild = agentCreate(
            `nested${index + 1}`,
            index === 0 ? "Check changelog links" : "Collect open questions",
            target.ownerId,
            child,
        );
        for (const agent of [child, grandchild])
            subtasks.push({ id: agent.id, label: agent.title, parentTaskId: target.id });
        return child;
    });
    // Prefer unrelated joined tasks so leaving either target does not remove the active streams.
    const streamAgents = [...tasks.values()]
        .slice(2, 4)
        .map(({ agentId }) => agents.get(agentId)!)
        .concat(nestedAgents)
        .slice(0, runningAgents);

    const channelCreate = (userIds: string[]) => {
        const channel: Channel = {
            id: id("channel"),
            userIds: userIds.toSorted(),
            messages: [],
            reads: new Map(),
            version: version(),
        };
        channels.set(channel.id, channel);
        return channel;
    };
    const dm = channelCreate([reader.id, alex.id]);
    const group = channelCreate([reader.id, alex.id, mia.id, sam.id]);
    const channelView = (channel: Channel) => ({
        id: channel.id,
        kind: "dm",
        name: null,
        topic: null,
        visibility: "private",
        dmUserIds: channel.userIds,
        createdBy: reader.id,
        createdAt: startedAt,
        updatedAt: channel.messages.at(-1)?.createdAt ?? startedAt,
        archivedAt: null,
        lastSeq: channel.messages.length,
        lastMessageAt: channel.messages.at(-1)?.createdAt ?? null,
        memberCount: channel.userIds.length,
        version: channel.version,
        isDefault: false,
    });
    const channelRead = (channel: Channel, userId: string) => ({
        readSeq: channel.reads.get(userId) ?? 0,
        lastSeq: channel.messages.length,
        unread: channel.messages
            .slice(channel.reads.get(userId) ?? 0)
            .filter((message) => message.authorUserId !== userId).length,
        mentions: 0,
        markedUnread: false,
        updatedAt: channel.messages.at(-1)?.createdAt ?? startedAt,
    });
    const channelMembership = { role: "member", joinedAt: startedAt, notify: "all" };
    const channelEntry = (channel: Channel, userId: string) => ({
        channel: channelView(channel),
        membership: channelMembership,
        read: channelRead(channel, userId),
    });

    type Traffic = {
        messages: Map<string, string[]>;
        deltaAgents: Set<string>;
        agentDeltas: number;
        readerDeltaAgents: Set<string>;
        readerAgentDeltas: number;
        eventKinds: Set<string>;
        active: {
            agent: Agent;
            run: Run;
            message: ChatMessage;
            marker: string;
            text: string;
            seq: number;
        }[];
        running: boolean;
        timer?: ReturnType<typeof setTimeout>;
        pending?: Promise<void>;
        failure?: unknown;
    };
    let trial: Traffic | undefined;

    function publish(type: string, payload: object, audience?: readonly string[]): boolean {
        cursorSeq++;
        const event: Envelope = { cursor: cursor(), type, payload, occurredAt: Date.now() };
        if (type !== "message.delta" && type !== "message.partial") {
            journal.push({ event, audience });
            if (journal.length > JOURNAL_LIMIT) lowWater = journal.shift()!.event.cursor;
        }
        if (audience === undefined || audience.includes(reader.id)) trial?.eventKinds.add(type);
        let deliveredToReader = false;
        for (const { res, userId } of presence.values()) {
            if (!res.destroyed && (audience === undefined || audience.includes(userId))) {
                sse(res, type, event, event.cursor);
                deliveredToReader ||= userId === reader.id;
            }
        }
        return deliveredToReader;
    }

    function journalSince(userId: string, after: string, until = cursor()): Envelope[] {
        return journal
            .filter(({ event }) => event.cursor > after && event.cursor <= until)
            .filter(({ audience }) => audience === undefined || audience.includes(userId))
            .map(({ event }) => event);
    }

    function channelPost(
        channel: Channel,
        authorUserId: string,
        text: string,
        messageId = id("note"),
        mutationId?: string,
    ): ChannelMessage {
        const existing = channel.messages.find((message) => message.id === messageId);
        if (existing) return existing;
        const message: ChannelMessage = {
            id: messageId,
            channelId: channel.id,
            authorUserId,
            seq: channel.messages.length + 1,
            text,
            mentions: [],
            attachments: [],
            status: "active",
            createdAt: Date.now(),
            editedAt: null,
            deletedAt: null,
            version: version(),
        };
        channel.messages.push(message);
        channel.version = version();
        channel.reads.set(authorUserId, message.seq);
        publish("messaging.message.created", { message, mutationId }, channel.userIds);
        publish(
            "messaging.read.updated",
            { channelId: channel.id, read: channelRead(channel, authorUserId), mutationId },
            [authorUserId],
        );
        return message;
    }

    for (const [index, person] of [alex, reader, mia, sam].entries()) {
        channelPost(group, person.id, `Team handoff ${index + 1}: the review checklist is ready.`);
    }
    channelPost(dm, reader.id, "Can you check the handoff before standup?");
    channelPost(dm, alex.id, "Yes, I’ll follow up here with any gaps.");

    function taskChange(
        task: SeededTask,
        userId: string,
        action: "join" | "leave",
        mutationId?: string,
    ): void {
        const own = memberships.get(userId)!;
        const existing = own.get(task.id);
        if (action === "leave" ? !existing : existing) return;
        const at = Date.now();
        const membership = existing ?? {
            taskId: task.id,
            userId,
            orderKey: String(Number(joined(userId)[0]?.orderKey ?? 0) - 1),
            joinedAt: at,
            unread: null,
            returnedAt: at,
        };
        if (action === "join") own.set(task.id, membership);
        else own.delete(task.id);
        publish(action === "join" ? "task.joined" : "task.left", { membership, mutationId }, [
            userId,
        ]);
        const agent = agents.get(task.agentId)!;
        const run = runCreate(agent, "standalone");
        const noticeKind = action === "join" ? "member_joined" : "member_left";
        const text = `${profileView(userId).name} ${action === "join" ? "rejoined" : "left"} the task.`;
        const message: ChatMessage = {
            id: id("notice"),
            runId: run.id,
            role: "service",
            createdAt: at,
            content: [{ type: "text", text }],
            metadata: { userId },
            notice: { kind: noticeKind, userId },
        };
        run.messages.push(message);
        runComplete(run);
        if (userId === task.ownerId && (action === "leave" || task.ownerLeftAt !== null)) {
            const previousVersion = task.version;
            task.ownerLeftAt = action === "leave" ? at : null;
            task.updatedAt = at;
            task.version = version();
            publish("task.updated", {
                taskId: task.id,
                previousVersion,
                version: task.version,
                changes: { ownerLeftAt: task.ownerLeftAt, updatedAt: task.updatedAt },
                mutationId,
            });
        }
        publish("run.finished", { agentId: agent.id, run: runHeader(run) });
        publish("message.created", { agentId: agent.id, runId: run.id, message });
    }

    async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
        const url = new URL(req.url ?? "/", `http://${HOST}`);
        const path = url.pathname;
        const method = req.method;
        const userId = people.find(
            ({ id: personId }) => req.headers.authorization === `Bearer ${tokenFor(personId)}`,
        )?.id;
        if (userId === undefined)
            return json(
                res,
                { code: "unauthorized", message: "Fixture authorization required." },
                401,
            );
        if (method === "GET") {
            switch (path) {
                case "/v0/health":
                    return json(res, health);
                case "/v0/config":
                    return json(res, { config });
                case "/v0/cloud":
                    return json(res, { cloud });
                case "/v0/integrations/happy":
                    return json(res, { integration: happyIntegration });
                case "/v0/provider-clis":
                    return json(res, { providerClis: [] });
                case "/v0/artifacts":
                    return json(res, { artifacts: [], nextPageCursor: null, cursor: cursor() });
                case "/v0/automata":
                    return json(res, { automata: [] });
                case "/v0/cloud/providers":
                    return json(res, {
                        providers: [],
                        capabilities: {
                            apiKeys: false,
                            claudeSetupToken: false,
                            codexSignIn: false,
                            claudeSignIn: false,
                            credentialEndpoints: false,
                        },
                    });
                case "/v0/permissions": {
                    const role = profileView(userId).role;
                    return json(res, {
                        owner: role === "owner",
                        teams: [],
                        granted: [],
                        role,
                        permissions: [],
                    });
                }
                case "/v0/usage":
                    return json(res, { providers: [], hour: {}, day: {}, week: {}, month: {} });
                case "/v0/profile":
                    return json(res, { profile: profileView(userId) });
                case "/v0/onboarding":
                    return json(res, onboarding);
                case "/v0/users": {
                    const ids = url.searchParams.get("ids")?.split(",");
                    return json(res, {
                        users: ids ? people.filter((person) => ids.includes(person.id)) : people,
                    });
                }
                case "/v0/bots":
                    return json(res, { bots: [chiefBot()] });
                case `/v0/bots/${chiefStep.botId}`:
                    return json(res, { bot: chiefBot() });
                case "/v0/surfaces":
                    return json(res, { surfaces: [] });
                case "/v0/connections":
                    return json(res, { version: NEVER, connections: [] });
                case "/v0/user-settings":
                    return json(res, { settings: [] });
                case "/v0/feed":
                    return json(res, { items: [], nextCursor: null, ...feedCounts });
                case "/v0/tasks/pins":
                    return json(res, taskPins);
                case "/v0/tasks":
                    return json(res, {
                        tasks: (url.searchParams.get("scope") === "joined"
                            ? joined(userId).map((m) => tasks.get(m.taskId)!)
                            : [...tasks.values()]
                        ).map((task) => taskView(task, userId)),
                        memberships: joined(userId),
                    });
                case "/v0/bootstrap/desktop":
                    return json(res, {
                        health,
                        config,
                        teammates: people,
                        profile: profileView(userId),
                        onboarding,
                        cloud,
                        happyIntegration,
                        userSettings: [],
                        projects: [],
                        bots: [chiefBot()],
                        surfaces: [],
                        archivedAgents: [],
                        tasks: [...tasks.values()].map((task) => taskView(task, userId)),
                        taskMemberships: joined(userId),
                        taskPins,
                        feedUnread: feedCounts,
                        cursor: cursor(),
                    });
                case "/v0/events": {
                    const after = url.searchParams.get("after") ?? "";
                    if (after && after < lowWater)
                        return json(
                            res,
                            {
                                code: "event_cursor_unavailable",
                                message: "Fixture event cursor unavailable.",
                                cursor: cursor(),
                            },
                            409,
                        );
                    const until = url.searchParams.get("until") ?? cursor();
                    const page = journalSince(userId, after, until);
                    const limit = Math.min(1000, Number(url.searchParams.get("limit") ?? 100));
                    const events = page.slice(0, limit);
                    return json(res, {
                        events,
                        cursor: events.length < page.length ? events.at(-1)!.cursor : until,
                        latestCursor: cursor(),
                    });
                }
                case "/v0/events/stream": {
                    const lastEventId = req.headers["last-event-id"];
                    const after =
                        typeof lastEventId === "string"
                            ? lastEventId
                            : (url.searchParams.get("after") ?? "");
                    const gap = Boolean(after && (after < lowWater || after > cursor()));
                    const resumed = Boolean(after && !gap);
                    const streamId = id("stream");
                    res.writeHead(200, {
                        "content-type": "text/event-stream",
                        "cache-control": "no-cache",
                    });
                    sse(res, "hello", {
                        cursor: resumed ? after : cursor(),
                        gap,
                        resumed,
                        connectedAt: Date.now(),
                        draining: false,
                        drain: null,
                        streamId,
                    });
                    if (resumed)
                        for (const event of journalSince(userId, after))
                            sse(res, event.type, event, event.cursor);
                    presence.set(streamId, { res, userId });
                    res.once("close", () => presence.delete(streamId));
                    return;
                }
                case "/v0/messaging/channels":
                    return json(res, {
                        channels: [...channels.values()]
                            .filter((channel) => channel.userIds.includes(userId))
                            .map((channel) => channelEntry(channel, userId)),
                        cursor: cursor(),
                    });
                case "/v0/messaging/channels/browse":
                    return json(res, { channels: [] });
            }
        }

        if (method === "POST" && path === "/v0/onboarding/complete") {
            req.resume();
            return json(res, {
                completed: true,
                firstCompletion: false,
                landOn: "chief",
                landingAgentId: chief.id,
            });
        }
        const [, , entity, entityId, action, key] = path.split("/");
        if (
            entity === "viewers" &&
            entityId === "streams" &&
            action &&
            presence.get(action)?.userId === userId &&
            method === "PUT"
        ) {
            const { targets } = await bodyGet(req);
            return json(res, {
                targets: Array.isArray(targets)
                    ? targets.map((target) => ({ target, viewers: [] }))
                    : [],
            });
        }
        if (entity === "tasks" && entityId) {
            const task = tasks.get(entityId);
            if (!task) return json(res, EMPTY_ERROR, 404);
            if (method === "GET" && !action) return json(res, taskRead(task, userId));
            if (
                method === "POST" &&
                (action === "read" || action === "leave" || action === "join")
            ) {
                const body = await bodyGet(req);
                if (action === "join" || action === "leave") {
                    taskChange(
                        task,
                        userId,
                        action,
                        typeof body.mutationId === "string" ? body.mutationId : undefined,
                    );
                }
                return json(res, taskRead(task, userId));
            }
        }
        if (entity === "agents" && entityId) {
            const agent = agents.get(entityId);
            if (!agent) return json(res, EMPTY_ERROR, 404);
            const commands = { slashCommands: [], profiles: [] };
            const activity = { processes: [], subagents: agent.children.map(agentView) };
            const draft = { value: null, updatedAt: null };
            if (method === "POST" && action === "read") {
                req.resume();
                return json(res, { agent: agentView(agent), ...commands });
            }
            if (method === "GET") {
                if (!action) return json(res, { agent: agentView(agent), ...commands });
                if (action === "bootstrap")
                    return json(res, {
                        agent: agentView(agent),
                        draft,
                        mode: null,
                        context: null,
                        usage: {},
                        pending: [],
                        ...activity,
                        ...commands,
                        cursor: cursor(),
                    });
                if (action === "activity") return json(res, activity);
                if (action === "account")
                    return json(res, {
                        agentId: agent.id,
                        current: {
                            connectionId: MODE.providerId,
                            modelId: MODE.modelId,
                            account: null,
                        },
                        requested: null,
                    });
                if (action === "mode") return json(res, { mode: null });
                if (action === "draft") return json(res, { draft });
                if (action === "usage") return json(res, { context: null, usage: {} });
                if (action === "question") return json(res, { question: null });
                if (action === "checkouts") return json(res, { checkouts: [] });
                if (action === "repositories") return json(res, { repositories: [] });
                if (action === "messages") {
                    const limit = Math.min(100, Number(url.searchParams.get("limit") ?? 100));
                    const before = url.searchParams.get("before");
                    const after = url.searchParams.get("after");
                    const indexOf = (key: string) =>
                        agent.runs.findIndex(
                            (run) =>
                                run.id === key ||
                                run.messages.some((message) => message.id === key),
                        );
                    const end = before ? indexOf(before) : agent.runs.length;
                    const start = after ? indexOf(after) + 1 : Math.max(0, end - limit);
                    return json(res, {
                        runs: agent.runs.slice(start, Math.min(start + limit, end)),
                        hasMore: start > 0 && !after,
                        cursor: cursor(),
                    });
                }
            }
        }
        if (path === "/v0/messaging/dms" && method === "POST") {
            const { userIds } = await bodyGet(req);
            if (
                !Array.isArray(userIds) ||
                !userIds.every((id) => people.some((person) => person.id === id))
            ) {
                return json(res, { code: "invalid", message: "Expected fixture user IDs." }, 400);
            }
            const ids = [...new Set<string>([userId, ...userIds])].sort();
            if (ids.length < 2)
                return json(
                    res,
                    { code: "invalid", message: "Expected at least two distinct people." },
                    400,
                );
            const channel =
                [...channels.values()].find((each) => each.userIds.join(",") === ids.join(",")) ??
                channelCreate(ids);
            return json(res, channelEntry(channel, userId));
        }
        if (entity === "messaging" && entityId === "channels" && action) {
            const channel = channels.get(action);
            if (!channel || !channel.userIds.includes(userId)) return json(res, EMPTY_ERROR, 404);
            if (method === "GET" && !key) return json(res, channelEntry(channel, userId));
            if (method === "GET" && key === "members")
                return json(res, {
                    members: channel.userIds.map((id) => ({
                        userId: id,
                        role: "member",
                        joinedAt: startedAt,
                    })),
                });
            if (method === "GET" && key === "messages") {
                const before = Number(
                    url.searchParams.get("beforeSeq") ?? channel.messages.length + 1,
                );
                const after = Number(url.searchParams.get("afterSeq") ?? 0);
                const limit = Math.min(100, Number(url.searchParams.get("limit") ?? 50));
                const range = channel.messages.filter(({ seq }) => seq > after && seq < before);
                const messages = after ? range.slice(0, limit) : range.slice(-limit);
                const first = messages[0]?.seq ?? before;
                const last = messages.at(-1)?.seq ?? after;
                return json(res, {
                    messages,
                    nextBeforeSeq: first > 1 ? first : null,
                    nextAfterSeq: last < channel.messages.length ? last : null,
                    cursor: cursor(),
                });
            }
            if (method === "POST" && key === "messages") {
                const body = await bodyGet(req);
                if (typeof body.text !== "string" || !body.text.trim())
                    return json(res, { code: "invalid", message: "Expected message text." }, 400);
                const message = channelPost(
                    channel,
                    userId,
                    body.text,
                    typeof body.id === "string" ? body.id : undefined,
                    typeof body.mutationId === "string" ? body.mutationId : undefined,
                );
                return json(res, { message }, 201);
            }
            if (method === "POST" && key === "read") {
                const { seq } = await bodyGet(req);
                const previous = channel.reads.get(userId) ?? 0;
                const through =
                    typeof seq === "number"
                        ? Math.max(previous, Math.min(channel.messages.length, seq))
                        : channel.messages.length;
                channel.reads.set(userId, through);
                const read = channelRead(channel, userId);
                if (through !== previous)
                    publish("messaging.read.updated", { channelId: channel.id, read }, [userId]);
                return json(res, { read });
            }
        }
        return json(res, EMPTY_ERROR, 404);
    }

    const server = createServer((req, res) => {
        void handle(req, res).catch(() => {
            if (res.headersSent) res.destroy();
            else json(res, { code: "invalid", message: "Invalid fixture request." }, 400);
        });
    });
    await new Promise<void>((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, HOST, () => {
            server.off("error", reject);
            resolve();
        });
    });
    const { port } = server.address() as AddressInfo;
    // Use a dedicated direct agent even if the invoking Node process enables env proxies.
    const httpAgent = new HttpAgent({ keepAlive: true });
    const call = <T>(
        userId: string,
        method: string,
        path: string,
        body?: object,
        expect = 200,
    ): Promise<T> =>
        new Promise((resolve, reject) => {
            const req = request(
                {
                    hostname: HOST,
                    port,
                    path,
                    method,
                    agent: httpAgent,
                    headers: {
                        authorization: `Bearer ${tokenFor(userId)}`,
                        ...(body === undefined ? {} : { "content-type": "application/json" }),
                    },
                },
                (res) => {
                    const chunks: Buffer[] = [];
                    res.on("data", (chunk: Buffer) => chunks.push(chunk));
                    res.once("error", reject);
                    res.once("end", () => {
                        if (res.statusCode !== expect)
                            return reject(
                                new Error(
                                    `Fixture ${method} ${path}: expected ${expect}, got ${res.statusCode}.`,
                                ),
                            );
                        try {
                            resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")) as T);
                        } catch (error) {
                            reject(error);
                        }
                    });
                },
            );
            req.once("error", reject);
            req.setTimeout(5_000, () =>
                req.destroy(new Error("Loopback fixture request timed out.")),
            );
            req.end(body === undefined ? undefined : JSON.stringify(body));
        });
    const heartbeat = setInterval(() => {
        for (const { res } of presence.values()) res.write(": heartbeat\n\n");
    }, 15_000);
    heartbeat.unref();

    function statusSet(agent: Agent, status: Agent["status"]): void {
        const previousVersion = agent.version;
        agent.status = status;
        agent.version = version();
        agent.updatedAt = Date.now();
        publish("agent.updated", {
            agentId: agent.id,
            previousVersion,
            version: agent.version,
            changes: { status, updatedAt: agent.updatedAt },
        });
    }

    async function tick(traffic: Traffic, index: number): Promise<void> {
        for (const active of traffic.active) {
            const { agent, run, message } = active;
            // JS string length counts UTF-16 code units, as Cluster's delta offset does.
            const offset = active.text.length;
            const seq = ++active.seq;
            const append =
                seq === 1
                    ? ` ${active.marker}.`
                    : ` ${["Checking the release checklist.", "Reviewing the handoff notes.", "Validating the next step."][index % 3]}`;
            active.text += append;
            const deliveredToReader = publish("message.delta", {
                agentId: agent.id,
                runId: run.id,
                messageId: message.id,
                blockIndex: 0,
                offset,
                append,
                firstSeq: seq,
                seq,
            });
            traffic.deltaAgents.add(agent.id);
            traffic.agentDeltas++;
            if (deliveredToReader) {
                traffic.readerDeltaAgents.add(agent.id);
                traffic.readerAgentDeltas++;
            }
            if (seq % 64 === 0)
                publish("message.partial", {
                    agentId: agent.id,
                    runId: run.id,
                    message: { ...message, content: [{ type: "text", text: active.text }] },
                    seq,
                });
        }
        // A deliberate and lower cadence than model text, with different authors on the group.
        if (index % 3 !== 0) return;
        const pairs = [
            [dm, alex.id],
            [group, [alex.id, mia.id, sam.id][Math.floor(index / 3) % 3]!],
        ] as const;
        await Promise.all(
            pairs.map(async ([channel, authorId]) => {
                const { message } = await call<{ message: ChannelMessage }>(
                    authorId,
                    "POST",
                    `/v0/messaging/channels/${channel.id}/messages`,
                    {
                        text: `${channel === dm ? "Handoff DM" : "Team group update"}: ${["review is ready", "notes are up to date", "one follow-up for standup"][Math.floor(index / 3) % 3]}.`,
                    },
                    201,
                );
                traffic.messages.get(channel.id)!.push(message.id);
            }),
        );
    }

    async function trafficVerify(traffic: Traffic): Promise<void> {
        for (const channel of [dm, group]) {
            const ids = traffic.messages.get(channel.id)!;
            if (ids.length === 0) continue;
            const path = `/v0/messaging/channels/${channel.id}/messages`;
            const limit = Math.min(ids.length, 100);
            const { messages } = await call<{ messages: ChannelMessage[] }>(
                reader.id,
                "GET",
                `${path}?limit=${limit}`,
            );
            if (
                !ids
                    .slice(-limit)
                    .every((each) => messages.some(({ id: messageId }) => messageId === each))
            )
                throw new Error("Fixture chatter missing on HTTP readback.");
            await call(outsider.id, "GET", path, undefined, 404);
        }
    }

    async function stopTraffic(): Promise<ClusterLeaveTrafficEvidence> {
        const traffic = trial;
        if (!traffic || !traffic.running)
            throw new Error("No Cluster fixture traffic trial is running.");
        traffic.running = false;
        clearTimeout(traffic.timer);
        await traffic.pending;
        for (const { agent, run, message, seq, text } of traffic.active) {
            // The running history stores only the structural message until completion.
            // A live text marker must not be recoverable from a history read during the proof.
            message.content[0]!.text = text;
            runComplete(run);
            publish("message.updated", {
                agentId: agent.id,
                runId: run.id,
                message,
                seq,
            });
            publish("run.finished", { agentId: agent.id, run: runHeader(run) });
            statusSet(agent, "idle");
        }
        trial = undefined;
        if (traffic.failure !== undefined) throw traffic.failure;
        await trafficVerify(traffic);
        return {
            dmMessages: traffic.messages.get(dm.id)!.length,
            groupMessages: traffic.messages.get(group.id)!.length,
            streamingAgentCount: traffic.deltaAgents.size,
            agentDeltas: traffic.agentDeltas,
            readerStreamingAgentCount: traffic.readerDeltaAgents.size,
            readerAgentDeltas: traffic.readerAgentDeltas,
            eventKinds: [...traffic.eventKinds].sort(),
        };
    }

    async function verifyMembership(
        taskId: string,
        userId: string,
        present: boolean,
        ownerLeft: boolean,
    ): Promise<void> {
        const { task, membership } = await call<{
            task: { status: string; ownerLeftAt: number | null };
            membership: Membership | null;
        }>(userId, "GET", `/v0/tasks/${taskId}`);
        if (
            task.status !== "active" ||
            (ownerLeft ? !Number.isFinite(task.ownerLeftAt) : task.ownerLeftAt !== null) ||
            (present
                ? membership?.userId !== userId || membership.taskId !== taskId
                : membership !== null)
        ) {
            throw new Error(
                `Fixture expected ${present ? "a joined" : "no"} membership for ${userId} in ${taskId}, active with ${ownerLeft ? "a set" : "a clear"} ownerLeftAt.`,
            );
        }
    }

    function verifyTaskMemberships(task: SeededTask, readerJoined: boolean): Promise<void[]> {
        return Promise.all(
            task.initialMemberIds.map((userId) =>
                verifyMembership(
                    task.id,
                    userId,
                    userId !== reader.id || readerJoined,
                    task.ownerId === reader.id && !readerJoined,
                ),
            ),
        );
    }

    let closed = false;
    return {
        kind: "isolated-protocol-replay",
        baseUrl: `http://${HOST}:${port}`,
        accessToken: tokenFor(reader.id),
        serverId,
        memberId: reader.id,
        targets,
        subtasks,
        dmChannelId: dm.id,
        groupChannelId: group.id,
        streamingAgentIds: streamAgents.map(({ id }) => id),
        streamTargets: streamAgents.map(({ id, title }) => ({ agentId: id, label: title })),
        activeDeltaMarker(agentId) {
            const active = trial?.active.find(({ agent }) => agent.id === agentId);
            if (!active) throw new Error(`No active fixture delta marker for ${agentId}.`);
            return active.marker;
        },
        async startTraffic(mode) {
            if (closed || trial)
                throw new Error("Cluster leave fixture is closed or already running a trial.");
            const traffic: Traffic = {
                messages: new Map([
                    [dm.id, []],
                    [group.id, []],
                ]),
                deltaAgents: new Set(),
                agentDeltas: 0,
                readerDeltaAgents: new Set(),
                readerAgentDeltas: 0,
                eventKinds: new Set(),
                active: [],
                running: true,
            };
            trial = traffic;
            if (mode === "quiet") return;
            for (const agent of streamAgents) {
                statusSet(agent, "thinking");
                const run = runCreate(agent);
                publish("run.started", {
                    agentId: agent.id,
                    run: runHeader(run),
                    acceptedMessageIds: [],
                });
                const message = agentMessage(run, "");
                publish("message.created", {
                    agentId: agent.id,
                    runId: run.id,
                    message: structuredClone(message),
                });
                traffic.active.push({
                    agent,
                    run,
                    message,
                    marker: `Live stream proof ${message.id}`,
                    text: "",
                    seq: 0,
                });
            }
            const step = async (index: number): Promise<void> => {
                try {
                    await tick(traffic, index);
                } catch (error) {
                    traffic.failure = error;
                    return;
                }
                if (traffic.running)
                    traffic.timer = setTimeout(() => {
                        traffic.pending = step(index + 1);
                    }, TRAFFIC_INTERVAL_MS);
            };
            traffic.pending = step(0);
            await traffic.pending;
            if (traffic.failure !== undefined) throw traffic.failure;
        },
        stopTraffic,
        async verifyLeft(taskId) {
            const target = targetTasks.find(({ id }) => id === taskId);
            if (!target) throw new Error("Only the two fixture leave targets may be verified.");
            const [joinedTasks] = await Promise.all([
                call<{ tasks: { id: string }[]; memberships: Membership[] }>(
                    reader.id,
                    "GET",
                    "/v0/tasks?scope=joined",
                ),
                verifyTaskMemberships(target, false),
            ]);
            if (
                joinedTasks.tasks.some(({ id }) => id === taskId) ||
                joinedTasks.memberships.some((m) => m.taskId === taskId)
            ) {
                throw new Error(`Left task ${taskId} remains in reader's joined-task listing.`);
            }
        },
        async rejoin(taskId) {
            const target = targetTasks.find(({ id }) => id === taskId);
            if (!target) throw new Error("Only the two fixture leave targets may be rejoined.");
            await call(reader.id, "POST", `/v0/tasks/${taskId}/join`, { mutationId: randomUUID() });
            await verifyTaskMemberships(target, true);
        },
        async close() {
            if (closed) return;
            closed = true;
            try {
                if (trial?.running) await stopTraffic();
            } finally {
                clearInterval(heartbeat);
                httpAgent.destroy();
                await new Promise<void>((resolve, reject) => {
                    server.close((error) => (error ? reject(error) : resolve()));
                    server.closeAllConnections();
                });
            }
        },
    };
}
