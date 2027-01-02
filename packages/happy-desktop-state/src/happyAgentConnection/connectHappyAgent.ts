import {
    happyMessageReactionsKeeperCreate,
    happyMessageReactionsRead,
    happyReactionsChangeRead,
    type HappyMessageReactionsKeeper,
    type HappyReactionShown,
} from "../reactions/messageReactions.js";
import { happyCloudAttachmentUpload } from "../happyAgent/happyAgentAttachmentPlacement.js";
import { cloudOutboxCreate, type CloudJournal, type CloudOutgoing } from "./cloudOutbox.js";
import type { CloudFirstMessage, SessionReaction, TaskCreationRequest } from "./types.js";
import {
    cloudUpdates,
    CLOUD_RETRY_MS,
    cloudRequest as cloudRequestBound,
    cloudRetryable,
} from "./cloudRequest.js";
import { Value } from "@sinclair/typebox/value";
import { CommandStatuses } from "./commandStatuses.js";
import { agentArchived } from "./agentArchived.js";
import {
    agentCatalogIndexed,
    agentCatalogOwnerUpdate,
    agentCatalogStore,
    agentHolderProjects,
    type AgentCatalogIndex,
    type AgentCatalogOwners,
} from "./agentCatalogIndex.js";
import { agentNewest, agentSubtasksNewest, versionNewer } from "./agentSubtasks.js";
import {
    agentScopeNewest,
    agentScopeRepositoryId,
    repositoryShownFold,
    type RepositoryShown,
} from "./agentScope.js";
import {
    HappyAgentClient,
    HappyAgentApiError,
    commandStatusPayloadSchema,
    MESSAGE_PARTIAL_GRACE_MS,
    messageStreamRereadDue,
    reduceMessageStream,
    type Agent,
    type AgentActivityResponse,
    type Artifact,
    type AgentContextUsage,
    type AgentDraftSnapshot,
    type Bot,
    CHIEF_OF_STAFF_SYSTEM_KEY,
    type BackgroundProcess,
    type DaemonConfig,
    type DaemonDrain,
    type FailureResolutionResponse,
    type HappyAgentEvent,
    type HappyAgentUpdate,
    type Message,
    type MessageBlock,
    type MessageMode,
    type MutationOnlyRequest,
    type MessageStream,
    type MessageStreamEvent,
    type Profile,
    type Project,
    type Question,
    type Run,
    type SendMessageRequest,
    type SendMessageResponse,
    type SlashCommand,
    type Task,
    type TaskMembership,
    type TaskResponse,
    type UsageBreakdown,
    type Workspace,
    type MessageMetadata,
    type UserMessage,
} from "happy-desktop-client";
import { createStore } from "zustand/vanilla";
import type { HappyAgentBotId, HappyAgentChiefOfStaff } from "../happyAgent/happyAgentTypes.js";
import {
    agentMessageFollow,
    agentMessageSettle,
    agentMessageStreamsAfterRead,
    type AgentMessageFollowed,
} from "./agentMessageFollow.js";
import { happyAgentServiceTierToWire } from "../happyAgentServiceTier.js";
import { botAccessChangedRead, updateBotRequestOf, type ClusterBot } from "./clusterBot.js";
import { ChatStore } from "./ChatStore.js";
import { userProfilesCreate, type UserProfile } from "./userProfiles.js";
import { happyAgentImageUrl } from "../utils/happyAgentImageUrl.js";
import { happyAgentSyncCreate, type HappyAgentHealth } from "./happyAgentSync.js";
import { happyAgentSyncRead } from "./happyAgentSyncRead.js";
import { gitSnapshotStateUpdate, type GitSnapshotState } from "./gitSnapshotState.js";
import { CHECKING_SERVER_COMPATIBILITY, serverCompatibility } from "./compatibility.js";
import {
    MessageCarriedGoneError,
    MessageRefusedError,
    projectRegistrationError,
} from "./errors.js";
import { endpointUrl } from "happy-desktop-client";
import { messageForwardedSend, type MessageForwardedSend } from "./messageForwarded.js";
import { messageRepliedSend, type MessageRepliedSend } from "./messageReplied.js";
import {
    happyMessagingForwardRefusal,
    happyMessagingReplyRefusal,
    happyMessagingForwardRequest,
} from "../messaging/messagingForward.js";
import {
    happyCloudRequestCreate,
    HappyCloudRequestRefusal,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { UserError } from "../types.js";
import {
    agentOwnerNamed,
    agentRootId,
    botOwnerNamed,
    desktopBootstrapCloud,
    eventCloud,
    taskOwnerNamed,
} from "./workspaceless.js";
import type { UserEnvironmentReport } from "./userEnvironment.js";
import {
    deepEqual,
    happyAgentPermissionModeRead,
    happyAgentUserError,
} from "../happyAgent/happyAgentSupport.js";
import { happyAgentDraftAppended } from "../happyAgent/happyAgentChatDraftAppend.js";
import type { HappyAgentDebugLogInput } from "../happyAgent/happyAgentDebugLogStore.js";
import { cuid2Create } from "../utils/cuid2Create.js";
import { orderKeyBefore } from "../utils/orderKeyDecimal.js";
import {
    agentWorkRunning,
    applyChanges,
    archivedAgentsMerge,
    defaultMode,
    elementsReuse,
    entitiesSettle,
    draftPreviewOf,
    modeOf,
    ownerResourceMerge,
    ownerResourceReplace,
    messageSkipsTurn,
    projectElements,
    projectBots,
    projectGroups,
    projectGroupsAt,
    projectGroupsChanged,
    RevisedMap,
    projectNumericIdentity,
    projectSession,
    projectShapeSame,
    projectTasks,
    replaceResource,
    workspaceSessionContextSame,
    workspaceShapeSame,
    type SessionProjectionInput,
    type TranscriptInvalidMessage,
    type TranscriptMessage,
    type TranscriptToolDetails,
    computeProject,
} from "./projection.js";
import { stickerEchoBlock, stickerRefusalOf } from "../stickers/stickerRead.js";
import { messageAdmission, messageProblem } from "./messageValidate.js";
import { happyAgentProfileRead } from "../happyAgent/happyAgentProfileContract.js";
import type {
    BotGroup,
    ChatElement,
    ConnectHappyAgentOptions,
    CreateSessionInput,
    CreateTaskContent,
    CreateTaskMode,
    DraftUpdate,
    GroupDelta,
    GroupsChanges,
    GroupTarget,
    GroupsState,
    MutationAction,
    MutationRejectedDelta,
    HappyAgentConnection,
    HappyAgentDrain,
    HappyAgentGroupsSubscriptionOptions,
    HappyAgentSessionSubscriptionOptions,
    HappyAgentTeammate,
    ServerCompatibility,
    TaskOwner,
    TaskGroup,
    TaskLost,
} from "./types.js";
import { questHintRead } from "../quests/questNodeRead.js";
import { sidebarReadAheadOrder, type SidebarReadAheadRows } from "./types.js";
import type { HappyAgentGenUiConversationActions } from "../happyAgent/happyAgentGenUiActionResult.js";
import { happyAgentArtifactHistoryReadsCreate } from "../artifacts/artifactHistoryRead.js";
import { linkPreviewReadsCreate } from "../linkPreviews/linkPreviewsStore.js";
import { t } from "happy-desktop-i18n";

const INITIAL_RECONNECT_MS = 250;
const MAXIMUM_RECONNECT_MS = 5_000;
/** How long news that some task may have gone waits for the rest of its burst. */
const TASK_ACCESS_SETTLE_MS = 250;
const STABLE_RECONNECT_MS = 10_000;
/**
 * How long after a daemon announces it is draining a replacement is expected. Reconnection still
 * backs off meanwhile, but no further than `REPLACEMENT_MAXIMUM_RECONNECT_MS`, so the window is
 * back within a second of the new process without asking a stopped one many times a second.
 */
const REPLACEMENT_RECONNECT_WINDOW_MS = 2 * 60_000;
const REPLACEMENT_MAXIMUM_RECONNECT_MS = 1_000;
const DEFAULT_HISTORY_LIMIT = 100;
/** How long after a snapshot lands the read-ahead waits, so the first paint and opens come first. */
const PRELOAD_DELAY_MS = 1_500;
/** How often the read-ahead looks again while a session someone opened is loading. */
const PRELOAD_BUSY_WAIT_MS = 100;
/** How many sessions are read ahead at once: two requests each, so an open still finds a slot. */
const PRELOAD_LANES = 2;
/** Cloud keeps at most this many speculative conversations for the visible rows. */
const CLOUD_PRELOAD_LIMIT = 6;
const CLOUD_PRELOAD_PAUSE_MS = 200;
const GIT_WATCH_RENEW_MS = 2 * 60 * 1000;
/** The most workspaces one git watch names besides the projects, the most recently active first. */
const GIT_WATCH_WORKSPACE_LIMIT = 100;
/** The most ids the daemon accepts in one git watch. */
const GIT_WATCH_ID_LIMIT = 256;
const RECENT_EVENT_RETENTION_MS = 60_000;
const SNAPSHOT_RESPONSE_TIMEOUT_MS = 60_000;
/** How long applying a backlog of realtime updates may hold the thread before it yields. */
const UPDATE_SLICE_MS = 8;
/** How long a timestamp-only agent version may wait before it is announced. */
const QUIET_AGENT_PUBLISH_MS = 1_000;

/** Why a Happy Cloud server refuses project and workspace actions it has no routes for. */
const happyCloudNoProjects = (): string => t().desktop.task.cloudNoProjects;

/**
 * The desktop bootstrap as a current daemon serves it: beside the owners and their active
 * agents, the most recently archived agents of those owners, newest first, as full agent
 * objects, and exactly what its health route answers. The published client this package pins
 * does not describe those additive fields yet; this widening goes away with the client release
 * that does. A daemon too old to carry `health` has its health read on its own route.
 */
type DesktopBootstrapCurrent = Awaited<ReturnType<HappyAgentClient["getDesktopBootstrap"]>> & {
    readonly archivedAgents?: readonly Agent[];
    readonly health?: HappyAgentHealth;
};

/**
 * How many updates the feed opened beside the bootstrap may hold while that bootstrap is
 * still out. Past it the read-ahead is dropped and the feed is opened again from the
 * bootstrap's cursor instead, so a slow snapshot cannot pile up a journal in memory.
 */
const FEED_READ_AHEAD_LIMIT = 1_000;
/*
 * Deadline for mutations the daemon answers without doing model work. A
 * create, send, or abort whose response never arrives would otherwise pend
 * forever: the optimistic user message stays beside the copy the event stream
 * delivers, and the per-agent mutation lane stays wedged behind the hung
 * request. Long operations such as compaction are exempt.
 */
const MUTATION_RESPONSE_TIMEOUT_MS = 60_000;
const SEND_ATTEMPTS = 3;
const INITIAL_SEND_RETRY_MS = 250;
/**
 * Draft text is optimistic, so it is projected immediately while persistence
 * waits for a short pause in typing. Emptying a draft is persisted immediately,
 * but message delivery never waits for draft persistence.
 */
const DRAFT_SAVE_DEBOUNCE_MS = 300;
/**
 * How long after a delta skips text a daemon that sends no `message.partial` has its session read
 * again, so one read covers a burst. One that does waits `MESSAGE_PARTIAL_GRACE_MS` for a partial.
 */
const DELTA_GAP_REREAD_MS = 300;
/**
 * How long an idle agent may stand beside a turn its session still holds running before the
 * session is read again: long enough for a `run.finished` already on its way to land first.
 */
const RUN_SETTLE_REREAD_MS = 1_000;
/** How long typing pauses before a row's draft preview follows the composer. */
const DRAFT_PREVIEW_PUBLISH_MS = 1_000;

function debugDetail(value: unknown): string {
    try {
        return JSON.stringify(value, null, 2) ?? String(value);
    } catch {
        return String(value);
    }
}

/**
 * An event as the debug log records it. A message event carries the transcript itself —
 * whole tool outputs, inline images — and one arrives per streamed token, so its content is
 * named by block rather than serialized: the log is for following the sync, and a burst of
 * full message bodies would both stall the stream and push everything else out of it.
 */
function eventDebugOf(event: HappyAgentEvent): unknown {
    switch (event.type) {
        case "message.delta": {
            const { append, ...payload } = event.payload;
            return { ...event, payload: { ...payload, appendLength: append.length } };
        }
        case "message.created":
        case "message.updated":
        case "message.partial": {
            const { message } = event.payload;
            const problem = messageProblem(message);
            if (problem !== undefined)
                return { ...event, payload: { ...event.payload, message: problem } };
            return {
                ...event,
                payload: {
                    ...event.payload,
                    message: { ...message, content: message.content.map(messageBlockDebugOf) },
                },
            };
        }
        default:
            return event;
    }
}

function messageBlockDebugOf(block: MessageBlock): string {
    switch (block.type) {
        case "text":
        case "reasoning":
            return `${block.type} (${String(block.text.length)} characters)`;
        default:
            return block.type;
    }
}

/** The drain with the process that reported it, when that is known. */
function drainTag(drain: DaemonDrain, daemonId: string | undefined): HappyAgentDrain {
    return daemonId === undefined ? drain : { ...drain, daemonId };
}

/** Every reconnect re-reads the drain; the same one is not announced again. */
function drainSame(left: DaemonDrain | undefined, right: DaemonDrain | undefined): boolean {
    return (
        left === right ||
        (left !== undefined &&
            right !== undefined &&
            left.intent === right.intent &&
            left.cause === right.cause &&
            left.currentVersion === right.currentVersion &&
            left.targetVersion === right.targetVersion &&
            left.startedAt === right.startedAt)
    );
}

function errorDetail(error: unknown): string {
    return error instanceof Error ? (error.stack ?? error.message) : debugDetail(error);
}

/**
 * Whether the host answered that the caller may not read what they asked for:
 * most routes say it is not there, and an agent's own says `no_access`.
 */
function readLost(error: unknown): boolean {
    return (
        error instanceof HappyAgentApiError &&
        (error.status === 404 || (error.status === 403 && error.code === "no_access"))
    );
}

interface SessionSubscriber extends HappyAgentSessionSubscriptionOptions {
    closed: boolean;
    following: boolean;
}

interface SessionEntry {
    id: string;
    store: ChatStore;
    subscribers: Set<SessionSubscriber>;
    commandStatuses?: CommandStatuses;
    messages: Map<string, TranscriptMessage>;
    /**
     * Messages the server sent that the protocol does not describe, each held
     * in its place as a placeholder; an ID is in this map or `messages`, never both.
     */
    invalidMessages: Map<string, TranscriptInvalidMessage>;
    userIds: Set<string>;
    /**
     * Each agent message's stream as `reduceMessageStream` follows it: the `seq` its copy holds,
     * and the deltas held behind a gap until a whole copy mends it. Its copy is the one in
     * `messages`. A message without one starts from the copy shown; a history read keeps only
     * the deletions of messages it does not hold.
     */
    messageStreams: Map<string, MessageStream>;
    runs: Map<string, Run>;
    /** `runs` in transcript order, rebuilt only when a run is added or replaced. */
    runsOrdered?: readonly Run[];
    /** Context measurement preserved at each observed terminal run boundary. */
    runFinalContextTokens: Map<string, number>;
    hasMore: boolean;
    /**
     * A window read around one message (docs/sidebar-folders-mentions-presence.md, 3.5) left a
     * hole between its newest run and the history held after it: `runId` and `messageId` are the
     * window's newest, `tailRunId` the oldest run held after the hole.
     */
    gap?: { readonly runId: string; readonly messageId: string; readonly tailRunId: string };
    gapFilling: boolean;
    /** Counts window reads, so a window that lands after a newer one was asked for is let go. */
    windowReads: number;
    /** The last reaction of the reader's the server refused or could not be reached for. */
    reactionFailure?: { readonly key: number; readonly message: string };
    /** The reactions last projected, kept while what they were made from is unchanged. */
    reactionsShown?: {
        readonly from: readonly (readonly HappyReactionShown[])[];
        readonly profiles: number;
        readonly map: ReadonlyMap<string, readonly SessionReaction[]>;
    };
    /** Counts history reloads, so a window read across one is read again. */
    historyReloads: number;
    loading: Promise<void> | undefined;
    loadRequestedRevision: number;
    loadCompletedRevision: number;
    historyLoaded: boolean;
    /** Reads of the history that have landed; `SessionState.snapshotReads`. */
    snapshotReads: number;
    loadRetry: Promise<void> | undefined;
    loadRetryMs: number;
    loadingMore: boolean;
    loadMoreError?: string;
    hydrating: boolean;
    /**
     * A question or process update was applied while this session loaded with nobody reading it,
     * so its snapshot may predate it.
     */
    broadcastMissed: boolean;
    bufferedEvents: HappyAgentEvent[];
    activityLoading: Promise<void> | undefined;
    activityRevision: number;
    processCommands?: AbortController | "failed";
    /** A journal gap made this cached session incomplete; reconcile when it is next observed. */
    reconcileRequired: boolean;
    /**
     * The agent version last seen idle while this session still held a running turn. The
     * session is read again once per such version, so a host that keeps answering with the
     * same contradiction is not read in a loop.
     */
    runSettleVersion?: string;
    /**
     * Messages whose stream skipped text and were read again for it. Kept
     * across that read: if the read does not mend one, it waits for its
     * next whole copy instead of being read again with every delta.
     */
    deltaGapMessageIds: Set<string>;
    /** The pending check, once a gap's grace runs out, of whether the session must be read again. */
    deltaGapReread: Promise<void> | undefined;
    questionRecovery: Promise<void> | undefined;
    agent?: Agent;
    workspace?: Workspace;
    activity?: AgentActivityResponse;
    question?: Question | null;
    /** Every question seen answered while this connection followed the session, oldest first. */
    answeredQuestions: readonly Question[];
    usage?: UsageBreakdown;
    context?: AgentContextUsage | null;
    draft?: AgentDraftSnapshot;
    mode?: MessageMode | null;
    slashCommands: readonly SlashCommand[];
}

interface GroupsSubscriber extends HappyAgentGroupsSubscriptionOptions {
    closed: boolean;
}

interface RecentEvent {
    event: HappyAgentEvent;
    receivedAt: number;
}

interface DraftSave {
    readonly retryMs?: number;
    readonly confirmation?: { readonly finish: (error?: Error) => void };
    readonly draft: AgentDraftSnapshot;
    readonly mutationId: string;
    readonly previousDraft: AgentDraftSnapshot;
    readonly revision: number;
    readonly updatedAt: number;
}

interface PendingDraftSave extends DraftSave {
    readonly timer: ReturnType<typeof setTimeout>;
}

export function connectHappyAgent(options: ConnectHappyAgentOptions): HappyAgentConnection {
    const sync = happyAgentSyncCreate();
    const historyArtifacts = happyAgentArtifactHistoryReadsCreate();
    const historyLinkPreviews = linkPreviewReadsCreate(
        options.endpoint.toString().replace(/\/$/u, ""),
    );
    /** What a read of messages carried besides them, taken before they are published. */
    const historyCarried = (page: {
        readonly artifacts?: readonly Artifact[];
        readonly linkPreviews?: readonly unknown[];
    }): void => {
        historyArtifacts.artifactsRead(page.artifacts ?? []);
        historyLinkPreviews.previewsRead(page.linkPreviews);
    };
    const client = options.client ?? new HappyAgentClient(options);
    const endpoint = options.endpoint.toString();
    const rootController = new AbortController();
    const wait = options.wait ?? abortableWait;
    const now = options.now ?? Date.now;
    const reportDebug = (entry: HappyAgentDebugLogInput): void => options.onDebugEntry?.(entry);
    const nextId = cuid2Create(now);
    const happyCloud = options.happyCloud === true;
    const processView = happyCloud ? { processView: "summary" as const } : {};
    const sessions = new Map<string, SessionEntry>();
    let chatBootstrap = false;
    const desktopRead = (signal: AbortSignal) => {
        if (!happyCloud) return client.getDesktopBootstrap({ signal });
        // Only this window's addressed chat. On a gap, prefer what it shows
        // now to what the window opened on, and leave inactive caches alone.
        const agentId =
            config === undefined
                ? options.initialAgentId
                : [...sessions.values()].find((entry) => entry.subscribers.size > 0)?.id;
        return client.getDesktopBootstrap({
            view: "sidebar",
            toolView: "labels",
            ...processView,
            ...(agentId ? { agentId } : {}),
            signal,
        });
    };
    const compactTools = { toolData: "summary", toolView: "labels" } as const;
    const historyOptions = (omitToolData = false) =>
        chatBootstrap ? { omitToolData: true, ...compactTools } : { omitToolData };
    const userSessions = new Map<string, Set<SessionEntry>>();
    let userProfilesRevision = 0;
    const users = userProfilesCreate({
        client,
        endpoint,
        signal: rootController.signal,
        changed: (id) => {
            userProfilesRevision += 1;
            // Version/timestamp-only changes never reach here. Only conversations
            // referencing this identity need their denormalized rows reconciled.
            for (const entry of userSessions.get(id) ?? []) {
                if (!entry.hydrating) publishSession(entry, true);
            }
            // A task row wears its owner's face, so the catalog is published
            // again when the person who owns one changes.
            if (groupsStore.getState().tasks.some((task) => task.ownerUserId === id))
                publishGroups();
        },
    });
    const ensureMessageUsers = (messages: readonly Message[]): Promise<void> =>
        users.ensure(
            messages.flatMap((message) =>
                messageProblem(message) === undefined &&
                message.role === "user" &&
                message.metadata.userId !== undefined
                    ? [message.metadata.userId]
                    : [],
            ),
        );
    const indexMessageUser = (entry: SessionEntry, message: Message): void => {
        if (message.role !== "user" || message.metadata.userId === undefined) return;
        const id = message.metadata.userId;
        entry.userIds.add(id);
        let references = userSessions.get(id);
        if (!references) userSessions.set(id, (references = new Set()));
        references.add(entry);
    };
    const clearUserIndex = (entry: SessionEntry): void => {
        for (const id of entry.userIds) {
            const references = userSessions.get(id);
            references?.delete(entry);
            if (references?.size === 0) userSessions.delete(id);
        }
        entry.userIds.clear();
    };
    /** The protocol errors last logged for each message, so a placeholder is reported once. */
    const invalidMessagesLogged = new Map<string, string>();
    /**
     * The unknown presentation types already logged. A newer server sends its
     * type on every call that uses it, and showing those as plain calls is how
     * this build is meant to read them, not a fault: each type is noted once
     * per connection, at debug level, with the first call that carried it.
     */
    const presentationTypesDroppedLogged = new Set<string>();
    /**
     * The message from the server as this client reads it: every message that
     * reaches a session is checked here first, once, against the protocol. A
     * tool call whose presentation is of a type this build does not know comes
     * back without it, a plain call. A message that is not readable is
     * undefined: it leaves the session's messages and takes a placeholder in
     * its place, named by its ID, run, time and what is wrong with it. Its
     * payload goes no further, not even into the log: the log names the
     * message and the paths that failed, and nothing it said. `runId` undefined keeps the run
     * the message already sits in. The caller publishes the session.
     */
    const messageAdmit = <M extends Message>(
        agentId: string,
        message: M,
        runId: string | null | undefined,
    ): M | undefined => {
        const admission = messageAdmission(message);
        if (admission.kind === "valid") {
            for (const dropped of admission.presentationsDropped) {
                if (presentationTypesDroppedLogged.has(dropped.type)) continue;
                presentationTypesDroppedLogged.add(dropped.type);
                console.debug(
                    "A Happy Agent tool call has a presentation this build does not know; calls with it show as plain calls.",
                    {
                        agentId,
                        messageId: admission.message.id,
                        toolCallId: dropped.toolCallId,
                        type: dropped.type.slice(0, 64),
                    },
                );
            }
            // Dropping a presentation keeps the message's role and every other field.
            return admission.message as M;
        }
        const problem = admission.problem;
        const id = problem.messageId;
        const logKey = `${agentId}/${id ?? ""}`;
        const logged = problem.errors.join("\n");
        if (id === undefined || invalidMessagesLogged.get(logKey) !== logged) {
            invalidMessagesLogged.set(logKey, logged);
            console.warn(
                id === undefined
                    ? "A Happy Agent message without an ID does not match the protocol; it is left out."
                    : "A Happy Agent message does not match the protocol; a placeholder shows in its place.",
                { agentId, messageId: id, errors: problem.errors },
            );
        }
        const entry = sessions.get(agentId);
        if (id === undefined || entry === undefined) return undefined;
        const replaced = entry.messages.get(id);
        const held = entry.invalidMessages.get(id);
        entry.invalidMessages.set(id, {
            id,
            // Acceptance is final for a message ID, as `updateMessage` holds:
            // a late send reply naming no run leaves it in the run that took it.
            runId: runId ?? held?.runId ?? replaced?.runId ?? null,
            createdAt: problem.createdAt ?? held?.createdAt ?? replaced?.message.createdAt ?? null,
            errors: problem.errors,
        });
        if (replaced !== undefined) {
            entry.messages.delete(id);
            if (replaced.pendingSend) sendConfirm(id);
        }
        entry.messageStreams.delete(id);
        entry.deltaGapMessageIds.delete(id);
        return undefined;
    };
    /**
     * The reactions on the messages held (`capabilities.reactions`), kept
     * beside them: a read of a message carries them, events change them.
     * Made once the cloud request is; kept by the agent and the message.
     */
    let reactionsKeeper: HappyMessageReactionsKeeper | undefined;
    const reactionKey = (agentId: string, messageId: string): string => `${agentId}/${messageId}`;
    const reactionKeyParse = (
        key: string,
    ): { readonly agentId: string; readonly messageId: string } => {
        const at = key.indexOf("/");
        return { agentId: key.slice(0, at), messageId: key.slice(at + 1) };
    };
    /** Read with the history that carried them, and published with it. */
    const reactionsAdopt = (agentId: string, message: Message): void => {
        reactionsKeeper?.adopt(
            reactionKey(agentId, message.id),
            happyMessageReactionsRead(message),
        );
    };
    /** Lets go of the reactions of messages no longer held. */
    const reactionsSweep = (): void => {
        reactionsKeeper?.retain((key) => {
            const { agentId, messageId } = reactionKeyParse(key);
            return sessions.get(agentId)?.messages.has(messageId) === true;
        });
    };
    const ingestSessionHistory = (
        entry: SessionEntry,
        runs: readonly (Run & { messages: Message[] })[],
        pending: readonly Message[],
    ): void => {
        ingestHistory(entry, runs, pending, (message, runId) =>
            messageAdmit(entry.id, message, runId),
        );
        for (const run of runs)
            for (const message of run.messages) reactionsAdopt(entry.id, message);
        for (const message of pending) reactionsAdopt(entry.id, message);
        for (const run of runs)
            for (const message of run.messages) {
                if (messageProblem(message) !== undefined) continue;
                if (message.role === "user") rememberUserMessageId(message.id);
                indexMessageUser(entry, message);
            }
        for (const message of pending) {
            if (messageProblem(message) !== undefined) continue;
            if (message.role === "user") rememberUserMessageId(message.id);
            indexMessageUser(entry, message);
        }
    };
    const groupSubscribers = new Set<GroupsSubscriber>();
    const intendedModes = new Map<string, MessageMode>();
    const agentDrafts = new RevisedMap<string, AgentDraftSnapshot>();
    const agentModes = new RevisedMap<string, MessageMode | null>();
    const modeRevisions = new Map<string, number>();
    const pendingSwitchRevisions = new Map<string, number>();
    const adoptedSwitchMessages = new Set<string>();
    const rememberAdoptedSwitchMessage = (key: string): void => {
        adoptedSwitchMessages.delete(key);
        adoptedSwitchMessages.add(key);
        while (adoptedSwitchMessages.size > 1024) {
            adoptedSwitchMessages.delete(adoptedSwitchMessages.values().next().value!);
        }
    };
    const knownUserMessageIds = new Set<string>();
    const rememberUserMessageId = (messageId: string): void => {
        knownUserMessageIds.delete(messageId);
        knownUserMessageIds.add(messageId);
        while (knownUserMessageIds.size > 1024) {
            knownUserMessageIds.delete(knownUserMessageIds.values().next().value!);
        }
    };
    const draftRevisions = new Map<string, number>();
    /**
     * Per agent, the mode changes still out and the mode the server held
     * before them, moved on by each one it accepts. Once the last one is
     * settled after a refusal, the composer goes back to that mode, so it
     * never shows a model the agent is not on.
     */
    const modeSaves = new Map<string, { pending: number; saved: MessageMode }>();
    const unhydratedDraftModes = new Set<string>();
    const unhydratedDraftSaves = new Map<string, DraftSave>();
    const pendingDraftSaves = new Map<string, PendingDraftSave>();
    /*
     * Routine writes the window makes while someone simply reads and types —
     * saving a draft, marking a conversation read — are held while the daemon
     * cannot take them: while it drains for an update, and while the
     * connection is down. Only the latest of each per session is kept, and it
     * is sent once a daemon that admits work is live again. Nothing about a
     * held write is reported, because nothing has gone wrong: the draft is
     * still on screen and will be saved.
     */
    const heldDraftSaves = new Map<string, DraftSave>();
    const draftRetryTimers = new Map<string, ReturnType<typeof setTimeout>>();
    /** Reads held while writes are, by session, with the newest message each reaches. */
    const heldReads = new Map<string, string | undefined>();
    // Whether the daemon answering admits mutations. A daemon's drain is
    // sticky, so this only becomes true again for a replacement process.
    let admitting = true;
    // What the daemon said of its drain when it began, kept while it admits nothing,
    // with the process that said it when the feed named one.
    let drain: HappyAgentDrain | undefined;
    // Counts the drains recorded. A health read issued before the current one was
    // recorded answered for a moment before the drain, so it neither clears it nor
    // admits the process: a drain is sticky, and only a later read can say otherwise.
    let drainEpoch = 0;
    const draftRetryCancel = (sessionId: string): void => {
        clearTimeout(draftRetryTimers.get(sessionId));
        draftRetryTimers.delete(sessionId);
    };
    const draftSaveCancel = (sessionId: string): void => {
        draftRetryCancel(sessionId);
        heldDraftSaves.delete(sessionId);
        unhydratedDraftSaves.delete(sessionId);
        const pending = pendingDraftSaves.get(sessionId);
        if (pending === undefined) return;
        clearTimeout(pending.timer);
        pendingDraftSaves.delete(sessionId);
    };
    /**
     * Agents named here and not yet created on the daemon. Opening one is an
     * ordinary thing to do — a workspace hands the reader its first session
     * before its checkout exists — and the daemon has nothing to answer about
     * it, so the transcript is served from what is already known here until the
     * creation lands.
     */
    const unannouncedAgents = new Set<string>();
    const sendConfirmations = new Map<string, () => void>();
    const sessionCreationOutcomes = new Map<string, Promise<void>>();
    /**
     * The slash catalog each recent creation response named. An agent's
     * catalog is otherwise read with its transcript, and one created here
     * opens empty before the daemon has heard of it.
     */
    const sessionCreationCatalogs = new Map<string, readonly SlashCommand[]>();
    const workspaceCreationOutcomes = new Map<string, Promise<void>>();
    const sendAcceptance = new Map<string, Promise<void>>();
    // Each caller consumes its own result once. Keep the same independent limits per kind.
    const outcomes = () => {
        const held = new Map<string, Promise<void>>();
        return {
            keep(id: string, result: Promise<void>) {
                held.set(id, result);
                void result.catch(() => undefined);
                if (held.size > 256) held.delete(held.keys().next().value!);
            },
            take(id: string, missing: string) {
                const result = held.get(id);
                held.delete(id);
                return result ?? Promise.reject(new Error(missing));
            },
            clear: () => held.clear(),
        };
    };
    const modeSaveOutcomes = outcomes();
    const renameOutcomes = outcomes();
    const taskPrivacyOutcomes = outcomes();
    const avatarOutcomes = outcomes();
    const sendAcceptanceCreate = (id: string) => {
        let resolve!: () => void;
        let reject!: (error: Error) => void;
        const promise = new Promise<void>((accepted, refused) => {
            resolve = accepted;
            reject = refused;
        });
        // The ordinary optimistic send has no promise consumer.
        void promise.catch(() => undefined);
        sendAcceptance.set(id, promise);
        let settled = false;
        const finish = (error?: Error) => {
            if (settled) return;
            settled = true;
            rootController.signal.removeEventListener("abort", aborted);
            if (error) reject(error);
            else resolve();
            queueMicrotask(() => sendAcceptance.delete(id));
        };
        const aborted = () => finish(new Error(t().desktop.task.endedBeforeAcceptance));
        rootController.signal.addEventListener("abort", aborted, { once: true });
        return { accept: () => finish(), reject: (error: Error) => finish(error) };
    };
    const mutationQueues = new Map<string, Promise<void>>();
    const sessionCreations = new Map<string, Promise<void>>();
    /** Pending creations survive catalog reloads until the host answers. */
    const taskCreations = new Map<string, TaskCreation>();
    const sessionMutationCounts = new Map<string, number>();
    const gitStates = new RevisedMap<string, GitSnapshotState>();
    const processOwners = new Map<string, string>();
    let config: DaemonConfig | undefined;
    const configListeners = new Set<(value: DaemonConfig) => void>();
    const configAdopt = (value: DaemonConfig) => {
        config = value;
        for (const listener of configListeners) listener(value);
    };
    let currentUserId: string | undefined;
    // The device's environment as this connection last had it stored, and the device it names.
    // It is reported, and sends name that device, only for a server whose health says it takes
    // reports: a server without the route refuses a send that names one.
    let environmentStored: string | undefined;
    let environmentDeviceId: string | undefined;
    // A report is on its way; a check that arrives meanwhile is made again once it lands.
    let environmentSending = false;
    let environmentRecheck = false;
    /** Everyone the latest bootstrap listed as signing in to the team. */
    let teammates: readonly HappyAgentTeammate[] = [];
    let viewerProfileLoading: Promise<void> | undefined;
    let cursor: string | undefined;
    // Notification effects belong to live delivery, never to history replay.
    const currentRuns = new Map<string, string>();
    /** Agents whose latest message ended its turn without a reply, which makes no sound. */
    const skippedAgents = new Set<string>();
    let resyncTask: Promise<void> | undefined;
    const resyncBufferedEvents: HappyAgentEvent[] = [];
    const hydrationBroadcastEvents: HappyAgentEvent[] = [];
    // Expired slots are cleared immediately; the live suffix is compacted geometrically.
    // Removing one expired event must not shift an entire minute of traffic on each arrival.
    let recentEvents: (RecentEvent | undefined)[] = [];
    let recentEventsStart = 0;
    /** Ends with the unbroken feed that session reads replay their events from. */
    let sessionReads = new AbortController();
    let compatibility: ServerCompatibility = CHECKING_SERVER_COMPATIBILITY;
    let closed = false;
    let updatesAttemptController: AbortController | undefined;
    let retryRequested = false;
    let retryWake: (() => void) | undefined;

    /** The group/catalog pipeline state this connection reconciles and publishes. */
    interface GroupsStoreState {
        readonly projects: readonly Project[];
        readonly workspaces: readonly Workspace[];
        readonly bots: readonly Bot[];
        /** The server's Chief of Staff and its name there; null while it has none. */
        readonly chiefOfStaff: HappyAgentChiefOfStaff | null;
        /** Every task the host holds, archived ones included. */
        readonly tasks: readonly Task[];
        /** The caller's own memberships; order is by `orderKey`, not array position. */
        readonly taskMemberships: readonly TaskMembership[];
        readonly connection: GroupsState["connection"];
        /** The published group projection, rebuilt by `publishGroups`. */
        readonly groups: ReturnType<typeof projectGroups>;
        /** The published bot projection, rebuilt beside `groups`. */
        readonly botGroups: ReturnType<typeof projectBots>;
        /** The published task projection, rebuilt beside `groups`. */
        readonly taskGroups: ReturnType<typeof projectTasks>;
    }

    const groupsStore = createStore<GroupsStoreState>()(() => ({
        botGroups: [],
        bots: [],
        chiefOfStaff: null,
        connection: "connecting",
        groups: [],
        projects: [],
        taskGroups: [],
        taskMemberships: [],
        tasks: [],
        workspaces: [],
    }));
    /*
     * Which projects the next groups publish has to project again. Agent versions,
     * drafts, modes and Git scans name the projects they reach. Anything else that
     * replaces the catalog's projects or workspaces leaves them unlike the ones
     * tracked here, and the publish then projects the whole catalog.
     */
    const groupsDirty = new Set<string>();
    const groupsDirtyMark = (projectId: string): void => {
        groupsDirty.add(projectId);
    };
    let groupsTracked:
        | {
              readonly config: DaemonConfig;
              readonly projects: readonly Project[];
              readonly workspaces: readonly Workspace[];
          }
        | undefined;
    /** Where each published project group sits. */
    let groupsAt: ReadonlyMap<string, number> = new Map();

    /**
     * Inputs of the last bot/task projection. Unrelated project-agent and Git updates must
     * not sort, walk, and deeply compare every bot/task tree on every catalog publication.
     * Known workspace replacements advance this pointer only when their row context is
     * unchanged; any untracked replacement conservatively invalidates both projections.
     */
    let ownedGroupsTracked:
        | {
              readonly config: DaemonConfig;
              readonly bots: readonly Bot[];
              readonly tasks: readonly Task[];
              readonly workspaces: readonly Workspace[];
              readonly memberships: readonly TaskMembership[];
              readonly profilesRevision: number;
              readonly currentUserId: string | undefined;
          }
        | undefined;

    // An owner replacement changes only its own projection. Shared context changes discard
    // these caches; draft/mode journals let unaffected current owners carry their rows forward.
    let botRows = new WeakMap<Bot, BotGroup>();
    let taskRows = new WeakMap<Task, TaskGroup>();

    reportDebug({
        detail: debugDetail({ endpoint }),
        level: "info",
        message: "Happy Agent connection created",
        source: "connection",
    });

    const reportCompatibility = (next: ServerCompatibility): void => {
        compatibility = next;
        options.onCompatibilityChange?.(next);
    };

    // The daemon process the managed feed last named. It outlives any one
    // `updates()` iterator, so a replacement that happened while the feed was
    // being reopened is still recognized as one.
    let daemonId: string | undefined;
    // Set when the process answering may no longer be the one whose health
    // admitted this connection. Until its own health is read and found
    // compatible and ready, nothing is taken from it: no bootstrap, no feed.
    let daemonVerify = false;
    // Until when a drained daemon's replacement is expected; see REPLACEMENT_RECONNECT_WINDOW_MS.
    let replacementExpectedUntil = 0;

    const reportMutationFailure = (
        action: MutationAction,
        mutationId: string,
        error: unknown,
        sessionId?: string,
    ): void => {
        reportDebug({
            detail: debugDetail({
                action,
                error: errorDetail(error),
                mutationId,
                ...(sessionId === undefined ? {} : { sessionId }),
            }),
            level: "error",
            message: `Mutation failed: ${action}`,
            source: "mutation",
        });
        const rejection: MutationRejectedDelta = {
            action,
            message: error instanceof Error ? error.message : String(error),
            mutationId,
            type: "mutation_rejected",
        };
        options.onMutationRejected?.(rejection);
        for (const subscriber of groupSubscribers) subscriber.onDelta?.(rejection);
        const session = sessionId === undefined ? undefined : sessions.get(sessionId);
        if (session !== undefined) {
            for (const subscriber of session.subscribers) subscriber.onDelta?.(rejection);
        }
    };

    const reportBackgroundError = (error: unknown): void => {
        if (rootController.signal.aborted) return;
        reportDebug({
            detail: errorDetail(error),
            level: "error",
            message: "Background state task failed",
            source: "sync",
        });
        for (const subscriber of groupSubscribers) subscriber.onError?.(error);
        for (const entry of sessions.values()) {
            for (const subscriber of entry.subscribers) subscriber.onError?.(error);
        }
    };

    const background = (task: Promise<unknown>): void => {
        void task.catch(reportBackgroundError);
    };

    /** Created at each request so queued work receives its full response window. */
    const deadlineSignal = (timeoutMs = MUTATION_RESPONSE_TIMEOUT_MS): AbortSignal =>
        AbortSignal.any([rootController.signal, AbortSignal.timeout(timeoutMs)]);

    /** What this server calls its Chief of Staff, or the generic name while it lists none. */
    const chiefOfStaffName = (): string =>
        groupsStore.getState().chiefOfStaff?.name ?? t().common.chiefOfStaff;

    const groupState = (): GroupsState => ({
        chiefOfStaff: groupsStore.getState().chiefOfStaff,
        connection: groupsStore.getState().connection,
        sessionsComplete: config !== undefined,
        ...(admitting ? {} : { admitting: false as const }),
        ...(drain === undefined ? {} : { drain }),
    });

    /**
     * The person a task belongs to, as this connection can name them.
     *
     * A team task names its owner, who is resolved through the user directory
     * like any other identity this connection renders. A team task that names
     * nobody is left without a face rather than given the viewer's, because in
     * a team the viewer is not everybody. A standalone daemon has one person,
     * every task is theirs, and so it shows no owner at all: `null`.
     */
    const taskOwnerOf = (task: Task): TaskOwner | null => {
        if (task.ownerUserId !== null) {
            const profile = users.profiles.get(task.ownerUserId);
            return {
                userId: task.ownerUserId,
                ...(profile === undefined || profile.deleted ? {} : { name: profile.name }),
                ...(profile?.avatar ? { avatar: profile.avatar } : {}),
            };
        }
        return currentUserId === undefined ? null : {};
    };

    /** Reads the people who own tasks, so their rows can wear their faces. */
    const taskOwnersEnsure = (tasks: readonly Task[]): void => {
        const ids = [
            ...new Set(
                tasks.flatMap((task) => (task.ownerUserId === null ? [] : [task.ownerUserId])),
            ),
        ].filter((id) => !users.profiles.has(id));
        if (ids.length > 0) background(users.ensure(ids));
    };

    /*
     * Realtime events arrive in bursts: one network read can carry hundreds of them, and a
     * streaming answer versions its agent once per token. Publishing re-projects a whole
     * transcript or the whole catalog and hands it to every subscriber, so publishing once per
     * event would project the same session hundreds of times in one task. While events apply,
     * publishing only records what changed. What was recorded is published once, in a task of
     * its own right after the burst, or at once when a reader asks for the published state.
     * Every publication projects the state as it is then, so skipping the intermediate ones
     * loses nothing.
     */
    let publishDeferred = 0;
    /** Sessions waiting to be published, and whether any of their publications was forced. */
    const sessionsUnpublished = new Map<SessionEntry, boolean>();

    /** The Gen UI actions the loaded messages of the conversations being read tell. */
    let genUiActionsTold: HappyAgentGenUiConversationActions = new Map();
    const genUiActionsListeners = new Set<() => void>();
    const genUiActionsToldUpdate = (sessionId: string, elements: readonly ChatElement[] = []) => {
        const actions = elements.flatMap((element) =>
            element.kind === "user_message" && element.genUiAction ? [element.genUiAction] : [],
        );
        const held = genUiActionsTold.get(sessionId) ?? [];
        if (JSON.stringify(actions) === JSON.stringify(held)) return;
        const next = new Map(genUiActionsTold);
        if (actions.length === 0) next.delete(sessionId);
        else next.set(sessionId, actions);
        genUiActionsTold = next;
        for (const listener of genUiActionsListeners) listener();
    };
    let groupsUnpublished = false;
    const groupDeltasUnpublished: GroupDelta[] = [];
    let publishScheduled = false;
    const taskQueue = taskQueueCreate();

    const publishSchedule = (): void => {
        if (publishScheduled || closed) return;
        publishScheduled = true;
        taskQueue.post(() => {
            publishScheduled = false;
            if (!closed) publishFlush();
        });
    };

    /*
     * Set when an event settles something a caller awaits, such as a send's confirmation. The
     * awaiting code resumes before any later task, and reads what was published, so the
     * event's publications are delivered as soon as it has been applied.
     */
    let publishUrgent = false;

    /** Applies `apply` with its publications recorded rather than delivered. */
    const publishDefer = (apply: () => void): void => {
        publishDeferred += 1;
        try {
            apply();
        } finally {
            publishDeferred -= 1;
        }
        if (publishDeferred === 0 && publishUrgent) {
            publishUrgent = false;
            publishFlush();
        }
    };

    /** Settles a send waiting for the daemon to confirm its message. */
    const sendConfirm = (messageId: string): void => {
        outbox?.confirm(messageId);
        const confirm = sendConfirmations.get(messageId);
        if (confirm === undefined) return;
        if (publishDeferred > 0) publishUrgent = true;
        confirm();
    };

    const publishFlush = (): void => {
        for (const [entry, force] of [...sessionsUnpublished]) {
            sessionsUnpublished.delete(entry);
            sessionPublishNow(entry, force);
        }
        groupsFlush();
    };

    const groupsFlush = (): void => {
        if (groupsUnpublished) {
            groupsUnpublished = false;
            groupsPublishNow(groupDeltasUnpublished.splice(0));
        } else if (groupDeltasUnpublished.length > 0) {
            groupDeltasDeliver(groupDeltasUnpublished.splice(0));
        }
    };

    const groupDeltasDeliver = (deltas: readonly GroupDelta[]): void => {
        for (const subscriber of groupSubscribers) {
            if (subscriber.closed) continue;
            for (const delta of deltas) subscriber.onDelta?.(delta);
        }
    };

    const publishGroupDeltas = (deltas: readonly GroupDelta[]): void => {
        if (publishDeferred > 0) {
            groupDeltasUnpublished.push(...deltas);
            publishSchedule();
            return;
        }
        groupsFlush();
        groupDeltasDeliver(deltas);
    };

    const publishGroups = (deltas: readonly GroupDelta[] = []): void => {
        if (publishDeferred > 0) {
            groupsUnpublished = true;
            groupDeltasUnpublished.push(...deltas);
            publishSchedule();
            return;
        }
        groupsUnpublished = false;
        groupsPublishNow([...groupDeltasUnpublished.splice(0), ...deltas]);
    };

    /** The project groups as `projectGroupsChanged` brings them forward. */
    const groupsProject = (
        daemonConfig: DaemonConfig,
        touchedAgents: ReadonlySet<string> | undefined,
    ): GroupsChanges | undefined => {
        const gitChanged = gitStates.changesTake();
        const current = groupsStore.getState();
        const tracked = groupsTracked;
        groupsTracked = {
            config: daemonConfig,
            projects: current.projects,
            workspaces: current.workspaces,
        };
        let projected: ReturnType<typeof projectGroupsChanged>;
        if (
            tracked !== undefined &&
            tracked.config === daemonConfig &&
            tracked.projects === current.projects &&
            tracked.workspaces === current.workspaces &&
            touchedAgents !== undefined &&
            gitChanged !== undefined
        ) {
            const index = agentIndexCurrent();
            for (const agentId of touchedAgents)
                agentHolderProjects(index, agentId, groupsDirtyMark);
            for (const ownerId of gitChanged) {
                if (index.projectAt.has(ownerId)) groupsDirty.add(ownerId);
                const at = index.workspaceAt.get(ownerId);
                const projectId = at === undefined ? null : current.workspaces[at]!.projectId;
                if (projectId !== null) groupsDirty.add(projectId);
            }
            projected = projectGroupsChanged(
                current.groups,
                groupsAt,
                {
                    projects: current.projects,
                    workspaces: current.workspaces,
                    projectAt: index.projectAt,
                    workspaceAt: index.workspaceAt,
                },
                endpoint,
                daemonConfig,
                gitStates,
                agentDrafts,
                agentModes,
                groupsDirty,
                touchedAgents,
            );
        }
        groupsDirty.clear();
        if (projected !== undefined) {
            if (projected.groups !== current.groups)
                groupsStore.setState({ groups: projected.groups });
            return { projects: projected.changed };
        }
        const groups = elementsReuse(
            current.groups,
            projectGroups(
                current.projects,
                current.workspaces,
                endpoint,
                daemonConfig,
                gitStates,
                agentDrafts,
                agentModes,
            ),
        );
        groupsAt = projectGroupsAt(groups);
        groupsStore.setState({ groups });
        return undefined;
    };

    const groupsPublishNow = (deltas: readonly GroupDelta[]): void => {
        let changes: GroupsChanges | undefined = GROUPS_UNCHANGED;
        if (config !== undefined) {
            const daemonConfig = config;
            // Consume each journal once and share its keys across all owner projections.
            // A cleared journal has unknown keys and conservatively invalidates every row.
            const draftsChanged = agentDrafts.changesTake();
            const modesChanged = agentModes.changesTake();
            const touchedAgents =
                draftsChanged === undefined || modesChanged === undefined
                    ? undefined
                    : new Set([...draftsChanged, ...modesChanged]);
            changes = groupsProject(daemonConfig, touchedAgents);
            const current = groupsStore.getState();
            const tracked = ownedGroupsTracked;
            const contextSame =
                tracked !== undefined &&
                tracked.config === daemonConfig &&
                tracked.workspaces === current.workspaces &&
                touchedAgents !== undefined;
            const botContextSame = contextSame;
            const taskContextSame =
                contextSame &&
                tracked.memberships === current.taskMemberships &&
                tracked.profilesRevision === userProfilesRevision &&
                tracked.currentUserId === currentUserId;
            if (!botContextSame) botRows = new WeakMap();
            if (!taskContextSame) taskRows = new WeakMap();
            let botsTouched = false;
            let tasksTouched = false;
            if (
                (botContextSame || taskContextSame) &&
                touchedAgents !== undefined &&
                touchedAgents.size > 0
            ) {
                const index = agentIndexCurrent();
                for (const agentId of touchedAgents)
                    for (const rank of index.holders.get(agentId) ?? []) {
                        if (rank < current.bots.length) {
                            botRows.delete(current.bots[rank]!);
                            botsTouched = true;
                        } else if (rank < current.bots.length + current.tasks.length) {
                            taskRows.delete(current.tasks[rank - current.bots.length]!);
                            tasksTouched = true;
                        }
                    }
                // Only carry current owner versions across a context change. An old
                // cached object might later reappear after its draft/mode changed while
                // it was absent; keeping that historical cache entry would make it stale.
                if (botContextSame) {
                    const previous = botRows;
                    botRows = new WeakMap();
                    for (const bot of current.bots) {
                        const row = previous.get(bot);
                        if (row !== undefined) botRows.set(bot, row);
                    }
                }
                if (taskContextSame) {
                    const previous = taskRows;
                    taskRows = new WeakMap();
                    for (const task of current.tasks) {
                        const row = previous.get(task);
                        if (row !== undefined) taskRows.set(task, row);
                    }
                }
            }
            const botGroups =
                botContextSame && !botsTouched && tracked.bots === current.bots
                    ? current.botGroups
                    : entitiesSettle(
                          current.botGroups,
                          projectBots(
                              current.bots,
                              workspaceOf,
                              endpoint,
                              daemonConfig,
                              agentDrafts,
                              agentModes,
                              botRows,
                          ),
                          (row) => {
                              const bot = botOf(row.id);
                              if (bot !== undefined) botRows.set(bot, row);
                          },
                      );
            const taskGroups =
                taskContextSame && !tasksTouched && tracked.tasks === current.tasks
                    ? current.taskGroups
                    : entitiesSettle(
                          current.taskGroups,
                          projectTasks(
                              current.tasks,
                              current.taskMemberships,
                              workspaceOf,
                              endpoint,
                              daemonConfig,
                              taskOwnerOf,
                              agentDrafts,
                              agentModes,
                              taskRows,
                          ),
                          (row) => {
                              const task = taskOf(row.id);
                              if (task !== undefined) taskRows.set(task, row);
                          },
                      );
            ownedGroupsTracked = {
                config: daemonConfig,
                bots: current.bots,
                tasks: current.tasks,
                workspaces: current.workspaces,
                memberships: current.taskMemberships,
                profilesRevision: userProfilesRevision,
                currentUserId,
            };
            if (botGroups !== current.botGroups || taskGroups !== current.taskGroups)
                groupsStore.setState({ botGroups, taskGroups });
        }
        const state = groupState();
        const { botGroups, groups, taskGroups } = groupsStore.getState();
        for (const subscriber of groupSubscribers) {
            if (subscriber.closed) continue;
            subscriber.onChange(groups, state, botGroups, taskGroups, changes);
            for (const delta of deltas) subscriber.onDelta?.(delta);
        }
    };

    /**
     * The session's runs in transcript order. Ordering them is the one part of
     * building a projection input that is not a pointer copy, and a run only
     * changes when a turn starts or ends — never on the stream of updates inside
     * one — so the order is kept until something actually replaces a run.
     */
    const runsOrderedOf = (entry: SessionEntry): readonly Run[] => {
        const cached = entry.runsOrdered;
        if (cached !== undefined) return cached;
        const ordered = [...entry.runs.values()].sort(runCompare);
        entry.runsOrdered = ordered;
        return ordered;
    };

    const toolCallMediaUrl = (agentId: string, toolCallId: string, index: number): string =>
        client.toolCallMediaUrl(agentId, toolCallId, index);

    /** The reactions on a session's messages, people named; the same map while nothing changed. */
    const sessionReactionsOf = (
        entry: SessionEntry,
    ): ReadonlyMap<string, readonly SessionReaction[]> => {
        const keeper = reactionsKeeper;
        const ids: string[] = [];
        const from: (readonly HappyReactionShown[])[] = [];
        if (keeper !== undefined)
            for (const id of entry.messages.keys()) {
                const shown = keeper.shown(reactionKey(entry.id, id));
                if (shown === undefined) continue;
                ids.push(id);
                from.push(shown);
            }
        const held = entry.reactionsShown;
        if (
            held !== undefined &&
            held.profiles === userProfilesRevision &&
            held.from.length === from.length &&
            held.from.every((shown, index) => shown === from[index])
        )
            return held.map;
        const missing = new Set<string>();
        const map = new Map<string, readonly SessionReaction[]>();
        ids.forEach((id, index) =>
            map.set(
                id,
                from[index]!.map((reaction) => ({
                    ...reaction,
                    reactors: reaction.reactors.map((reactor) => {
                        if (reactor.kind !== "user") return reactor;
                        if (reactor.id === currentUserId)
                            return { ...reactor, self: true as const };
                        const name = users.profiles.get(reactor.id)?.name;
                        if (name === undefined) missing.add(reactor.id);
                        return name === undefined ? reactor : { ...reactor, name };
                    }),
                })),
            ),
        );
        // A person not read yet is named once they are.
        if (missing.size > 0)
            void users
                .ensure([...missing])
                .then(() => {
                    if ([...missing].some((id) => users.profiles.has(id))) publishSession(entry);
                })
                .catch(() => undefined);
        entry.reactionsShown = { from, profiles: userProfilesRevision, map };
        return map;
    };

    const projectionOf = (entry: SessionEntry): SessionProjectionInput | undefined => {
        if (entry.agent === undefined || config === undefined) return undefined;
        return {
            agent: entry.agent,
            config,
            connection: groupsStore.getState().connection,
            endpoint,
            mediaUrl: toolCallMediaUrl,
            attachmentUrl: (agentId, attachment) => client.attachmentUrl(agentId, attachment),
            hasMore: entry.hasMore,
            ...(entry.gap === undefined ? {} : { gapAfterRunId: entry.gap.runId }),
            messages: [...entry.messages.values()],
            ...(entry.commandStatuses ? { commandStatuses: entry.commandStatuses } : {}),
            reactions: sessionReactionsOf(entry),
            ...(entry.reactionFailure === undefined
                ? {}
                : { reactionFailure: entry.reactionFailure }),
            invalidMessages: [...entry.invalidMessages.values()],
            userProfiles: users.profiles,
            currentUserId,
            intendedMode: intendedModes.get(entry.id),
            ...(entry.mode === undefined ? {} : { mode: entry.mode }),
            ...(entry.draft === undefined ? {} : { draft: entry.draft }),
            ...(entry.context === undefined ? {} : { context: entry.context }),
            ...(entry.activity === undefined ? {} : { activity: entry.activity }),
            ...(entry.processCommands
                ? { processCommands: entry.processCommands === "failed" ? "failed" : "loading" }
                : {}),
            ...(entry.question === undefined ? {} : { question: entry.question }),
            answeredQuestions: entry.answeredQuestions,
            slashCommands: entry.slashCommands,
            runs: runsOrderedOf(entry),
            runFinalContextTokens: entry.runFinalContextTokens,
            ...(entry.usage === undefined ? {} : { usage: entry.usage }),
            workspace: entry.workspace ?? workspaceOf(entry.agent.workspaceId),
        };
    };

    /**
     * Keeps a question the daemon reports answered. Its pending question is the
     * only one the agent API names, and the next one replaces it, so this is
     * what lets an answered question keep its place in the transcript.
     */
    const answeredQuestionRecord = (entry: SessionEntry): void => {
        const question = entry.question;
        if (question === undefined || question === null || question.status !== "answered") return;
        const at = entry.answeredQuestions.findIndex((known) => known.id === question.id);
        if (at < 0) entry.answeredQuestions = [...entry.answeredQuestions, question];
        else if (entry.answeredQuestions[at] !== question)
            entry.answeredQuestions = entry.answeredQuestions.map((known, index) =>
                index === at ? question : known,
            );
    };

    const publishSession = (entry: SessionEntry, force = false): void => {
        // Recorded as it happens: the next question replaces this one, so a
        // publication that skipped it would lose it.
        answeredQuestionRecord(entry);
        // The connection-wide cache still owns inactive sessions, but there is
        // nobody to consume a projected ChatStore snapshot while a session is
        // not subscribed. In particular, do not parse/project the whole
        // transcript for every token in a background run. Authoritative loads
        // pass `force` so a later acquisition sees the complete cached state.
        const unpublishedForce = sessionsUnpublished.get(entry);
        if (!force && unpublishedForce === undefined && entry.subscribers.size === 0) return;
        if (publishDeferred > 0) {
            sessionsUnpublished.set(entry, force || unpublishedForce === true);
            publishSchedule();
            return;
        }
        sessionsUnpublished.delete(entry);
        sessionPublishNow(entry, force || unpublishedForce === true);
    };

    const commandStatusReceived = ({
        payload,
        occurredAt,
    }: Extract<HappyAgentEvent, { type: "command.status" }>): void => {
        if (!Value.Check(commandStatusPayloadSchema, payload) || !Number.isSafeInteger(occurredAt))
            return;
        const entry = sessions.get(payload.agentId);
        if (!entry?.subscribers.size) return;
        const call = () => {
            const message = entry.messages.get(payload.messageId)?.message;
            if (message?.role !== "agent") return undefined;
            return message.content.find(
                (block) => block.type === "tool_call" && block.id === payload.callId,
            );
        };
        // During hydration the call may still be on its way. A known yield or exit is final.
        const held = call();
        if (payload.status !== null && held?.type === "tool_call" && held.status !== "running")
            return;
        const statuses = (entry.commandStatuses ??= new CommandStatuses());
        statuses.receive(payload, occurredAt, () => {
            const current = call();
            if (current?.type === "tool_call" && current.status === "running")
                publishDefer(() => publishSession(entry));
        });
    };

    const sessionUnpublishedFlush = (entry: SessionEntry): void => {
        const force = sessionsUnpublished.get(entry);
        if (force === undefined) return;
        sessionsUnpublished.delete(entry);
        sessionPublishNow(entry, force);
    };

    const sessionPublishNow = (entry: SessionEntry, force: boolean): void => {
        if (!force && entry.subscribers.size === 0) return;
        const projection = projectionOf(entry);
        if (projection === undefined) return;
        let session = projectSession(projection);
        const delivery = outbox?.delivery(entry.id);
        if (delivery !== undefined) session = { ...session, delivery };
        if (!entry.historyLoaded) session = { ...session, historyLoading: true };
        if (entry.snapshotReads > 0) session = { ...session, snapshotReads: entry.snapshotReads };
        if (entry.loadingMore) session = { ...session, loadingMore: true };
        if (entry.loadMoreError !== undefined) {
            session = { ...session, loadMoreError: entry.loadMoreError };
        }
        // An event that changed nothing in the transcript still rebuilds this
        // array, out of the same row objects. Handing back the previous array
        // lets every reader downstream settle it with one comparison.
        const elements = elementsReuse(entry.store.elements(), projectElements(projection));
        const deltas = entry.store.replace(elements, session);
        for (const subscriber of entry.subscribers) {
            if (subscriber.closed) continue;
            subscriber.onChange(elements, session);
            for (const delta of deltas) subscriber.onDelta?.(delta);
        }
        genUiActionsToldUpdate(entry.id, entry.subscribers.size > 0 ? elements : []);
    };

    /** Ownership is scoped to this authenticated connection, never the host's account. */
    const viewerIdentityUpdate = (profile: Profile): void => {
        const next = profile.userId ?? undefined;
        // Whether there is a viewer user at all decides whether this is a team,
        // and so whether task rows show an owner.
        const taskOwnersChanged = next !== currentUserId;
        if (next !== currentUserId) {
            if (outbox) cloudOutboxStop();
            const previous = currentUserId;
            currentUserId = next;
            const affected = new Set<SessionEntry>();
            for (const id of [previous, next]) {
                if (id === undefined) continue;
                for (const entry of userSessions.get(id) ?? []) affected.add(entry);
            }
            for (const entry of affected) {
                if (!entry.hydrating) publishSession(entry, true);
            }
        }
        if (taskOwnersChanged && config !== undefined && groupsStore.getState().tasks.length > 0)
            publishGroups();
    };

    const reloadViewerProfile = (): Promise<void> => {
        if (viewerProfileLoading !== undefined) return viewerProfileLoading;
        const loading = happyAgentSyncRead(
            rootController.signal,
            () => client.getProfile({ signal: deadlineSignal(SNAPSHOT_RESPONSE_TIMEOUT_MS) }),
            (error) =>
                reportDebug({
                    detail: errorDetail(error),
                    level: "warning",
                    message: "Current user profile read failed; retrying",
                    source: "sync",
                }),
        )
            .then(({ profile }) => {
                if (!closed) {
                    const changed = happyCloud && currentUserId !== profile.userId;
                    viewerIdentityUpdate(profile);
                    if (changed) retryUpdates();
                }
            })
            .finally(() => {
                if (viewerProfileLoading === loading) viewerProfileLoading = undefined;
            });
        viewerProfileLoading = loading;
        return loading;
    };

    /** Preserve the context measurement that belongs to a concrete settled run. */
    const captureRunFinalContext = (entry: SessionEntry, run: Run): void => {
        const contextTokens = entry.context?.contextTokens;
        if (
            run.status === "running" ||
            contextTokens === undefined ||
            !Number.isFinite(contextTokens)
        )
            return;
        entry.runFinalContextTokens.set(run.id, Math.max(0, Math.round(contextTokens)));
    };

    /** A context update after the terminal event still belongs to the newest idle run. */
    const captureLatestIdleRunFinalContext = (entry: SessionEntry): void => {
        const runs = runsOrderedOf(entry);
        if (runs.some((run) => run.status === "running")) return;
        const latest = runs.at(-1);
        if (latest !== undefined) captureRunFinalContext(entry, latest);
    };

    let cloudHello = false;
    let cloudConnectedOnce = false;
    let cloudLostAt: number | undefined;
    let cloudHelloTimer: ReturnType<typeof setTimeout> | undefined;
    // Wait for one retry after a gap. A persistent failure belongs to that chat alone.
    const cloudChatStale = new Map<string, "retrying" | "isolated">();
    const cloudHomeStale = new Set<string>();
    const cloudHomeFailed = (key: string) => {
        if (!happyCloud || closed) return;
        if (!cloudHomeStale.size)
            options.cloudNetworkEvent?.({ type: "syncFailed", surface: "home" });
        cloudHomeStale.add(key);
        if (config) publishConnection("reconnecting");
    };
    const cloudReady = () => {
        if (!cloudHello || closed || !happyCloud || cloudHomeStale.size) return;
        // The account is usable for delivery. Only an agent missing its own
        // refresh waits. Online still waits for the open chats after a gap.
        outbox?.onlineSet(admitting);
        for (const entry of sessions.values())
            if (
                entry.subscribers.size &&
                (entry.reconcileRequired || cloudChatStale.has(entry.id)) &&
                cloudChatStale.get(entry.id) !== "isolated"
            )
                return;
        if (groupsStore.getState().connection === "live") return;
        publishConnection("live");
        heldWritesFlush();
        environmentReport();
        cloudConnectedOnce = true;
        if (taskAccessGapped) {
            taskAccessGapped = false;
            taskAccessDoubt();
        }
        if (cloudLostAt !== undefined) {
            options.cloudNetworkEvent?.({
                type: "recoveryCompleted",
                durationMs: Math.max(0, now() - cloudLostAt),
            });
            cloudLostAt = undefined;
        }
    };
    const publishConnection = (next: GroupsState["connection"]): void => {
        const previous = groupsStore.getState().connection;
        if (previous === next) return;
        if (happyCloud && cloudConnectedOnce && next === "reconnecting") cloudLostAt ??= now();
        groupsStore.setState({ connection: next });
        outbox?.onlineSet(next === "live" && admitting);
        reportDebug({
            detail: debugDetail({ previous, next }),
            level: next === "reconnecting" ? "warning" : "info",
            message: `Connection state changed: ${previous} → ${next}`,
            source: "connection",
        });
        publishGroups([{ type: "groups_state_changed", state: groupState() }]);
        for (const entry of sessions.values()) {
            if (next !== "live") entry.commandStatuses?.clear();
            publishSession(entry);
        }
    };

    /**
     * Records whether the daemon answering admits new work, and tells the
     * window when that changes: it is what says the agent is restarting, from
     * the drain until a replacement process admits work again.
     */
    const admittingSet = (
        next: boolean,
        reported?: DaemonDrain | null,
        reporter?: string,
    ): void => {
        // The drain is sticky and the daemon names it once. A report that does
        // not carry it, such as a refused write, keeps what was already said.
        // Only the managed feed names the process; a health read keeps the
        // name already given to the same drain, and never guesses one.
        const nextDrain: HappyAgentDrain | undefined = next
            ? undefined
            : !reported
              ? drain
              : reporter !== undefined
                ? drainTag(reported, reporter)
                : drain !== undefined && drainSame(drain, reported)
                  ? drain
                  : reported;
        if (nextDrain !== undefined && !drainSame(drain, nextDrain)) drainEpoch += 1;
        if (
            admitting === next &&
            drainSame(drain, nextDrain) &&
            drain?.daemonId === nextDrain?.daemonId
        )
            return;
        const changed = admitting !== next;
        admitting = next;
        outbox?.onlineSet(next && groupsStore.getState().connection === "live");
        drain = nextDrain;
        if (!changed) {
            publishGroups([{ type: "groups_state_changed", state: groupState() }]);
            return;
        }
        reportDebug({
            detail: debugDetail({ admitting: next, ...(nextDrain ? { drain: nextDrain } : {}) }),
            level: "info",
            message: next
                ? "Happy Agent admits new work"
                : "Happy Agent stopped admitting new work",
            source: "connection",
        });
        publishGroups([{ type: "groups_state_changed", state: groupState() }]);
    };

    /*
     * Where every agent of the catalog lives. A streaming agent is versioned once per token,
     * and each version is looked up and stored everywhere it is held; walking every tree of
     * the catalog for that would make one token cost the whole catalog. The index follows
     * the catalog's owners as they are replaced, walking again only the ones that changed.
     */
    let agentIndex: AgentCatalogIndex | undefined;
    const agentIndexCurrent = (): AgentCatalogIndex => {
        const { bots, tasks, workspaces, projects } = groupsStore.getState();
        agentIndex = agentCatalogIndexed(agentIndex, { bots, tasks, workspaces, projects });
        return agentIndex;
    };

    const workspaceOf = (workspaceId: string): Workspace | undefined => {
        const index = agentIndexCurrent();
        const at = index.workspaceAt.get(workspaceId);
        return at === undefined ? undefined : index.catalog.workspaces[at];
    };

    const botOf = (botId: string): Bot | undefined => {
        const index = agentIndexCurrent();
        const at = index.botAt.get(botId);
        return at === undefined ? undefined : index.catalog.bots[at];
    };

    const taskOf = (taskId: string): Task | undefined => {
        const index = agentIndexCurrent();
        const at = index.taskAt.get(taskId);
        return at === undefined ? undefined : index.catalog.tasks[at];
    };

    /**
     * On Happy Cloud, `agent` named by the bot or task that owns its root agent, or by that root
     * agent while no owner is held; the owner's arrival names its whole tree again.
     */
    const agentOwned = (agent: Agent): Agent => {
        if (!happyCloud) return agent;
        const root = agentRootId(agent);
        const index = agentIndexCurrent();
        const rank = index.found.get(root)?.rank;
        const { bots, tasks } = index.catalog;
        const owner =
            rank === undefined
                ? undefined
                : rank < bots.length
                  ? bots[rank]
                  : rank < bots.length + tasks.length
                    ? tasks[rank - bots.length]
                    : undefined;
        return agentOwnerNamed(agent, owner?.agent.id === root ? owner.id : root);
    };
    /** On Happy Cloud, the bot and its tree named by its own ID. */
    const botOwned = (bot: Bot): Bot => (happyCloud ? botOwnerNamed(bot) : bot);
    /** On Happy Cloud, the task and its tree named by its own ID. */
    const taskOwned = (task: Task): Task => (happyCloud ? taskOwnerNamed(task) : task);

    const agentOf = (agentId: string): Agent | undefined => {
        const held = agentIndexCurrent().found.get(agentId);
        if (held !== undefined) return held.agent;
        const materialized = sessions.get(agentId)?.agent;
        if (materialized !== undefined) return materialized;
        for (const entry of sessions.values()) {
            const agent = entry.activity?.subagents.find((candidate) => candidate.id === agentId);
            if (agent !== undefined) return agent;
        }
        return undefined;
    };

    const shouldAdoptVersion = (
        current: { id: string; version: string } | undefined,
        updated: { id: string; version: string },
    ): boolean =>
        current === undefined ||
        current.version === current.id ||
        current.version.localeCompare(updated.version) <= 0;

    const replaceAgent = (agent: Agent): void => {
        announceAgent(storeAgent(agentOwned(agent)));
        publishGroups();
    };

    /** Each repository's name and photo as the `repository.updated` events followed left them. */
    const repositoriesShown = new Map<string, RepositoryShown>();

    /** `agent`, a copy carried by something else, no older than what this connection holds. */
    const agentCarriedNewest = (agent: Agent): Agent =>
        agentScopeNewest(agentNewest(agent, agentOf), repositoriesShown);

    /** Shows a repository's new name or photo on every agent scoped to it that is older. */
    const repositoryUpdated = (payload: unknown): void => {
        const folded = repositoryShownFold(repositoriesShown, payload);
        if (folded === undefined) return;
        repositoriesShown.set(folded.repositoryId, folded.shown);
        const scoped = [...agentIndexCurrent().found.values()]
            .map(({ agent }) => agent)
            .filter((agent) => agentScopeRepositoryId(agent) === folded.repositoryId);
        let changed = false;
        for (const agent of scoped) {
            const current = agentOf(agent.id) ?? agent;
            if (agentScopeNewest(current, repositoriesShown) === current) continue;
            storeAgent(current);
            changed = true;
        }
        if (changed) publishGroups();
    };

    /**
     * Keeps one agent version everywhere this connection holds it, without telling anyone, and
     * returns it. Its subtasks keep whichever copy of each is newer, the one it carries or the
     * one already held, since its own version does not cover theirs.
     */
    const storeAgent = (carried: Agent): Agent => {
        const agent = agentScopeNewest(agentSubtasksNewest(carried, agentOf), repositoriesShown);
        const index = agentIndexCurrent();
        const held = index.catalog;
        const tracked =
            groupsTracked !== undefined &&
            groupsTracked.projects === held.projects &&
            groupsTracked.workspaces === held.workspaces;
        const stored = agentCatalogStore(index, agent, tracked ? groupsDirtyMark : undefined);
        if (stored !== held) groupsStore.setState({ ...stored });
        // Agent storage replaces only workspace trees, not the context bot/task rows read.
        if (ownedGroupsTracked?.workspaces === held.workspaces)
            ownedGroupsTracked = { ...ownedGroupsTracked, workspaces: stored.workspaces };
        if (tracked && groupsTracked !== undefined)
            groupsTracked = {
                ...groupsTracked,
                projects: stored.projects,
                workspaces: stored.workspaces,
            };
        // A loading session keeps the agent it showed: the status belongs with the turns it
        // describes, which wait for the snapshot. The load hands over the newest version.
        const entry = sessions.get(agent.id);
        if (entry !== undefined && !entry.hydrating) {
            entry.agent = agent;
            entry.workspace = workspaceOf(agent.workspaceId);
        }
        gitWatchReach(agent);
        return agent;
    };

    /**
     * Puts one held owner's new record in its place, moving the agent index with it and telling
     * the group journal which project it reached, so a record that keeps the project and
     * worktree lists as they were costs its own group rather than the catalog. One that lists,
     * unlists, moves or reorders a group leaves the next publish to project everything.
     * `false` when no such owner is held, and nothing was stored.
     */
    const ownerUpdate = <Kind extends keyof AgentCatalogOwners>(
        kind: Kind,
        id: string,
        update: (current: AgentCatalogOwners[Kind]) => AgentCatalogOwners[Kind],
    ): boolean => {
        const index = agentIndexCurrent();
        const held = index.catalog;
        const tracked =
            groupsTracked !== undefined &&
            groupsTracked.projects === held.projects &&
            groupsTracked.workspaces === held.workspaces;
        const updated = agentCatalogOwnerUpdate(index, kind, id, update);
        if (updated === undefined) return false;
        if (updated.catalog === held) return true;
        groupsStore.setState({ ...updated.catalog });
        const { previous, next } = updated as {
            readonly previous: AgentCatalogOwners[keyof AgentCatalogOwners];
            readonly next: AgentCatalogOwners[keyof AgentCatalogOwners];
        };
        if (
            kind === "workspace" &&
            ownedGroupsTracked?.workspaces === held.workspaces &&
            workspaceSessionContextSame(previous as Workspace, next as Workspace)
        )
            ownedGroupsTracked = {
                ...ownedGroupsTracked,
                workspaces: updated.catalog.workspaces,
            };
        if (!tracked || groupsTracked === undefined) return true;
        if (kind === "workspace") {
            const before = previous as Workspace;
            const after = next as Workspace;
            if (!workspaceShapeSame(before, after)) {
                groupsTracked = undefined;
                return true;
            }
            if (after.projectId !== null) groupsDirtyMark(after.projectId);
        } else if (kind === "project") {
            if (!projectShapeSame(previous as Project, next as Project)) {
                groupsTracked = undefined;
                return true;
            }
            groupsDirtyMark(id);
        }
        groupsTracked = {
            ...groupsTracked,
            projects: updated.catalog.projects,
            workspaces: updated.catalog.workspaces,
        };
        return true;
    };

    /** Stores a scan's facts on the workspace and, for a project's root, on the project too. */
    const gitFactsStore = (workspaceId: string, facts: Workspace["git"]): void => {
        // A project's root workspace shares its id, so both records carry the facts.
        ownerUpdate("workspace", workspaceId, (workspace) => ({ ...workspace, git: facts }));
        ownerUpdate("project", workspaceId, (project) => ({ ...project, git: facts }));
    };

    /**
     * The chat's turn comes from its runs, which only `run.*` events and a session read move;
     * the sidebar's comes from the agent. When the agent is idle and the session still holds a
     * running turn, that turn's `run.finished` never reached this connection, and nothing else
     * would ever end it: the chat would say "Working" and offer a Stop that stops nothing. After
     * a moment, so a `run.finished` still in flight lands first, the session is read again.
     */
    const runSettleReconcile = (entry: SessionEntry): void => {
        const agent = entry.agent;
        if (agent === undefined || agent.status !== "idle") return;
        // A load lays its own snapshot and the events behind it down together, and checks again
        // when it is done.
        if (entry.hydrating || entry.loading !== undefined || !entry.historyLoaded) return;
        if (!runsOrderedOf(entry).some((run) => run.status === "running")) return;
        if (entry.runSettleVersion === agent.version) return;
        entry.runSettleVersion = agent.version;
        background(
            wait(RUN_SETTLE_REREAD_MS, rootController.signal)
                .then(() => {
                    if (closed || rootController.signal.aborted || sessions.get(entry.id) !== entry)
                        return;
                    if (entry.agent?.version !== agent.version || entry.agent.status !== "idle")
                        return;
                    if (!runsOrderedOf(entry).some((run) => run.status === "running")) return;
                    if (entry.subscribers.size === 0) entry.reconcileRequired = true;
                    else background(requestSessionLoad(entry));
                })
                .catch(() => undefined),
        );
    };

    /** Publishes the stored agent to its own session and to every parent that lists it. */
    const announceAgent = (agent: Agent): void => {
        const entry = sessions.get(agent.id);
        if (entry !== undefined) {
            publishSession(entry);
            runSettleReconcile(entry);
        }
        // Activity is a one-time snapshot followed by the same versioned agent
        // events as the catalog. Keep parent views current from that stream
        // instead of re-reading the entire activity endpoint after child work.
        for (const parent of sessions.values()) {
            const activity = parent.activity;
            if (activity === undefined) continue;
            const previous = activity.subagents.find((candidate) => candidate.id === agent.id);
            if (previous === undefined && agent.parentAgentId !== parent.id) continue;
            // An agent event does not carry the activity's token total, so the one
            // already known stays; a child that has just finished is read again for
            // the total its last run recorded. The field is additive over published
            // client 0.0.98, hence the reads through `unknown`.
            const known = (previous as { totalTokens?: unknown } | undefined)?.totalTokens;
            setActivity(parent, {
                ...activity,
                subagents: [
                    ...replaceResource(
                        activity.subagents,
                        typeof known === "number" ? { ...agent, totalTokens: known } : agent,
                    ),
                ],
            });
            publishSession(parent);
            if (previous !== undefined && previous.status !== "idle" && agent.status === "idle")
                recoverActivity(parent);
        }
    };

    /**
     * Agents stored since their last publication with nothing changed but `updatedAt`.
     *
     * While a provider streams, the daemon versions the agent once per delta and the only
     * field that moves is its timestamp. Each such version is stored at once, so the version
     * chain and every read stay exact, and the session itself, when someone has it open, shows
     * it at once. Announcing it to the catalog would re-project and re-render every session row,
     * so the catalog and parents hear of it together, at most once a second; any other change
     * to the agent announces it everywhere immediately.
     */
    const quietAgentIds = new Set<string>();
    let quietPublishTimer: ReturnType<typeof setTimeout> | undefined;

    const quietAgentStore = (agent: Agent): void => {
        storeAgent(agent);
        const entry = sessions.get(agent.id);
        if (entry !== undefined) publishSession(entry);
        quietAgentIds.add(agent.id);
        quietPublishTimer ??= setTimeout(quietAgentsPublish, QUIET_AGENT_PUBLISH_MS);
    };

    const quietAgentsPublish = (): void => {
        quietPublishTimer = undefined;
        if (closed) return;
        const ids = [...quietAgentIds];
        quietAgentIds.clear();
        for (const id of ids) {
            const agent = agentOf(id);
            if (agent !== undefined) announceAgent(agent);
        }
        if (ids.length > 0) publishGroups();
    };

    const adoptAgent = (agent: Agent): boolean => {
        if (!shouldAdoptVersion(agentOf(agent.id), agent)) return false;
        replaceAgent(agent);
        return true;
    };

    /**
     * The stamp for an edit made over `previous`. The host keeps whichever save
     * is stamped later, and the draft it holds may have been stamped by another
     * device whose clock runs ahead of this one; an edit stamped by this clock
     * alone would be refused as stale and the stored text handed back over what
     * was just typed. So an edit is always stamped after the draft it replaces.
     */
    const draftStampAfter = (previous: AgentDraftSnapshot, at: number): number =>
        Math.max(at, (previous.updatedAt ?? 0) + 1);

    const replaceDraft = (agentId: string, draft: AgentDraftSnapshot): void => {
        const previous = agentDrafts.get(agentId);
        agentDrafts.set(agentId, draft);
        const entry = sessions.get(agentId);
        if (entry !== undefined) {
            entry.draft = draft;
            publishSession(entry);
        }
        // A row shows the mode a draft picks at once. The start of its text
        // follows a second after typing pauses, even for the first character,
        // or at once when it empties,
        // so typing does not redraw every list on each keystroke.
        if (
            config !== undefined &&
            deepEqual(
                modeOf(config, previous, agentModes.get(agentId)),
                modeOf(config, draft, agentModes.get(agentId)),
            )
        ) {
            const preview = draftPreviewOf(draft);
            if (preview === draftPreviewOf(previous)) return;
            if (preview === undefined) draftPreviewPublish();
            else draftPreviewSchedule();
            return;
        }
        publishGroups();
    };

    let draftPreviewTimer: ReturnType<typeof setTimeout> | undefined;
    const draftPreviewPublish = (): void => {
        clearTimeout(draftPreviewTimer);
        draftPreviewTimer = undefined;
        if (!rootController.signal.aborted) publishGroups();
    };
    const draftPreviewSchedule = (): void => {
        clearTimeout(draftPreviewTimer);
        draftPreviewTimer = setTimeout(draftPreviewPublish, DRAFT_PREVIEW_PUBLISH_MS);
    };
    rootController.signal.addEventListener("abort", () => clearTimeout(draftPreviewTimer));

    const adoptDraft = (agentId: string, draft: AgentDraftSnapshot): boolean => {
        const current = agentDrafts.get(agentId);
        if (
            current?.updatedAt !== null &&
            current?.updatedAt !== undefined &&
            (draft.updatedAt === null || draft.updatedAt < current.updatedAt)
        ) {
            return false;
        }
        if (cloudDrafts && draft.updatedAt !== null && draftRevisions.has(agentId))
            background(cloudDrafts.clear(agentId, draft.updatedAt));
        const pending = pendingDraftSaves.get(agentId);
        if (
            pending !== undefined &&
            draft.updatedAt !== null &&
            draft.updatedAt >= pending.updatedAt
        ) {
            draftSaveCancel(agentId);
            if (draftRevisions.get(agentId) === pending.revision) draftRevisions.delete(agentId);
        }
        const held = heldDraftSaves.get(agentId);
        if (held !== undefined && draft.updatedAt !== null && draft.updatedAt >= held.updatedAt) {
            draftRetryCancel(agentId);
            heldDraftSaves.delete(agentId);
            if (draftRevisions.get(agentId) === held.revision) draftRevisions.delete(agentId);
        }
        const unhydrated = unhydratedDraftSaves.get(agentId);
        if (
            unhydrated !== undefined &&
            draft.updatedAt !== null &&
            draft.updatedAt >= unhydrated.updatedAt
        ) {
            unhydratedDraftSaves.delete(agentId);
            if (draftRevisions.get(agentId) === unhydrated.revision) draftRevisions.delete(agentId);
        }
        unhydratedDraftModes.delete(agentId);
        replaceDraft(agentId, draft);
        const entry = sessions.get(agentId);
        if (entry !== undefined) settleSessionIfIdle(entry);
        return true;
    };

    /**
     * `owner`, read whole or answered by a request, with none of its agents older than held: an
     * agent's own events do not wait for the request that carries a copy of it.
     */
    const ownerAgentsNewest = <T extends { readonly agents: Agent[] }>(owner: T): T => ({
        ...owner,
        agents: owner.agents.map(agentCarriedNewest),
    });

    const adoptProject = (received: Project, deltas: readonly GroupDelta[] = []): boolean => {
        const current = groupsStore
            .getState()
            .projects.find((candidate) => candidate.id === received.id);
        if (!shouldAdoptVersion(current, received)) return false;
        const project = ownerAgentsNewest(received);
        if (!ownerUpdate("project", project.id, (held) => ownerResourceMerge(held, project)))
            groupsStore.setState((state) => ({
                projects: ownerResourceReplace(state.projects, project),
            }));
        publishGroups(deltas);
        return true;
    };

    const adoptWorkspace = (received: Workspace, deltas: readonly GroupDelta[] = []): boolean => {
        if (!shouldAdoptVersion(workspaceOf(received.id), received)) return false;
        const workspace = ownerAgentsNewest(received);
        if (!ownerUpdate("workspace", workspace.id, (held) => ownerResourceMerge(held, workspace)))
            groupsStore.setState((state) => ({
                workspaces: ownerResourceReplace(state.workspaces, workspace),
            }));
        publishGroups(deltas);
        return true;
    };

    /** Adopts a bot read whole or answered by a request, neither it nor its agent older than held. */
    const adoptBot = (received: Bot): void => {
        const held = botOf(received.id);
        if (!shouldAdoptVersion(held, received)) return;
        const bot = botOwned({ ...received, agent: agentCarriedNewest(received.agent) });
        groupsStore.setState((state) => ({ bots: replaceResource(state.bots, bot) }));
        publishGroups();
    };

    // A compact snapshot can reuse commands already read. Conversely a slow
    // activity response can fill the commands without replacing newer activity.
    const commandsFilled = (
        activity: AgentActivityResponse,
        source?: AgentActivityResponse,
    ): AgentActivityResponse => {
        if (!source || !activity.processes.some((process) => process.commandOmitted))
            return activity;
        const records = new Map(source.processes.map((process) => [process.id, process]));
        return {
            ...activity,
            processes: activity.processes.map((process) => {
                if (!process.commandOmitted || process.status !== "exited") return process;
                const full = records.get(process.id);
                if (
                    !full ||
                    full.commandOmitted ||
                    full.status !== "exited" ||
                    full.agentId !== process.agentId ||
                    full.version !== process.version
                )
                    return process;
                return { ...process, command: full.command, commandOmitted: false };
            }),
        };
    };

    const setActivity = (entry: SessionEntry, activity: AgentActivityResponse): void => {
        for (const [processId, agentId] of processOwners) {
            if (agentId === entry.id) processOwners.delete(processId);
        }
        for (const process of activity.processes) {
            if (process.status === "running") processOwners.set(process.id, entry.id);
        }
        entry.activity = activity;
        entry.activityRevision += 1;
    };

    /**
     * Releases transient mutation bookkeeping while retaining the hydrated
     * session itself. One Happy Agent-wide managed update feed keeps that cached entry
     * current, so closing and reopening a view never needs another bootstrap
     * read.
     */
    const settleSessionIfIdle = (entry: SessionEntry): void => {
        if (
            !closed &&
            !rootController.signal.aborted &&
            entry.subscribers.size === 0 &&
            entry.loading === undefined
        ) {
            // Flushing on view close sends the default mode, matching base behavior.
            if (unhydratedDraftModes.has(entry.id)) draftSaveFlush(entry.id);
            unhydratedDraftSaveFlush(entry.id);
        }
        if (
            entry.subscribers.size > 0 ||
            entry.loading !== undefined ||
            entry.questionRecovery !== undefined ||
            (sessionMutationCounts.get(entry.id) ?? 0) > 0 ||
            pendingDraftSaves.has(entry.id) ||
            heldDraftSaves.has(entry.id) ||
            unhydratedDraftSaves.has(entry.id)
        ) {
            return;
        }
        if (sessions.get(entry.id) !== entry) return;
        draftRevisions.delete(entry.id);
        const intended = intendedModes.get(entry.id);
        const agent = agentOf(entry.id);
        if (
            intended !== undefined &&
            agent !== undefined &&
            config !== undefined &&
            modesEqual(
                modeOf(config, agentDrafts.get(entry.id), agentModes.get(entry.id)),
                intended,
            )
        ) {
            intendedModes.delete(entry.id);
        }
    };

    /**
     * Question and process updates name no session, so they wait while a session someone reads
     * is loading. One loading with nobody reading it, read ahead or prefetched, holds no one
     * else's updates back; it reconciles once it lands instead.
     */
    const broadcastHeld = (): boolean =>
        [...sessions.values()].some((entry) => entry.hydrating && entry.subscribers.size > 0);

    const drainHydrationBroadcastEvents = (): void => {
        if (broadcastHeld()) return;
        eventsReplay(hydrationBroadcastEvents.splice(0), applyEvent);
    };

    /** An event that cannot be applied costs a full reread, never the events held behind it. */
    const eventsReplay = (
        events: readonly HappyAgentEvent[],
        apply: (event: HappyAgentEvent) => void,
    ): void => {
        for (const event of events) {
            try {
                apply(event);
            } catch {
                daemonVerify = true;
                updatesAttemptController?.abort();
            }
        }
    };

    const rememberEvent = (event: HappyAgentEvent): void => {
        const receivedAt = now();
        recentEvents.push({ event, receivedAt });
        const cutoff = receivedAt - RECENT_EVENT_RETENTION_MS;
        for (;;) {
            const oldest = recentEvents[recentEventsStart];
            if (oldest === undefined || oldest.receivedAt >= cutoff) break;
            recentEvents[recentEventsStart] = undefined;
            recentEventsStart += 1;
        }
        if (recentEventsStart > 0 && recentEventsStart * 2 >= recentEvents.length) {
            recentEvents = recentEvents.slice(recentEventsStart);
            recentEventsStart = 0;
        }
    };

    const eventsForSessionAfter = (
        entry: SessionEntry,
        after: string,
        buffered: readonly HappyAgentEvent[],
    ): HappyAgentEvent[] => {
        const events = new Map<string, HappyAgentEvent>();
        if (resyncTask === undefined) {
            for (let at = recentEventsStart; at < recentEvents.length; at += 1) {
                // Only the expired prefix has cleared slots; the live suffix is contiguous.
                const candidate = recentEvents[at]!;
                const event = candidate.event;
                if (event.cursor.localeCompare(after) > 0 && agentIdOfEvent(event) === entry.id) {
                    events.set(event.cursor, event);
                }
            }
        }
        // A connection-wide resync replays the journal it buffered itself.
        // Replaying the rolling window here as well would apply the same
        // non-idempotent message delta twice.
        // A hydration can outlive the rolling window. Its direct buffer keeps
        // every event needed by that in-flight read until the snapshot lands.
        for (const event of buffered) {
            if (event.cursor.localeCompare(after) > 0) events.set(event.cursor, event);
        }
        return [...events.values()].sort((left, right) => left.cursor.localeCompare(right.cursor));
    };

    const scheduleSessionLoadRetry = (entry: SessionEntry, error: unknown): void => {
        if (
            closed ||
            rootController.signal.aborted ||
            entry.loadCompletedRevision >= entry.loadRequestedRevision ||
            entry.subscribers.size === 0 ||
            entry.loadRetry !== undefined
        ) {
            return;
        }
        const delayMs = entry.loadRetryMs;
        entry.loadRetryMs = Math.min(delayMs * 2, MAXIMUM_RECONNECT_MS);
        reportDebug({
            detail: debugDetail({
                delayMs,
                error: errorDetail(error),
                sessionId: entry.id,
            }),
            level: "warning",
            message: "Session history load failed; retrying",
            source: "sync",
        });
        const retry: Promise<void> = wait(delayMs, rootController.signal)
            .then(() => {
                if (entry.loadRetry === retry) entry.loadRetry = undefined;
                if (
                    closed ||
                    rootController.signal.aborted ||
                    entry.loadCompletedRevision >= entry.loadRequestedRevision ||
                    entry.subscribers.size === 0 ||
                    sessions.get(entry.id) !== entry
                ) {
                    return;
                }
                void loadSession(entry);
            })
            .catch(() => undefined);
        entry.loadRetry = retry;
    };

    const reconcileUnhydratedDraftMode = (agentId: string, mode: MessageMode): void => {
        const current = agentDrafts.get(agentId);
        if (current === undefined) return;
        const reconciled: AgentDraftSnapshot = {
            value: current.value === null ? null : { ...mode, text: current.value.text },
            updatedAt: current.updatedAt,
        };
        const pending = pendingDraftSaves.get(agentId);
        if (pending !== undefined) {
            pendingDraftSaves.set(agentId, { ...pending, draft: reconciled });
        }
        const held = heldDraftSaves.get(agentId);
        if (held !== undefined) {
            heldDraftSaves.set(agentId, { ...held, draft: reconciled });
        }
        const unhydrated = unhydratedDraftSaves.get(agentId);
        if (unhydrated !== undefined) {
            unhydratedDraftSaves.set(agentId, { ...unhydrated, draft: reconciled });
        }
        replaceDraft(agentId, reconciled);
    };

    const reconcileSwitchedDraftMode = (agentId: string, mode: MessageMode): void => {
        const current = agentDrafts.get(agentId);
        if (current === undefined) return;
        if (
            pendingDraftSaves.has(agentId) ||
            heldDraftSaves.has(agentId) ||
            unhydratedDraftSaves.has(agentId) ||
            unhydratedDraftModes.has(agentId) ||
            current.value === null
        ) {
            reconcileUnhydratedDraftMode(agentId, mode);
            return;
        }
        if (modesEqual(current.value, mode)) return;
        const updatedAt = Math.max(now(), current.updatedAt ?? 0);
        const reconciled: AgentDraftSnapshot = {
            value: { ...mode, text: current.value.text },
            updatedAt,
        };
        const revision = (draftRevisions.get(agentId) ?? 0) + 1;
        draftRevisions.set(agentId, revision);
        replaceDraft(agentId, reconciled);
        draftSave(agentId, {
            draft: reconciled,
            mutationId: nextId(),
            previousDraft: current,
            revision,
            updatedAt,
        });
    };

    const unhydratedDraftSaveFlush = (sessionId: string): void => {
        const held = unhydratedDraftSaves.get(sessionId);
        if (held === undefined) return;
        unhydratedDraftSaves.delete(sessionId);
        if (pendingDraftSaves.has(sessionId)) return;
        draftSave(sessionId, held);
    };

    const reconcileLoadedSelection = (
        entry: SessionEntry,
        draftRevision: number | undefined,
        modeRevision: number | undefined,
        bootstrapDraft: AgentDraftSnapshot,
        storedMode: MessageMode | null,
    ): void => {
        if (
            modeRevisions.get(entry.id) === modeRevision ||
            (storedMode !== null && agentModes.get(entry.id) == null)
        ) {
            modeRevisions.set(entry.id, (modeRevisions.get(entry.id) ?? 0) + 1);
            agentModes.set(entry.id, storedMode);
            entry.mode = storedMode;
        }
        const effectiveMode = agentModes.get(entry.id) ?? null;
        if (unhydratedDraftModes.has(entry.id) && !intendedModes.has(entry.id)) {
            unhydratedDraftModes.delete(entry.id);
            const current = agentDrafts.get(entry.id);
            if (
                current?.updatedAt !== null &&
                current?.updatedAt !== undefined &&
                (bootstrapDraft.updatedAt === null || bootstrapDraft.updatedAt < current.updatedAt)
            ) {
                const reconciledMode =
                    config !== undefined
                        ? modeOf(config, bootstrapDraft, effectiveMode)
                        : bootstrapDraft.value !== null
                          ? {
                                effort: bootstrapDraft.value.effort,
                                modelId: bootstrapDraft.value.modelId,
                                permissionMode: bootstrapDraft.value.permissionMode,
                                providerId: bootstrapDraft.value.providerId,
                                serviceTier: bootstrapDraft.value.serviceTier,
                            }
                          : effectiveMode;
                if (reconciledMode !== null) {
                    reconcileUnhydratedDraftMode(entry.id, reconciledMode);
                }
                unhydratedDraftSaveFlush(entry.id);
            } else {
                unhydratedDraftSaves.delete(entry.id);
                adoptDraft(entry.id, bootstrapDraft);
            }
        } else if (draftRevisions.get(entry.id) === draftRevision && !intendedModes.has(entry.id)) {
            unhydratedDraftSaves.delete(entry.id);
            adoptDraft(entry.id, bootstrapDraft);
        }
        entry.draft = agentDrafts.get(entry.id);
    };

    /**
     * What a session read again keeps of the history its reader already paged back through. A
     * read brings only the newest page, and a page is counted in messages, so one long turn can
     * be all of it: everything older on screen would otherwise go, and a reader at a working
     * session would watch its transcript empty whenever a missed delta or a journal gap sent it
     * back to the server. The finished runs older than the page are kept when the page joins
     * them — its oldest run is one already held. One that does not reach back that far leaves a
     * hole between it and them, so then nothing older is kept and the reader pages back again.
     * A run whose stream skipped text is not trusted, nor anything older than it.
     */
    /** The messages held for each run of a session. */
    const heldMessagesByRun = (entry: SessionEntry): Map<string, Message[]> => {
        const messagesByRun = new Map<string, Message[]>();
        for (const { message, runId } of entry.messages.values()) {
            if (runId === null) continue;
            const messages = messagesByRun.get(runId);
            if (messages === undefined) messagesByRun.set(runId, [message]);
            else messages.push(message);
        }
        return messagesByRun;
    };

    /**
     * The window read around a message that a reader is parked in, before its hole, kept across a
     * reload of the session's newest history so the reader stays where they are.
     */
    const anchoredRunsKept = (entry: SessionEntry): (Run & { messages: Message[] })[] => {
        const gap = entry.gap;
        if (gap === undefined || entry.subscribers.size === 0) return [];
        const tailStart = entry.runs.get(gap.tailRunId)?.startedAt;
        if (tailStart === undefined) return [];
        const messagesByRun = heldMessagesByRun(entry);
        return runsOrderedOf(entry)
            .filter((run) => run.startedAt < tailStart)
            .map((run) => ({ ...run, messages: messagesByRun.get(run.id) ?? [] }));
    };

    /**
     * A page read apart from the session's snapshot, no older than what is held. The feed moved
     * on while the page was out, so the runs and messages held win, a message deleted since
     * stays gone, and the page adds only what is missing. A run the page saw finish and the feed
     * did not is the page's.
     */
    const pageUnderHeld = (
        entry: SessionEntry,
        page: readonly (Run & { messages: Message[] })[],
    ): (Run & { messages: Message[] })[] => {
        const messagesByRun = heldMessagesByRun(entry);
        return page.map((run) => {
            const read = run.messages.filter(
                (message) => entry.messageStreams.get(message.id)?.status !== "deleted",
            );
            const held = entry.runs.get(run.id);
            if (held === undefined || (held.status === "running" && run.status !== "running"))
                return { ...run, messages: read };
            const known = new Map(
                (messagesByRun.get(run.id) ?? []).map((message) => [message.id, message]),
            );
            const messages = read.map((message) => {
                const current = known.get(message.id);
                known.delete(message.id);
                return current ?? message;
            });
            return { ...held, messages: [...messages, ...known.values()] };
        });
    };

    const olderRunsKept = (
        entry: SessionEntry,
        page: readonly Run[],
    ): { runs: (Run & { messages: Message[] })[]; hasMore: boolean } | undefined => {
        const oldest = [...page].sort(runCompare)[0];
        if (oldest === undefined || !entry.runs.has(oldest.id)) return undefined;
        const held = runsOrderedOf(entry);
        const messagesByRun = heldMessagesByRun(entry);
        const runs: (Run & { messages: Message[] })[] = [];
        for (let index = held.findIndex((run) => run.id === oldest.id) - 1; index >= 0; index--) {
            const run = held[index]!;
            if (run.status === "running") break;
            const messages = messagesByRun.get(run.id) ?? [];
            if (
                messages.some((message) => messageStreamDirty(entry.messageStreams.get(message.id)))
            )
                break;
            runs.unshift({ ...run, messages });
        }
        if (runs.length === 0) return undefined;
        // What lies beyond the oldest run kept is what lay beyond it before the read.
        return { runs, hasMore: runs[0]!.id === held[0]!.id ? entry.hasMore : true };
    };

    const loadSession = (
        entry: SessionEntry,
        chat?: DesktopBootstrapCurrent["chat"],
        readAhead?: AbortSignal,
    ): Promise<void> => {
        if (entry.loading !== undefined) return entry.loading;
        // An agent this connection has named but not yet created has no history
        // anywhere to read, and asking the daemon for one would answer "no such
        // agent" and put a retrying error in front of a session the reader is
        // already writing into. It opens empty, which is exactly what it is; the
        // creation asks for the real thing the moment it lands.
        if (unannouncedAgents.has(entry.id)) {
            entry.hydrating = false;
            entry.historyLoaded = true;
            entry.reconcileRequired = false;
            entry.loadCompletedRevision = entry.loadRequestedRevision;
            publishSession(entry, true);
            return Promise.resolve();
        }
        entry.hydrating = true;
        const revision = entry.loadRequestedRevision;
        const draftRevision = draftRevisions.get(entry.id);
        const modeRevision = modeRevisions.get(entry.id);
        const signal = AbortSignal.any([
            sessionReads.signal,
            ...(readAhead ? [readAhead] : []),
            deadlineSignal(SNAPSHOT_RESPONSE_TIMEOUT_MS),
        ]);
        /** False once a lost journal, a newer read or a close replaced this one: nothing lands. */
        const current = (): boolean =>
            !closed && entry.loading === loading && sessions.get(entry.id) === entry;
        const questionRead = () => optional(() => client.getPendingQuestion(entry.id, { signal }));
        const questionAhead =
            !readAhead && entry.agent?.pendingQuestionId ? questionRead() : undefined;
        const agentRead = chat
            ? Promise.resolve(chat.bootstrap)
            : client.getAgentBootstrap(entry.id, {
                  signal,
                  ...processView,
                  ...(chatBootstrap ? { history: true, toolView: "labels" } : {}),
                  ...(readAhead ? { priority: "low" } : {}),
              });
        const historyRead = () =>
            client.getMessages(
                entry.id,
                { limit: DEFAULT_HISTORY_LIMIT, ...historyOptions() },
                { signal },
            );
        // Keep the two older, independent requests parallel on legacy hosts.
        const loading = Promise.all([
            chat?.history ??
                (chatBootstrap
                    ? agentRead.then(
                          (answer) => answer.history ?? (readAhead ? undefined : historyRead()),
                      )
                    : historyRead()),
            agentRead.then(async (answer) => {
                // A link can name any subtask of an unlisted task. Only opening its
                // conversation asks for the task (and the caller's membership).
                const { taskId } = answer;
                const bootstrap =
                    happyCloud && taskId
                        ? { ...answer, agent: agentOwnerNamed(answer.agent, taskId) }
                        : answer;
                if (!readAhead && current() && sidebarTasks && taskId && !taskOf(taskId))
                    taskRefetch(taskId);
                // It names the open question, and carries the activity on current servers.
                const { processes, subagents } = bootstrap;
                const rest = Promise.all([
                    processes && subagents
                        ? { processes, subagents }
                        : readAhead
                          ? undefined
                          : optional(() => client.getAgentActivity(entry.id, { signal })),
                    bootstrap.agent.pendingQuestionId === null
                        ? { question: null }
                        : readAhead
                          ? undefined
                          : (questionAhead ?? questionRead()),
                ]);
                if (!current() || (readAhead && !answer.history))
                    return [bootstrap, ...(await rest)] as const;
                // The controls need the session's own selection, not its history.
                // Keep local draft edits made while this snapshot was in flight.
                // The agent's status waits for the history its turns are in.
                if (entry.agent === undefined) {
                    entry.agent = bootstrap.agent;
                    entry.workspace = workspaceOf(bootstrap.agent.workspaceId);
                }
                reconcileLoadedSelection(
                    entry,
                    draftRevision,
                    modeRevision,
                    bootstrap.draft,
                    bootstrap.mode,
                );
                if (!readAhead) {
                    publishGroups();
                    publishSession(entry, true);
                }
                return [bootstrap, ...(await rest)] as const;
            }),
        ])
            .then(async ([history, [bootstrap, activity, question]]) => {
                if (!current()) return;
                // A speculative read only takes a complete, self-contained answer. A
                // server that needs a second request waits for a real open instead.
                if (!history || (readAhead && (!activity || !question))) {
                    entry.hydrating = false;
                    entry.reconcileRequired = true;
                    eventsReplay(entry.bufferedEvents.splice(0), applyEvent);
                    return;
                }
                if (!readAhead)
                    await ensureMessageUsers([
                        ...history.runs.flatMap((run) => run.messages),
                        ...bootstrap.pending,
                    ]);
                if (!current()) return;
                entry.agent = bootstrap.agent;
                entry.workspace = workspaceOf(bootstrap.agent.workspaceId);
                entry.context = bootstrap.context;
                entry.draft = agentDrafts.get(entry.id);
                entry.mode = agentModes.get(entry.id);
                entry.slashCommands = bootstrap.slashCommands;
                entry.usage = bootstrap.usage;
                const heldMessages = [...entry.messages.values()];
                const pendingSends = heldMessages.filter((message) => message.pendingSend);
                // A window read around an older message that a reader is parked in stays,
                // with the hole between it and the newest history read now.
                const anchored = anchoredRunsKept(entry);
                const kept =
                    anchored.length > 0
                        ? undefined
                        : history.hasMore && entry.gap === undefined
                          ? olderRunsKept(entry, history.runs)
                          : undefined;
                const hasMoreBeforeAnchored = entry.hasMore;
                entry.gap = undefined;
                entry.historyReloads += 1;
                entry.messages.clear();
                // A placeholder in an older run kept stays; the read places every other again.
                const keptRunIds = new Set(kept?.runs.map((run) => run.id));
                for (const [id, invalid] of entry.invalidMessages)
                    if (invalid.runId === null || !keptRunIds.has(invalid.runId))
                        entry.invalidMessages.delete(id);
                clearUserIndex(entry);
                entry.runs.clear();
                entry.runsOrdered = undefined;
                if (kept !== undefined) ingestSessionHistory(entry, kept.runs, []);
                if (anchored.length > 0) ingestSessionHistory(entry, anchored, []);
                ingestSessionHistory(entry, history.runs, bootstrap.pending);
                for (const held of heldMessages) {
                    if (held.toolDetails) toolDetailsReconcile(entry, held);
                }
                // Only once the whole read is in, so none of it is let go of between its parts.
                reactionsSweep();
                entry.messageStreams = agentMessageStreamsAfterRead(
                    entry.messageStreams,
                    new Set(entry.messages.keys()),
                );
                captureLatestIdleRunFinalContext(entry);
                for (const message of pendingSends) {
                    if (
                        entry.messages.has(message.message.id) ||
                        entry.invalidMessages.has(message.message.id)
                    ) {
                        sendConfirm(message.message.id);
                    } else {
                        entry.messages.set(message.message.id, message);
                        indexMessageUser(entry, message.message);
                    }
                }
                entry.hasMore = kept?.hasMore ?? history.hasMore;
                if (anchored.length > 0) {
                    const newestRead = [...history.runs].sort(runCompare);
                    const anchoredIds = new Set(anchored.map((run) => run.id));
                    const joined =
                        !history.hasMore || newestRead.some((run) => anchoredIds.has(run.id));
                    const head = anchored.at(-1)!;
                    const headMessage = head.messages.at(-1);
                    const tail = newestRead.find((run) => !anchoredIds.has(run.id));
                    const readOldest = newestRead[0]?.startedAt ?? Number.POSITIVE_INFINITY;
                    if (!joined || readOldest > anchored[0]!.startedAt)
                        entry.hasMore = hasMoreBeforeAnchored;
                    if (!joined && headMessage !== undefined && tail !== undefined)
                        entry.gap = {
                            runId: head.id,
                            messageId: headMessage.id,
                            tailRunId: tail.id,
                        };
                }
                if (activity !== undefined)
                    setActivity(entry, commandsFilled(activity, entry.activity));
                if (question !== undefined) entry.question = question.question;
                entry.historyLoaded = true;
                entry.snapshotReads += 1;
                entry.reconcileRequired = false;
                if (entry.broadcastMissed) {
                    // Read again behind the transcript already on screen: now if someone has
                    // opened it since, otherwise when it is next opened.
                    entry.broadcastMissed = false;
                    if (entry.subscribers.size > 0) entry.loadRequestedRevision += 1;
                    else entry.reconcileRequired = true;
                }
                entry.loadCompletedRevision = Math.max(entry.loadCompletedRevision, revision);
                entry.loadRetryMs = INITIAL_RECONNECT_MS;
                entry.hydrating = false;
                // History and bootstrap are independent snapshots. Rebase from
                // the earlier boundary so neither accepted history nor pending
                // work can fall between its read and the global stream.
                const snapshotCursor =
                    history.cursor.localeCompare(bootstrap.cursor) <= 0
                        ? history.cursor
                        : bootstrap.cursor;
                const buffered = eventsForSessionAfter(
                    entry,
                    snapshotCursor,
                    entry.bufferedEvents.splice(0),
                );
                // The snapshot and everything that happened since it are shown
                // together, so a reader never sees the transcript catch up.
                publishDefer(() => {
                    if (!readAhead) replaceAgent(bootstrap.agent);
                    // Their cards are drawn with the transcript that shows them.
                    historyCarried(history);
                    publishSession(entry, true);
                    eventsReplay(buffered, applyEventNow);
                });
                publishFlush();
                drainHydrationBroadcastEvents();
                cloudChatStale.delete(entry.id);
                if (!readAhead) outbox?.refreshed(entry.id);
                cloudReady();
                // The question is read apart from the snapshot, so it may have been asked
                // between the two reads and be in neither the answer nor the replay.
                if (entry.question == null && (entry.agent?.pendingQuestionId ?? null) !== null) {
                    entry.question = undefined;
                    if (entry.subscribers.size > 0) recoverQuestion(entry);
                    else entry.reconcileRequired = true;
                }
            })
            .catch((error: unknown) => {
                if (!current() || rootController.signal.aborted) return;
                entry.hydrating = false;
                // No snapshot to replay onto: the session catches up with the agent as held.
                const held = agentOf(entry.id);
                if (held !== undefined) {
                    entry.agent = held;
                    entry.workspace = workspaceOf(held.workspaceId);
                }
                entry.broadcastMissed = false;
                eventsReplay(entry.bufferedEvents.splice(0), applyEvent);
                drainHydrationBroadcastEvents();
                for (const subscriber of entry.subscribers) subscriber.onError?.(error);
                scheduleSessionLoadRetry(entry, error);
                if (happyCloud && !closed && entry.subscribers.size) {
                    if (!cloudChatStale.size)
                        options.cloudNetworkEvent?.({ type: "syncFailed", surface: "chat" });
                    cloudChatStale.set(
                        entry.id,
                        entry.loadRetry && !cloudChatStale.has(entry.id) ? "retrying" : "isolated",
                    );
                }
                cloudReady();
            })
            .finally(() => {
                if (entry.loading === loading) {
                    entry.loading = undefined;
                    if (
                        entry.loadRequestedRevision > revision &&
                        !closed &&
                        !rootController.signal.aborted &&
                        sessions.get(entry.id) === entry
                    ) {
                        background(loadSession(entry));
                    } else if (
                        !closed &&
                        !rootController.signal.aborted &&
                        (entry.subscribers.size === 0 || entry.loadRetry === undefined)
                    ) {
                        // While the view stays open and loadRetry keeps retrying, the unhydrated draft stays in
                        // memory until hydration succeeds or the view closes (closing the connection discards it,
                        // matching base for pending debounced saves). When no retry will run, flushing sends the
                        // default mode, also matching base.
                        unhydratedDraftSaveFlush(entry.id);
                    }
                }
                settleSessionIfIdle(entry);
                if (!closed && sessions.get(entry.id) === entry) runSettleReconcile(entry);
            });
        entry.loading = loading;
        return loading;
    };

    const requestSessionLoad = (entry: SessionEntry): Promise<void> => {
        entry.loadRequestedRevision += 1;
        return loadSession(entry);
    };

    const ensureSessionLoaded = (entry: SessionEntry): Promise<void> => {
        if (entry.loading !== undefined) return entry.loading;
        if (entry.historyLoaded && !entry.reconcileRequired) return Promise.resolve();
        return requestSessionLoad(entry);
    };

    /**
     * A session someone left stays cached, so going back to it shows it at once, and the update
     * feed keeps it current. It keeps only its newest page, as one nobody opened does, so what a
     * long day of switching holds is bounded by the sessions rather than by everything scrolled
     * through.
     */
    const releaseSession = (entry: SessionEntry): void => {
        entry.commandStatuses?.clear();
        delete entry.commandStatuses;
        trimHistory(entry.id);
    };

    /** Sessions read ahead by `preloadRecentSessions` and not opened since. */
    const preloadedSessions = new Set<string>();
    let preloading = false;

    /** The sidebar's conversations as it last reported them; none until it has. */
    let sidebarRows: SidebarReadAheadRows | undefined;
    /** Whether the read-ahead may run: the first snapshot has landed and its delay passed. */
    let preloadReady = false;
    /** A new ranking arrived while a pass was running, which starts over once it is done. */
    let preloadAgain = false;
    const preloadLimit = () =>
        happyCloud ? (chatBootstrap ? CLOUD_PRELOAD_LIMIT : 0) : (options.preloadedSessions ?? 0);
    let intended: string | undefined;
    let warming: { entry: SessionEntry; controller: AbortController } | undefined;

    /** A real open never inherits a stalled speculative request, even for the same row. */
    const warmingCancel = (): void => {
        if (!warming) return;
        const { entry, controller } = warming;
        warming = undefined;
        controller.abort();
        if (!entry.hydrating || entry.subscribers.size || sessions.get(entry.id) !== entry) return;
        entry.loading = undefined;
        entry.hydrating = false;
        eventsReplay(entry.bufferedEvents.splice(0), applyEvent);
    };

    // A delayed foreground snapshot still has to paint after the network is
    // free. Give the renderer a frame, then ask for an idle slice. A hidden
    // window naturally pauses here until it can draw again.
    const cloudPreloadIdle = async (): Promise<void> => {
        const { signal } = rootController;
        await wait(CLOUD_PRELOAD_PAUSE_MS, signal);
        if (signal.aborted || typeof requestAnimationFrame !== "function") return;
        await new Promise<void>((resolve) => {
            let idle: number | undefined;
            const frame = requestAnimationFrame(() => {
                if (typeof requestIdleCallback === "function") idle = requestIdleCallback(done);
                else done();
            });
            function done(): void {
                signal.removeEventListener("abort", abort);
                resolve();
            }
            function abort(): void {
                cancelAnimationFrame(frame);
                if (idle !== undefined) cancelIdleCallback(idle);
                done();
            }
            signal.addEventListener("abort", abort, { once: true });
        });
    };

    /**
     * The sessions a reader most likely opens next: the conversations whose rows are on screen in
     * the sidebar, top to bottom, then the nearest ones off it. Only active agents count.
     */
    const recentAgents = (limit: number): Agent[] => {
        if (sidebarRows === undefined || limit <= 0) return [];
        if (happyCloud) {
            const { agentIds } = sidebarRows;
            const order =
                intended && agentIds.includes(intended)
                    ? [intended, ...agentIds.filter((id) => id !== intended)]
                    : agentIds;
            const ranked: Agent[] = [];
            for (const id of order) {
                const agent = agentIndexCurrent().found.get(id)?.agent;
                if (
                    !agent ||
                    agentArchived(agent) ||
                    agent.pendingQuestionId ||
                    sessions.get(id)?.subscribers.size
                )
                    continue;
                ranked.push(agent);
                if (ranked.length === limit) break;
            }
            return ranked;
        }
        const { bots, projects, tasks, workspaces } = groupsStore.getState();
        // A workspace's agents are listed under its project too.
        const found = new Map<string, Agent>();
        const visit = (agent: Agent): void => {
            if (!agentArchived(agent)) found.set(agent.id, agent);
            for (const child of agent.subtasks ?? []) visit(child);
        };
        for (const bot of bots) visit(bot.agent);
        for (const task of tasks) visit(task.agent);
        for (const owner of [...workspaces, ...projects])
            for (const root of owner.agents) visit(root);
        const ranked: Agent[] = [];
        for (const id of sidebarReadAheadOrder(sidebarRows)) {
            const agent = found.get(id);
            if (agent === undefined) continue;
            ranked.push(agent);
            if (ranked.length === limit) break;
        }
        return ranked;
    };

    /**
     * Reads ahead, a few at a time, the newest page of the sessions a reader most likely opens,
     * starting none while another is loading: an open or a prefetch goes first. A session read this
     * way is an ordinary cached one, which the update feed keeps current, so it is read once;
     * under a finite limit, one that drops out of the recent set and is not open is let go.
     * Nothing is read until the sidebar has said what it shows, and a new report during a pass
     * starts it over after the load in flight.
     */
    const preloadRecentSessions = async (): Promise<void> => {
        const limit = preloadLimit();
        if (limit <= 0 || !preloadReady || sidebarRows === undefined) return;
        if (preloading) {
            preloadAgain = true;
            return;
        }
        preloading = true;
        preloadAgain = false;
        try {
            const recent = recentAgents(limit);
            const wanted = new Set(recent.map((agent) => agent.id));
            // With no limit every conversation the sidebar draws is read ahead, and letting one
            // go only means reading it again when its row is drawn again: a folded group, a row
            // between two reports. Each is read once and the feed keeps it current.
            for (const id of Number.isFinite(limit) ? preloadedSessions : []) {
                if (wanted.has(id)) continue;
                const stale = sessions.get(id);
                // One still loading stays tracked, and goes on a later sweep.
                if (stale?.loading !== undefined) continue;
                preloadedSessions.delete(id);
                if (stale !== undefined && stale.subscribers.size === 0) {
                    clearUserIndex(stale);
                    sessions.delete(id);
                    reactionsSweep();
                }
            }
            const queue = recent.values();
            const reading = new Set<SessionEntry>();
            const busy = () =>
                [...sessions.values()].some(
                    (entry) =>
                        entry.loading !== undefined &&
                        (entry.subscribers.size > 0 || !reading.has(entry)),
                );
            const lane = async (): Promise<void> => {
                while (!preloadAgain) {
                    while (busy()) await wait(PRELOAD_BUSY_WAIT_MS, rootController.signal);
                    if (happyCloud) {
                        await cloudPreloadIdle();
                        if (
                            closed ||
                            preloadAgain ||
                            !cloudHello ||
                            !preloadReady ||
                            resyncTask ||
                            cloudHomeStale.size
                        )
                            return;
                        if (busy()) continue;
                    }
                    const agent = queue.next().value;
                    if (closed || rootController.signal.aborted || agent === undefined) return;
                    const known = sessions.get(agent.id);
                    // A gap may invalidate the six speculative Cloud entries. A chat
                    // the reader has already visited still reconciles on its next open.
                    if (
                        happyCloud &&
                        (known?.subscribers.size || !agentIndexCurrent().found.has(agent.id))
                    )
                        continue;
                    if (
                        known?.historyLoaded === true &&
                        !(happyCloud && preloadedSessions.has(agent.id) && known.reconcileRequired)
                    )
                        continue;
                    const entry = known ?? sessionEntryCreate(agent.id);
                    if (known === undefined) preloadedSessions.add(agent.id);
                    reading.add(entry);
                    if (happyCloud) {
                        const controller = new AbortController();
                        warming = { entry, controller };
                        entry.loadRequestedRevision += 1;
                        await loadSession(entry, undefined, controller.signal);
                        if (warming?.controller === controller) warming = undefined;
                    } else await ensureSessionLoaded(entry);
                    reading.delete(entry);
                }
            };
            await Promise.all(Array.from({ length: happyCloud ? 1 : PRELOAD_LANES }, lane));
        } finally {
            preloading = false;
        }
        if (preloadAgain && !closed) await preloadRecentSessions();
    };

    const sessionEntryCreate = (sessionId: string): SessionEntry => {
        const entry: SessionEntry = {
            id: sessionId,
            store: new ChatStore(sessionId),
            subscribers: new Set(),
            messages: new Map(),
            invalidMessages: new Map(),
            userIds: new Set(),
            messageStreams: new Map(),
            runs: new Map(),
            runFinalContextTokens: new Map(),
            hasMore: false,
            gapFilling: false,
            windowReads: 0,
            historyReloads: 0,
            loading: undefined,
            historyLoaded: false,
            snapshotReads: 0,
            loadRequestedRevision: 0,
            loadCompletedRevision: 0,
            loadRetry: undefined,
            loadRetryMs: INITIAL_RECONNECT_MS,
            loadingMore: false,
            hydrating: false,
            broadcastMissed: false,
            bufferedEvents: [],
            activityLoading: undefined,
            activityRevision: 0,
            reconcileRequired: false,
            deltaGapMessageIds: new Set(),
            deltaGapReread: undefined,
            questionRecovery: undefined,
            answeredQuestions: [],
            slashCommands: [],
        };
        const known = agentOf(sessionId);
        if (known !== undefined) {
            entry.agent = known;
            entry.workspace = workspaceOf(known.workspaceId);
            entry.draft = agentDrafts.get(sessionId);
            entry.mode = agentModes.get(sessionId);
        }
        sessions.set(sessionId, entry);
        for (const item of outbox?.entries(sessionId) ?? []) cloudEcho(entry, item);
        return entry;
    };

    /**
     * Applies a desktop bootstrap: the one read here, or one already read beside the update
     * feed (`read`).
     */
    const resync = (reconcileSessions: boolean, read?: DesktopBootstrapCurrent): Promise<void> => {
        if (resyncTask !== undefined) return resyncTask;
        if (happyCloud) {
            preloadReady = false;
            warmingCancel();
        }
        currentRuns.clear();
        skippedAgents.clear();
        reportDebug({
            detail: debugDetail({ after: cursor ?? null, reconcileSessions }),
            level: "info",
            message: "State reconciliation started",
            source: "sync",
        });
        const running = (async (): Promise<void> => {
            const received: DesktopBootstrapCurrent =
                read ?? (await desktopRead(deadlineSignal(SNAPSHOT_RESPONSE_TIMEOUT_MS)));
            const bootstrap = happyCloud ? desktopBootstrapCloud(received) : received;
            if (rootController.signal.aborted) return;
            chatBootstrap = happyCloud && bootstrap.chatBootstrap === true;
            // A current daemon's bootstrap is its health as well, and the freshest one.
            if (bootstrap.health !== undefined) sync.writer.healthReceived(bootstrap.health);
            viewerIdentityUpdate(bootstrap.profile);
            teammates = (bootstrap.teammates ?? []).map(teammateListed);
            if (reconcileSessions) await users.refresh();
            else if (bootstrap.teammates && bootstrap.tasks)
                users.ownersReceived(
                    bootstrap.teammates,
                    new Set(bootstrap.tasks.map((task) => task.ownerUserId)),
                );
            configReload = undefined;
            configAdopt(bootstrap.config);
            sync.writer.bootstrapReceived(bootstrap);
            // The daemon lists a project's or workspace's active agents on the owner and its
            // most recently archived ones apart, in `archivedAgents`; a daemon too old to carry
            // that field remembers no archived agent for this connection at all.
            const owners = creationsOver(
                archivedAgentsMerge(
                    bootstrap.projects,
                    bootstrap.workspaces,
                    bootstrap.archivedAgents ?? [],
                ),
            );
            taskMembershipChanges.clear();
            taskDeletedSince.clear();
            taskMembershipsRead = ++taskMembershipChange;
            sidebarTasks = happyCloud && bootstrap.taskScope === "sidebar";
            taskCatalogRevision++;
            directoryComplete = !sidebarTasks;
            taskAccessPending = false;
            groupsStore.setState({
                // A daemon too old to know about bots omits the field entirely,
                // which is an empty catalog rather than an unknown one.
                bots: bootstrap.bots ?? [],
                chiefOfStaff:
                    bootstrap.chiefOfStaff === undefined
                        ? chiefOfStaffListed(bootstrap.bots ?? [])
                        : bootstrap.chiefOfStaff === null
                          ? null
                          : {
                                botId: bootstrap.chiefOfStaff.botId as HappyAgentBotId,
                                name: bootstrap.chiefOfStaff.name,
                            },
                projects: owners.projects,
                // The same for tasks: absent together on a daemon that predates them.
                ...taskCreationsOver(bootstrap.tasks ?? [], bootstrap.taskMemberships ?? []),
                workspaces: owners.workspaces,
            });
            taskOwnersEnsure(bootstrap.tasks ?? []);
            taskDirectoryRead();
            if (happyCloud) await cloudOutboxOpen();
            const gitWorkspaceIds = new Set(
                activeGitWorkspaceIds(bootstrap.projects, bootstrap.workspaces),
            );
            for (const workspaceId of gitStates.keys()) {
                if (!gitWorkspaceIds.has(workspaceId)) gitStates.delete(workspaceId);
            }
            // Neither the first paint nor the update feed waits for the watch: its scans land
            // whenever they do, and anything it notices later arrives as `git.updated`.
            gitWatchStart(gitWatchSelectNow(bootstrap.projects, bootstrap.workspaces));
            // A snapshot's cursor is where the feed resumes, even one that sorts below the cursor
            // held: after a gap or a replaced process the server may hand out cursors that do,
            // and resuming from the old one would only be answered with the gap again. Cursor
            // order holds only within one unbroken feed.
            cursor = bootstrap.cursor;
            // After a lost journal or a replaced process, the events remembered
            // so far belong to an interval this snapshot supersedes, and their
            // cursors need not even be comparable with the new ones. A session
            // read again below must not replay them on top of its snapshot.
            if (reconcileSessions) {
                recentEvents.length = 0;
                recentEventsStart = 0;
                // A session read under way belongs to that interval too: landing, it would
                // pass for current and hide what the gap lost.
                sessionReads.abort();
                sessionReads = new AbortController();
                hydrationBroadcastEvents.length = 0;
                for (const entry of sessions.values()) {
                    delete entry.processCommands;
                    entry.loading = undefined;
                    entry.hydrating = false;
                    entry.broadcastMissed = false;
                    entry.bufferedEvents.length = 0;
                }
            }
            for (const entry of sessions.values()) {
                const known = agentOf(entry.id);
                if (known !== undefined) {
                    entry.agent = known;
                    entry.workspace = workspaceOf(known.workspaceId);
                }
            }
            // Install the selected chat through the normal cursor-bounded load
            // before publishing its row or replaying any queued events.
            const chat = chatBootstrap ? bootstrap.chat : undefined;
            const selectedId = chat?.bootstrap.agent.id;
            if (chat && selectedId) {
                const entry = sessions.get(selectedId) ?? sessionEntryCreate(selectedId);
                background(loadSession(entry, chat));
            }
            const projectedProjects = projectGroups(
                owners.projects,
                owners.workspaces,
                endpoint,
                bootstrap.config,
                gitStates,
                agentDrafts,
                agentModes,
            );
            publishGroups([
                { type: "projects_changed", projects: projectedProjects },
                ...(reconcileSessions
                    ? // The lost events may have said files changed. Happy Cloud has no
                      // workspaces: its files are its bots' and tasks'.
                      (happyCloud
                          ? [
                                ...new Set([
                                    ...(bootstrap.bots ?? []).map((bot) => bot.id),
                                    ...(bootstrap.tasks ?? []).map((task) => task.id),
                                    ...[...sessions.values()].flatMap((entry) =>
                                        entry.agent === undefined ? [] : [entry.agent.workspaceId],
                                    ),
                                ]),
                            ]
                          : activeGitWorkspaceIds(bootstrap.projects, bootstrap.workspaces)
                      ).map(
                          (workspaceId): GroupDelta => ({
                              type: "files_changed",
                              workspaceId,
                              paths: null,
                          }),
                      )
                    : []),
            ]);
            // Startup has no missing journal interval: a session that was
            // materialized concurrently owns its own cursor-bounded snapshot.
            // Only a server-confirmed journal gap invalidates session caches.
            // Inactive caches are marked and reconciled lazily when reopened so
            // one lost cursor does not fan out across every chat ever viewed.
            // An open one is read again now, but the feed does not wait for
            // it: from here it is an ordinary session load, which holds its
            // own session's events until its snapshot lands and replays only
            // the ones after it.
            let reconciledSessions = 0;
            for (const entry of sessions.values()) {
                publishSession(entry);
                if (!reconcileSessions || entry.id === selectedId) continue;
                entry.reconcileRequired = true;
                if (entry.subscribers.size > 0) {
                    reconciledSessions += 1;
                    background(requestSessionLoad(entry));
                }
            }
            const buffered = resyncBufferedEvents.splice(0);
            // The bootstrap snapshot already contains every change at or before
            // its cursor, and the buffer may hold redeliveries; replay only
            // strictly newer events, each at most once.
            let replayed = bootstrap.cursor;
            for (const event of buffered) {
                if (event.cursor.localeCompare(replayed) <= 0) continue;
                replayed = event.cursor;
                // A session reloaded during this resync covers its own events
                // up to its agent's lastCursor, which may lie past the
                // bootstrap cursor; replaying one of those would duplicate a
                // streaming segment the reloaded history already contains.
                const agentId = agentIdOfEvent(event);
                const boundary =
                    agentId === undefined ? undefined : sessions.get(agentId)?.agent?.lastCursor;
                if (boundary !== undefined && event.cursor.localeCompare(boundary) <= 0) continue;
                applyEventNow(event);
            }
            reportDebug({
                detail: debugDetail({
                    cursor: bootstrap.cursor,
                    reconciledSessions,
                    projects: bootstrap.projects.length,
                    sessions: bootstrap.projects.reduce(
                        (count, project) => count + project.agents.length,
                        bootstrap.workspaces.reduce(
                            (count, workspace) => count + workspace.agents.length,
                            0,
                        ),
                    ),
                    workspaces: bootstrap.workspaces.length,
                }),
                level: "info",
                message: "State reconciliation completed",
                source: "sync",
            });
            if (preloadLimit() > 0) {
                background(
                    wait(PRELOAD_DELAY_MS, rootController.signal).then(() => {
                        preloadReady = true;
                        return preloadRecentSessions();
                    }),
                );
            }
        })();
        const tracked = running
            .then(
                () => {
                    cloudHomeStale.delete("bootstrap");
                },
                (error) => {
                    cloudHomeFailed("bootstrap");
                    throw error;
                },
            )
            .finally(() => {
                if (resyncTask === tracked) resyncTask = undefined;
            });
        resyncTask = tracked;
        return tracked;
    };

    // Only the watch sent for the newest bootstrap may land.
    let gitWatchGeneration = 0;
    /** What the last git watch asked for. */
    let gitWatched: GitWatchSelection = GIT_WATCH_NOTHING;
    let gitWatchRenewQueued = false;

    /** Chooses what the next git watch names, and remembers it. */
    const gitWatchSelectNow = (
        projects: readonly Project[],
        workspaces: readonly Workspace[],
    ): readonly string[] => {
        gitWatched = gitWatchSelect(projects, workspaces);
        return gitWatched.ids;
    };

    /**
     * Renews the watch once an agent's activity lifts its workspace among the watched ones. Two
     * comparisons settle almost every agent update; the lookup runs only for one that may count.
     */
    const gitWatchReach = (agent: Agent): void => {
        if (happyCloud) return;
        if (agent.updatedAt <= gitWatched.floor || gitWatched.named.has(agent.workspaceId)) return;
        const workspace = workspaceOf(agent.workspaceId);
        // Judged by what the selection itself ranks on, so a renewal always takes the workspace in.
        if (
            workspace === undefined ||
            !gitWatchable(workspace) ||
            workspaceActivity(workspace) <= gitWatched.floor ||
            gitWatchRenewQueued
        )
            return;
        // One renewal answers every agent of the burst, once the burst is stored.
        gitWatchRenewQueued = true;
        queueMicrotask(() => {
            gitWatchRenewQueued = false;
            background(renewGitWatch());
        });
    };

    /**
     * Registers the bootstrap's workspaces with the daemon's git watcher and adopts the scans
     * it already holds. A state that moved on while the watch was out (a newer
     * `git.updated`, a workspace gone) is not set back by it.
     */
    const gitWatchStart = (workspaceIds: readonly string[]): void => {
        // Happy Cloud keeps no git watch: it has no workspaces to scan.
        if (happyCloud) return;
        const generation = ++gitWatchGeneration;
        const sent = new Map(gitStates);
        background(
            (async () => {
                const watched = await optional(() =>
                    client.watchGit(
                        { workspaceIds: [...workspaceIds] },
                        { signal: deadlineSignal(SNAPSHOT_RESPONSE_TIMEOUT_MS) },
                    ),
                );
                if (rootController.signal.aborted || generation !== gitWatchGeneration) return;
                const { projects, workspaces } = groupsStore.getState();
                const active = new Set(activeGitWorkspaceIds(projects, workspaces));
                let changed = false;
                for (const workspaceId of workspaceIds) {
                    if (!active.has(workspaceId)) continue;
                    const current = gitStates.get(workspaceId);
                    const git = watched?.snapshots[workspaceId];
                    if (git !== undefined) {
                        const next = gitSnapshotStateUpdate(current, git);
                        if (next === current) continue;
                        gitStates.set(workspaceId, next);
                        changed = true;
                    } else if (current !== undefined && current === sent.get(workspaceId)) {
                        // A reconnecting watch can fail before the daemon has a fresh scan.
                        gitStates.set(workspaceId, { ...current, invalidated: true });
                        changed = true;
                    }
                }
                reportDebug({
                    detail: debugDetail({
                        watchedGit: Object.keys(watched?.snapshots ?? {}).length,
                        workspaces: workspaceIds.length,
                    }),
                    level: watched === undefined ? "warning" : "info",
                    message: watched === undefined ? "Git watch failed" : "Git watch registered",
                    source: "sync",
                });
                if (changed) publishGroups();
            })(),
        );
    };

    const renewGitWatch = async (): Promise<void> => {
        if (config === undefined || happyCloud) return;
        const watched = groupsStore.getState();
        const workspaceIds = gitWatchSelectNow(watched.projects, watched.workspaces);
        const watchedGit = await optional(() =>
            client.watchGit(
                { workspaceIds: [...workspaceIds] },
                {
                    signal: AbortSignal.any([
                        rootController.signal,
                        AbortSignal.timeout(MUTATION_RESPONSE_TIMEOUT_MS),
                    ]),
                },
            ),
        );
        if (watchedGit === undefined || rootController.signal.aborted) return;
        let changed = false;
        for (const [workspaceId, git] of Object.entries(watchedGit.snapshots)) {
            const current = gitStates.get(workspaceId);
            if (
                current !== undefined &&
                !current.invalidated &&
                current.current.scannedAt >= git.scannedAt
            )
                continue;
            gitStates.set(workspaceId, gitSnapshotStateUpdate(gitStates.get(workspaceId), git));
            gitFactsStore(workspaceId, git.facts);
            changed = true;
        }
        if (changed) publishGroups();
    };

    const runGitWatchRenewal = async (): Promise<void> => {
        while (!rootController.signal.aborted) {
            await abortableWait(GIT_WATCH_RENEW_MS, rootController.signal);
            await renewGitWatch();
        }
    };

    const applyEvent = (event: HappyAgentEvent): void => {
        if (resyncTask !== undefined) {
            resyncBufferedEvents.push(event);
            return;
        }
        if (
            event.type === "question.updated" ||
            event.type === "process.updated" ||
            event.type === "process.exited"
        ) {
            if (broadcastHeld()) {
                hydrationBroadcastEvents.push(event);
                return;
            }
            for (const entry of sessions.values())
                if (entry.hydrating) entry.broadcastMissed = true;
        }
        applyEventNow(event);
    };

    // A broken resource version chain is local to that resource. Its focused
    // endpoint repairs it; a failed focused read must not amplify into desktop
    // bootstrap plus every materialized conversation snapshot.
    const refetchResource = async (key: string, read: () => Promise<void>): Promise<void> => {
        if (!happyCloud) return read();
        let delay = CLOUD_RETRY_MS;
        while (!rootController.signal.aborted) {
            try {
                await read();
                cloudHomeStale.delete(key);
                cloudReady();
                return;
            } catch (error) {
                if (!cloudRetryable(error)) {
                    cloudHomeStale.delete(key);
                    cloudReady();
                    throw error;
                }
                cloudHomeFailed(key);
                await wait(delay, rootController.signal);
                delay = Math.min(delay * 2, MAXIMUM_RECONNECT_MS);
            }
        }
    };

    /*
     * A resource whose version chain broke misses every later update until its repair read
     * lands, so a burst of updates to it would otherwise send a read per update. One read
     * per resource is kept in flight, followed by exactly one more when it was asked for
     * again meanwhile; that later read answers for every update that arrived before it.
     */
    const resourceRefetches = new Map<string, { again: boolean }>();
    const refetchCoalesced = (key: string, read: () => Promise<void>): void => {
        const running = resourceRefetches.get(key);
        if (running !== undefined) {
            running.again = true;
            return;
        }
        const refetch = { again: false };
        resourceRefetches.set(key, refetch);
        const reads = async (): Promise<void> => {
            do {
                refetch.again = false;
                await read();
            } while (refetch.again && !rootController.signal.aborted);
        };
        background(refetchResource(key, reads).finally(() => resourceRefetches.delete(key)));
    };

    // Agents whose full read found nowhere to land: no loaded workspace,
    // project, bot, or open session carries them. Reading them again on every
    // update would never change that, so their updates are ignored until
    // something that does carry them (a snapshot, a session, a parent's
    // activity) makes them known again.
    const untrackedAgents = new Set<string>();

    const refetchAgent = (agentId: string): void =>
        refetchCoalesced(`agent:${agentId}`, async () => {
            const { agent } = await client.getAgent(agentId, {
                signal: deadlineSignal(SNAPSHOT_RESPONSE_TIMEOUT_MS),
            });
            const latest = agentOf(agent.id);
            if (latest === undefined || latest.version.localeCompare(agent.version) <= 0)
                replaceAgent(agent);
            if (agentOf(agent.id) === undefined) untrackedAgents.add(agent.id);
        });

    /** Reads one project whole, adopting it unless a newer version landed meanwhile. */
    const projectRefetch = (projectId: string): void => {
        // Happy Cloud has no projects to read.
        if (happyCloud) return;
        refetchCoalesced(`project:${projectId}`, () =>
            client
                .getProject(projectId, { signal: deadlineSignal(SNAPSHOT_RESPONSE_TIMEOUT_MS) })
                .then(({ project }) => {
                    adoptProject(project);
                }),
        );
    };

    /** Reads one workspace whole, adopting it unless a newer version landed meanwhile. */
    const workspaceRefetch = (workspaceId: string): void => {
        // Happy Cloud has no workspaces to read.
        if (happyCloud) return;
        refetchCoalesced(`workspace:${workspaceId}`, () =>
            client
                .getWorkspace(workspaceId, { signal: deadlineSignal(SNAPSHOT_RESPONSE_TIMEOUT_MS) })
                .then(({ workspace }) => {
                    const latest = workspaceOf(workspace.id);
                    if (adoptWorkspace(workspace)) gitWatchReadyRenew(latest, workspace);
                }),
        );
    };

    /** A checkout that has just been made is watched now, not at the next renewal. */
    const gitWatchReadyRenew = (before: Workspace | undefined, after: Workspace): void => {
        if (before?.initialization.status === "ready" || after.initialization.status !== "ready")
            return;
        background(renewGitWatch());
    };

    /**
     * Reads one task whole and adopts it with the caller's membership. It is
     * how a task known only from an event learns whether the caller may
     * archive it, and how a broken version chain is repaired. One the caller
     * may no longer read goes, which closes it wherever it is open.
     */
    const taskRefetch = (taskId: string): void =>
        refetchCoalesced(`task:${taskId}`, async () => {
            const revision = taskCatalogRevision;
            try {
                const answer = await taskAnswer(taskId, () =>
                    client.getTask(taskId, {
                        signal: deadlineSignal(SNAPSHOT_RESPONSE_TIMEOUT_MS),
                    }),
                );
                if (revision === taskCatalogRevision && !taskDeletedSince.has(taskId))
                    taskResponseAdopt(answer);
            } catch (error) {
                // One made here may be asked about before the host has it.
                if (!happyCloud || !readLost(error) || taskCreations.has(taskId)) throw error;
                if (revision === taskCatalogRevision) taskDrop(taskId);
            }
        });

    /** The host's projects and workspaces, with every workspace and chat still being created. */
    const creationsOver = (owners: {
        readonly projects: readonly Project[];
        readonly workspaces: readonly Workspace[];
    }): { readonly projects: readonly Project[]; readonly workspaces: readonly Workspace[] } => {
        const held = groupsStore.getState();
        const agentsOver = <T extends { readonly id: string; readonly agents: Agent[] }>(
            owner: T,
            before: T | undefined,
        ): T => {
            const made = (before?.agents ?? []).filter(
                (agent) =>
                    agent.version === agent.id &&
                    unannouncedAgents.has(agent.id) &&
                    !owner.agents.some((listed) => listed.id === agent.id),
            );
            return made.length === 0 ? owner : { ...owner, agents: [...owner.agents, ...made] };
        };
        const listed = new Set(owners.workspaces.map((workspace) => workspace.id));
        return {
            projects: owners.projects.map((project) =>
                agentsOver(
                    project,
                    held.projects.find((before) => before.id === project.id),
                ),
            ),
            workspaces: [
                ...owners.workspaces.map((workspace) =>
                    agentsOver(workspace, workspaceOf(workspace.id)),
                ),
                ...held.workspaces.filter(
                    (workspace) => workspace.version === workspace.id && !listed.has(workspace.id),
                ),
            ],
        };
    };

    /** The host's tasks and memberships, with every task still being created laid over them. */
    const taskCreationsOver = (
        tasks: readonly Task[],
        taskMemberships: readonly TaskMembership[],
    ): { readonly tasks: readonly Task[]; readonly taskMemberships: readonly TaskMembership[] } => {
        let laidTasks = tasks;
        let laidMemberships = taskMemberships;
        for (const creation of taskCreations.values()) {
            if (tasks.some((task) => task.id === creation.task.id)) {
                creation.membershipObserved = true;
                continue;
            }
            if (taskOf(creation.task.id) !== creation.task) continue;
            laidTasks = [...laidTasks, creation.task];
            laidMemberships = taskMembershipsReplace(laidMemberships, creation.membership);
        }
        return { tasks: laidTasks, taskMemberships: laidMemberships };
    };

    /** Adopts a task route's answer: the task, and the caller's place in it or none. */
    const taskResponseAdopt = (response: {
        readonly task: Task;
        readonly membership: TaskMembership | null;
    }): void => {
        const task = taskOwned({
            ...response.task,
            agent: agentCarriedNewest(response.task.agent),
        });
        const { membership } = response;
        const latest = taskOf(task.id);
        const adoptTask =
            latest === undefined ||
            // One this window listed ahead of the host carries no host version.
            latest === taskCreations.get(task.id)?.task ||
            latest.version.localeCompare(task.version) <= 0 ||
            (latest.canArchive === undefined && task.canArchive !== undefined);
        groupsStore.setState((state) => ({
            ...(adoptTask ? { tasks: replaceResource(state.tasks, task) } : {}),
            taskMemberships:
                membership === null
                    ? state.taskMemberships.filter((entry) => entry.taskId !== task.id)
                    : taskMembershipsReplace(state.taskMemberships, membership),
        }));
        taskOwnersEnsure([task]);
        publishGroups();
    };

    /*
     * A task route's answer states the caller's membership as it was when the server read it,
     * with nothing on the membership to order it by. An event or a bootstrap that changed the
     * membership while the request was out is newer than that answer, so the answer then keeps
     * what is held.
     */
    const taskMembershipChanges = new Map<string, number>();
    let taskMembershipChange = 0;
    let taskMembershipsRead = 0;
    const taskMembershipChanged = (taskId: string): void => {
        taskMembershipChanges.set(taskId, ++taskMembershipChange);
    };
    const taskAnswer = async <T extends { readonly membership: TaskMembership | null }>(
        taskId: string,
        request: () => Promise<T>,
    ): Promise<T> => {
        const seen = (): number => taskMembershipChanges.get(taskId) ?? taskMembershipsRead;
        const before = seen();
        const response = await request();
        return seen() === before
            ? response
            : { ...response, membership: taskMembershipOf(taskId) ?? null };
    };

    const taskMembershipAdopt = (membership: TaskMembership): void => {
        taskMembershipChanged(membership.taskId);
        const creation = taskCreations.get(membership.taskId);
        if (creation !== undefined) creation.membershipObserved = true;
        groupsStore.setState((state) => ({
            taskMemberships: taskMembershipsReplace(state.taskMemberships, membership),
        }));
        publishGroups();
    };

    const taskMembershipOf = (taskId: string): TaskMembership | undefined =>
        groupsStore.getState().taskMemberships.find((entry) => entry.taskId === taskId);

    let sidebarTasks = false;
    let taskCatalogRevision = 0;
    let directoryComplete = false;
    let directoryReaders = 0;
    let taskAccessPending = false;
    const taskDeletedSince = new Set<string>();

    /**
     * Only browsing and search need the full directory. After an access change
     * recheck just the sidebar unless a directory is on screen. In either case
     * one publish includes the tasks and the caller's memberships. Newer task
     * versions and membership changes heard during the read take precedence.
     */
    const taskDirectoryRead = (): void => {
        if (!sidebarTasks || directoryComplete || (!taskAccessPending && directoryReaders === 0))
            return;
        refetchCoalesced("tasks:directory", async () => {
            const all = directoryReaders > 0;
            if (!sidebarTasks || directoryComplete || (!taskAccessPending && !all)) return;
            const revision = taskCatalogRevision;
            const started = taskMembershipChange;
            const before = new Set(groupsStore.getState().tasks.map((task) => task.id));
            const signal = deadlineSignal(SNAPSHOT_RESPONSE_TIMEOUT_MS);
            const answer = all
                ? await client.listTasks({ scope: "all", signal })
                : await client
                      .getDesktopBootstrap({
                          view: "sidebar",
                          toolView: "labels",
                          ...processView,
                          signal,
                      })
                      .then((bootstrap) => ({
                          tasks: bootstrap.tasks ?? [],
                          memberships: bootstrap.taskMemberships ?? [],
                      }));
            if (closed || revision !== taskCatalogRevision) return;
            const state = groupsStore.getState();
            const readable = new Map(answer.tasks.map((task) => [task.id, task]));
            const changed = (id: string): boolean => (taskMembershipChanges.get(id) ?? 0) > started;
            const tasks: Task[] = [];
            const asked = new Set<string>();
            for (const task of state.tasks) {
                const read = readable.get(task.id);
                if (!read) {
                    if (
                        !taskAccessPending ||
                        !before.has(task.id) ||
                        taskCreations.has(task.id) ||
                        changed(task.id)
                    )
                        tasks.push(task);
                    else if (sessions.has(task.agent.id)) {
                        // One that is open is asked about, and goes by its own
                        // answer: whether it was lost or is only not listed here.
                        tasks.push(task);
                        asked.add(task.id);
                        taskRefetch(task.id);
                    }
                    continue;
                }
                readable.delete(task.id);
                if (!taskAccessPending && read.version <= task.version) tasks.push(task);
                else {
                    const latest = task.version > read.version ? task : read;
                    tasks.push(
                        taskOwned({
                            ...latest,
                            ...("canEdit" in read ? { canEdit: read.canEdit } : {}),
                            ...("canArchive" in read ? { canArchive: read.canArchive } : {}),
                            agent: agentCarriedNewest(latest.agent),
                        }),
                    );
                }
            }
            for (const task of readable.values())
                if (!taskDeletedSince.has(task.id)) tasks.push(taskOwned(task));
            const ids = new Set(tasks.map((task) => task.id));
            const taskMemberships = [
                ...answer.memberships.filter(({ taskId }) => ids.has(taskId) && !changed(taskId)),
                ...state.taskMemberships.filter(
                    ({ taskId }) => (changed(taskId) || asked.has(taskId)) && ids.has(taskId),
                ),
            ];
            directoryComplete = all;
            taskAccessPending = false;
            groupsStore.setState(taskCreationsOver(tasks, taskMemberships));
            taskOwnersEnsure(tasks);
            publishGroups();
        });
    };

    /**
     * Whether the agent is a team task's. Its finished turn chimes only for the members the
     * host marks, through their own membership; a standalone daemon marks no membership, so
     * its tasks keep chiming when their turn finishes.
     */
    const teamTaskAgent = (agentId: string): boolean => {
        const task = groupsStore.getState().tasks.find((entry) => entry.agent.id === agentId);
        if (task === undefined) return false;
        return task.ownerUserId !== null || (taskMembershipOf(task.id)?.userId ?? null) !== null;
    };

    /** Follows whether each agent's turn is ending without a reply, open here or not. */
    const skippedAgentsFollow = (event: HappyAgentEvent): void => {
        switch (event.type) {
            case "message.created":
            case "message.updated": {
                const { agentId, message } = event.payload;
                if (message.role !== "agent") return;
                if (messageProblem(message) === undefined && messageSkipsTurn(message))
                    skippedAgents.add(agentId);
                else skippedAgents.delete(agentId);
                return;
            }
            case "run.started":
            case "run.boundary":
            case "agent.removed":
                skippedAgents.delete(event.payload.agentId);
                return;
        }
    };

    const taskMembershipRemove = (taskId: string): void => {
        taskMembershipChanged(taskId);
        const creation = taskCreations.get(taskId);
        if (creation !== undefined) creation.membershipObserved = true;
        if (!groupsStore.getState().taskMemberships.some((entry) => entry.taskId === taskId))
            return;
        groupsStore.setState((state) => ({
            taskMemberships: state.taskMemberships.filter((entry) => entry.taskId !== taskId),
        }));
        publishGroups();
    };

    /**
     * Lets go of a task the host deleted for good, with the caller's place in
     * it: its row goes, which closes it wherever it is open.
     */
    const taskDrop = (taskId: string): void => {
        taskMembershipChanged(taskId);
        const state = groupsStore.getState();
        const agentId = state.tasks.find((entry) => entry.id === taskId)?.agent.id;
        // One this connection never held may be named elsewhere all the same.
        taskAccessTell({ taskId, ...(agentId === undefined ? {} : { agentId }) });
        if (
            !state.tasks.some((entry) => entry.id === taskId) &&
            !state.taskMemberships.some((entry) => entry.taskId === taskId)
        )
            return;
        groupsStore.setState((current) => ({
            tasks: current.tasks.filter((entry) => entry.id !== taskId),
            taskMemberships: current.taskMemberships.filter((entry) => entry.taskId !== taskId),
        }));
        publishGroups();
    };
    /** Whether the reader may still read a task this connection does not hold. */
    const taskCheck = (taskId: string): void =>
        refetchCoalesced(`task-check:${taskId}`, async () => {
            try {
                await client.getTask(taskId, {
                    signal: deadlineSignal(SNAPSHOT_RESPONSE_TIMEOUT_MS),
                });
            } catch (error) {
                if (!readLost(error)) throw error;
                taskAccessTell({ taskId });
            }
        });

    /** What names tasks elsewhere, told of those that go. */
    const taskAccessListeners = new Set<(lost: TaskLost | null) => void>();
    const taskAccessTell = (lost: TaskLost | null): void => {
        for (const listener of [...taskAccessListeners]) listener(lost);
    };
    let taskAccessDoubted: ReturnType<typeof setTimeout> | undefined;
    /** Events were missed, any of which may have said that a task went. */
    let taskAccessGapped = false;
    /** Some task may have gone, without the server naming it. */
    const taskAccessDoubt = (): void => {
        if (taskAccessListeners.size === 0) return;
        taskAccessDoubted ??= setTimeout(() => {
            taskAccessDoubted = undefined;
            if (!closed) taskAccessTell(null);
        }, TASK_ACCESS_SETTLE_MS);
    };
    /** Any task may have gone or come: those held are read again. */
    const taskAccessChanged = (): void => {
        taskAccessDoubt();
        if (sidebarTasks) {
            taskCatalogRevision++;
            taskAccessPending = true;
            directoryComplete = false;
            taskDirectoryRead();
        } else taskAccessRefetch();
    };

    /**
     * Who may read and change which tasks follows Happy Cloud's policies, and a
     * change to them bumps no task's version. The reader's tasks are read again,
     * so one they lost goes, one they were given back is listed, and an open one
     * can be changed, or only looked at, from now on.
     */
    const taskAccessRefetch = (): void =>
        refetchCoalesced("tasks:access", async () => {
            const joined = groupsStore
                .getState()
                .taskMemberships.map(({ taskId }) => taskId)
                .filter((taskId) => !taskCreations.has(taskId));
            const answer = await client.listTasks({
                scope: "joined",
                signal: deadlineSignal(SNAPSHOT_RESPONSE_TIMEOUT_MS),
            });
            publishDefer(() => {
                const readable = new Set(answer.tasks.map(({ id }) => id));
                for (const taskId of joined) if (!readable.has(taskId)) taskDrop(taskId);
                for (const task of answer.tasks)
                    taskResponseAdopt({
                        task,
                        membership:
                            answer.memberships.find(({ taskId }) => taskId === task.id) ?? null,
                    });
                // One opened without having been joined is not in that list. What was
                // read of it is held after it is closed, so that one is asked about too.
                for (const { id, agent } of groupsStore.getState().tasks)
                    if (!readable.has(id) && sessions.has(agent.id)) taskRefetch(id);
            });
        });

    /** Repeats a read the server did not answer until it answers or refuses. */
    const readRetried = async <T>(
        read: (signal: AbortSignal) => Promise<T>,
    ): Promise<T | undefined> => {
        let delay = INITIAL_RECONNECT_MS;
        while (!rootController.signal.aborted) {
            try {
                return await read(deadlineSignal(SNAPSHOT_RESPONSE_TIMEOUT_MS));
            } catch (error) {
                if (rootController.signal.aborted) return undefined;
                if (!cloudRetryable(error)) throw error;
                await wait(delay, rootController.signal);
                delay = reconnectMsNext(delay);
            }
        }
        return undefined;
    };

    const teammateListed = (user: {
        readonly id: string;
        readonly name: string;
        readonly role?: string | null | undefined;
        readonly photo: { readonly thumbhash: string } | null;
    }): HappyAgentTeammate => ({
        id: user.id,
        name: user.name,
        ...(user.role == null ? {} : { role: user.role }),
        ...(user.photo === null
            ? {}
            : {
                  imageUrl: happyAgentImageUrl(
                      endpoint,
                      `/v0/users/${encodeURIComponent(user.id)}/photo`,
                      user.photo.thumbhash,
                  ),
              }),
    });

    /** Lists someone who joined since the bootstrap; saving their profile announces them. */
    const teammateArrived = async (userId: string): Promise<void> => {
        const answer = await readRetried((signal) => client.getUsers([userId], { signal }));
        const user = answer?.users.find((candidate) => candidate.id === userId);
        if (user === undefined || teammates.some((teammate) => teammate.id === userId)) return;
        teammates = [...teammates, teammateListed(user)].sort((left, right) =>
            left.name < right.name ? -1 : left.name > right.name ? 1 : 0,
        );
        publishGroups();
    };

    // A burst needs at most one more read after the one in flight. A new bootstrap
    // supersedes both. Initial loads can join the current attempt without waiting for retries.
    type ConfigReload = { again: boolean; read?: Promise<DaemonConfig> };
    let configReload: ConfigReload | undefined;
    const configFetch = (signal: AbortSignal) =>
        client.getConfig({ signal }).then((answer) => answer.config);
    const reloadConfig = async (): Promise<void> => {
        if (configReload) {
            configReload.again = true;
            return;
        }
        const reload: ConfigReload = { again: false };
        configReload = reload;
        const latest = async (signal: AbortSignal): Promise<DaemonConfig> => {
            reload.again = false;
            const value = await configFetch(signal);
            if (configReload !== reload) return config ?? value;
            if (reload.again) return latest(deadlineSignal(SNAPSHOT_RESPONSE_TIMEOUT_MS));
            configReload = undefined;
            configAdopt(value);
            return value;
        };
        try {
            await readRetried((signal) => {
                if (configReload !== reload) return Promise.resolve(undefined);
                return (reload.read = latest(signal));
            });
        } finally {
            if (configReload === reload) configReload = undefined;
        }
        publishGroups();
        for (const entry of sessions.values()) publishSession(entry);
    };

    /** Applies one event; what it changes is published with the rest of its burst. */
    const applyEventNow = (event: HappyAgentEvent): void =>
        publishDefer(() => applyEventPayload(happyCloud ? eventCloud(event, agentOwned) : event));

    const applyEventPayload = (event: HappyAgentEvent): void => {
        // Happy Cloud's repository events are not in the protocol package's union.
        const cloudEvent = event as unknown as { readonly type: string; readonly payload: unknown };
        if (cloudEvent.type === "repository.updated") {
            repositoryUpdated(cloudEvent.payload);
            return;
        }
        if (happyCloud && cloudEvent.type === "policies.changed") {
            taskAccessChanged();
            return;
        }
        // One that names no quest says that some became private, or came back.
        if (happyCloud && cloudEvent.type === "quests.changed") {
            if (questHintRead(event).questId === null) taskAccessChanged();
            return;
        }
        // The agent policies took the reader's conversation with a bot from
        // them, or gave it back: it stays listed and readable, and takes
        // nothing new while disabled.
        if (happyCloud && cloudEvent.type === "bot.access.changed") {
            const access = botAccessChangedRead(cloudEvent.payload);
            const held = access === undefined ? undefined : botOf(access.botId);
            if (access === undefined || held === undefined) return;
            const bot: ClusterBot = { ...held, disabledAt: access.disabledAt };
            groupsStore.setState((state) => ({ bots: replaceResource(state.bots, bot) }));
            publishGroups();
            return;
        }
        if (happyCloud && cloudEvent.type === "message.reactions.updated") {
            const change = happyReactionsChangeRead(cloudEvent.payload);
            const agentId = (cloudEvent.payload as { readonly agentId?: unknown } | null)?.agentId;
            if (change === undefined || typeof agentId !== "string") return;
            // One for a message not held yet, such as while its history is read, waits for it.
            reactionsKeeper?.changed(
                { ...change, messageId: reactionKey(agentId, change.messageId) },
                sessions.get(agentId)?.messages.has(change.messageId) === true,
            );
            return;
        }
        const eventAgentId = agentIdOfEvent(event);
        const hydratingEntry = eventAgentId === undefined ? undefined : sessions.get(eventAgentId);
        if (hydratingEntry?.hydrating === true) {
            hydratingEntry.bufferedEvents.push(event);
            // The sidebar row shows the agent itself, so it moves on now; the loading session
            // keeps its own until the replay. Replayed after the load, the same version is a
            // no-op unless the snapshot put back an older one.
            if (event.type !== "agent.updated") return;
        }
        switch (event.type) {
            case "project.created": {
                const { project } = event.payload;
                const held = groupsStore.getState().projects.find(({ id }) => id === project.id);
                if (held !== undefined && !versionNewer(project, held)) return;
                groupsStore.setState((state) => ({
                    projects: replaceResource(state.projects, {
                        ...project,
                        agents: project.agents.map(agentCarriedNewest),
                    }),
                }));
                publishGroups([{ type: "project_added", projectId: project.id }]);
                background(renewGitWatch());
                return;
            }
            case "project.updated": {
                const current = groupsStore
                    .getState()
                    .projects.find((project) => project.id === event.payload.projectId);
                if (current === undefined || current.version !== event.payload.previousVersion) {
                    projectRefetch(event.payload.projectId);
                    return;
                }
                const project = {
                    ...applyChanges(current, event.payload.changes),
                    version: event.payload.version,
                };
                if (
                    !ownerUpdate("project", project.id, (held) => ownerResourceMerge(held, project))
                )
                    groupsStore.setState((state) => ({
                        projects: ownerResourceReplace(state.projects, project),
                    }));
                publishGroups();
                return;
            }
            case "workspace.created": {
                const created = event.payload.workspace;
                const held = workspaceOf(created.id);
                if (held !== undefined && !versionNewer(created, held)) return;
                groupsStore.setState((state) => ({
                    workspaces: replaceResource(state.workspaces, {
                        ...created,
                        agents: created.agents.map(agentCarriedNewest),
                    }),
                }));
                // A bot's workspace is announced by `bot.created`, which carries
                // the bot the row is actually made of. There is no project for
                // this delta to name, so none is published.
                publishGroups(
                    created.projectId === null
                        ? []
                        : [
                              {
                                  type: "workspace_added",
                                  projectId: created.projectId,
                                  workspaceId: created.id,
                              },
                          ],
                );
                background(renewGitWatch());
                return;
            }
            case "bot.created": {
                const { bot } = event.payload;
                const held = botOf(bot.id);
                if (held !== undefined && !versionNewer(bot, held)) return;
                groupsStore.setState((state) => ({
                    bots: replaceResource(state.bots, {
                        ...bot,
                        agent: agentCarriedNewest(bot.agent),
                    }),
                    chiefOfStaff: state.chiefOfStaff ?? chiefOfStaffListed([bot]),
                }));
                publishGroups([{ type: "bot_added", botId: bot.id, workspaceId: bot.workspaceId }]);
                return;
            }
            case "bot.updated": {
                const current = botOf(event.payload.botId);
                // The bot is not held yet, so there is no version chain to
                // extend: ask for it whole, exactly as a workspace does.
                if (current === undefined) {
                    const { botId } = event.payload;
                    refetchCoalesced(`bot:${botId}`, () =>
                        client
                            .getBot(botId, { signal: deadlineSignal(SNAPSHOT_RESPONSE_TIMEOUT_MS) })
                            .then(({ bot }) => {
                                adoptBot(bot);
                                groupsStore.setState((state) => ({
                                    chiefOfStaff:
                                        state.chiefOfStaff?.botId === bot.id &&
                                        state.chiefOfStaff.name !== bot.name
                                            ? { botId: state.chiefOfStaff.botId, name: bot.name }
                                            : (state.chiefOfStaff ?? chiefOfStaffListed([bot])),
                                }));
                                publishGroups();
                            }),
                    );
                    return;
                }
                const bot = {
                    ...applyChanges(current, event.payload.changes),
                    version: event.payload.version,
                };
                if (!ownerUpdate("bot", bot.id, () => bot))
                    groupsStore.setState((state) => ({
                        bots: replaceResource(state.bots, botOwned(bot)),
                    }));
                const { name } = event.payload.changes;
                const chief = groupsStore.getState().chiefOfStaff;
                if (name !== undefined && chief?.botId === bot.id && chief.name !== name)
                    groupsStore.setState({ chiefOfStaff: { botId: chief.botId, name } });
                publishGroups();
                return;
            }
            case "task.created": {
                const held = taskOf(event.payload.task.id);
                if (
                    sidebarTasks &&
                    !held &&
                    !directoryComplete &&
                    directoryReaders === 0 &&
                    !taskMembershipOf(event.payload.task.id)
                )
                    return;
                if (held !== undefined && !versionNewer(event.payload.task, held)) {
                    // The copy held is as new; only the caller's own answers are still unread.
                    taskRefetch(held.id);
                    return;
                }
                const task = {
                    ...event.payload.task,
                    agent: agentCarriedNewest(event.payload.task.agent),
                };
                // What the caller may do is their own answer, which the event
                // may leave out: the answer held stands, else the owner may do
                // both. The task is listed at once and read whole for the rest.
                const owned =
                    task.ownerUserId != null && task.ownerUserId === currentUserId
                        ? true
                        : undefined;
                const canArchive = task.canArchive ?? held?.canArchive ?? owned;
                const canEdit = task.canEdit ?? held?.canEdit ?? owned;
                groupsStore.setState((state) => ({
                    tasks: replaceResource(state.tasks, {
                        ...task,
                        ...(canArchive === undefined ? {} : { canArchive }),
                        ...(canEdit === undefined ? {} : { canEdit }),
                    }),
                }));
                taskOwnersEnsure([task]);
                publishGroups();
                taskRefetch(task.id);
                return;
            }
            case "task.updated": {
                const current = taskOf(event.payload.taskId);
                // Changes to a task outside the sidebar cannot change its rows.
                // A join or an unarchive can bring it back into view.
                if (
                    sidebarTasks &&
                    !current &&
                    !directoryComplete &&
                    directoryReaders === 0 &&
                    !taskMembershipOf(event.payload.taskId) &&
                    event.payload.changes.status !== "active"
                )
                    return;
                if (current === undefined || current.version !== event.payload.previousVersion) {
                    taskRefetch(event.payload.taskId);
                    return;
                }
                const updated: Task = {
                    ...applyChanges(current, event.payload.changes),
                    version: event.payload.version,
                };
                if (!ownerUpdate("task", updated.id, () => updated))
                    groupsStore.setState((state) => ({
                        tasks: replaceResource(state.tasks, updated),
                    }));
                taskOwnersEnsure([updated]);
                publishGroups();
                return;
            }
            case "task.joined":
            case "task.reordered":
                taskMembershipAdopt(event.payload.membership);
                if (taskOf(event.payload.membership.taskId) === undefined)
                    taskRefetch(event.payload.membership.taskId);
                return;
            case "task.membership.updated": {
                const { membership } = event.payload;
                const previous = taskMembershipOf(membership.taskId);
                taskMembershipAdopt(membership);
                const task = taskOf(membership.taskId);
                if (task === undefined) {
                    taskRefetch(membership.taskId);
                    return;
                }
                // A team member's task chimes when their own mark appears: the host marks
                // only the members involved in it, and no longer the agent everyone shares.
                if (
                    membership.userId !== null &&
                    previous?.unread == null &&
                    membership.unread != null &&
                    task.agent.parentAgentId === null &&
                    !skippedAgents.has(task.agent.id)
                )
                    options.onTopLevelSessionFinished?.(
                        task.agent.id,
                        () => !closed && taskMembershipOf(membership.taskId)?.unread != null,
                    );
                return;
            }
            case "task.left":
                // Happy Cloud says the same to those a private task was taken from.
                if (happyCloud) {
                    const { taskId } = event.payload.membership;
                    const task = taskOf(taskId);
                    if (task === undefined) taskCheck(taskId);
                    else taskRefetch(taskId);
                    // Where it is open, that read says which it was, and takes the
                    // membership or the whole task: its page can then say so.
                    if (task !== undefined && sessions.has(task.agent.id)) return;
                }
                taskMembershipRemove(event.payload.membership.taskId);
                return;
            case "task.deleted":
                taskDeletedSince.add(event.payload.taskId);
                taskDrop(event.payload.taskId);
                return;
            case "workspace.updated": {
                const current = workspaceOf(event.payload.workspaceId);
                if (current === undefined || current.version !== event.payload.previousVersion) {
                    workspaceRefetch(event.payload.workspaceId);
                    return;
                }
                const workspace = {
                    ...applyChanges(current, event.payload.changes),
                    version: event.payload.version,
                };
                if (
                    !ownerUpdate("workspace", workspace.id, (held) =>
                        ownerResourceMerge(held, workspace),
                    )
                )
                    groupsStore.setState((state) => ({
                        workspaces: ownerResourceReplace(state.workspaces, workspace),
                    }));
                publishGroups();
                gitWatchReadyRenew(current, workspace);
                return;
            }
            case "agent.created": {
                const { agent } = event.payload;
                // A creation is a whole copy, and a redelivered one is as old as it ever was.
                const held = agentOf(agent.id);
                if (held !== undefined && !versionNewer(agent, held)) return;
                replaceAgent(agent);
                publishGroups([{ type: "session_added", sessionId: agent.id }]);
                return;
            }
            case "agent.updated": {
                const current = agentOf(event.payload.agentId);
                if (current === undefined) {
                    if (
                        sidebarTasks &&
                        !directoryComplete &&
                        directoryReaders === 0 &&
                        !sessions.has(event.payload.agentId)
                    )
                        return;
                    if (!untrackedAgents.has(event.payload.agentId)) {
                        refetchAgent(event.payload.agentId);
                    }
                    return;
                }
                untrackedAgents.delete(event.payload.agentId);
                // A redelivery of the version already held, often the one a mutation response
                // adopted first, is no gap.
                if (current.version === event.payload.version) return;
                if (current.version !== event.payload.previousVersion) {
                    refetchAgent(event.payload.agentId);
                    return;
                }
                const next = {
                    ...applyChanges(current, event.payload.changes),
                    version: event.payload.version,
                };
                if (agentChangesOnlyTimestamp(current, event.payload.changes)) {
                    quietAgentStore(next);
                    return;
                }
                replaceAgent(next);
                return;
            }
            case "agent.context.updated": {
                const entry = sessions.get(event.payload.agentId);
                if (entry !== undefined) {
                    entry.context = event.payload.context;
                    captureLatestIdleRunFinalContext(entry);
                    publishSession(entry);
                }
                return;
            }
            case "agent.draft.updated":
                adoptDraft(event.payload.agentId, event.payload.draft);
                return;
            case "agent.slash_commands.updated": {
                const entry = sessions.get(event.payload.agentId);
                if (entry !== undefined) {
                    entry.slashCommands = event.payload.slashCommands;
                    publishSession(entry);
                }
                return;
            }
            case "run.started":
                acceptMessages(
                    event.payload.agentId,
                    event.payload.acceptedMessageIds,
                    event.payload.run.id,
                );
                updateRun(event.payload.agentId, event.payload.run);
                return;
            case "run.boundary":
                updateRun(event.payload.agentId, event.payload.finishedRun, false);
                acceptMessages(
                    event.payload.agentId,
                    event.payload.acceptedMessageIds,
                    event.payload.startedRun.id,
                );
                updateRun(event.payload.agentId, event.payload.startedRun);
                messageStreamsSettle(event.payload.agentId, event.payload.finishedRun.id);
                return;
            case "run.finished":
                updateRun(event.payload.agentId, event.payload.run);
                messageStreamsSettle(event.payload.agentId, event.payload.run.id);
                trimHistory(event.payload.agentId);
                return;
            case "message.created":
            case "message.updated":
            case "message.partial": {
                const { agentId, runId } = event.payload;
                const message = messageAdmit(agentId, event.payload.message, runId);
                if (message === undefined) {
                    const entry = sessions.get(agentId);
                    if (entry !== undefined) publishSession(entry);
                } else if (event.type === "message.created") createMessage(agentId, message, runId);
                else if (event.type === "message.updated")
                    updateMessageSnapshot(agentId, message, event.payload.runId, event.payload.seq);
                else updateMessagePartial(agentId, message, event.payload.runId, event.payload.seq);
                return;
            }
            case "message.delta":
                appendMessageDelta(event.payload);
                return;
            case "message.deleted": {
                knownUserMessageIds.delete(event.payload.messageId);
                const entry = sessions.get(event.payload.agentId);
                entry?.commandStatuses?.forget(event.payload.messageId);
                entry?.messages.delete(event.payload.messageId);
                entry?.invalidMessages.delete(event.payload.messageId);
                reactionsSweep();
                if (entry !== undefined) {
                    clearUserIndex(entry);
                    for (const message of entry.messages.values())
                        indexMessageUser(entry, message.message);
                }
                // Its stream takes nothing more until a `message.created` starts it again.
                entry?.messageStreams.set(event.payload.messageId, { status: "deleted" });
                entry?.deltaGapMessageIds.delete(event.payload.messageId);
                if (entry !== undefined) publishSession(entry);
                return;
            }
            case "question.created":
                updateQuestion(event.payload.question.agentId, event.payload.question);
                return;
            case "question.updated":
                for (const entry of sessions.values()) {
                    if (
                        entry.question?.id === event.payload.questionId ||
                        entry.agent?.pendingQuestionId === event.payload.questionId
                    ) {
                        if (
                            entry.question === undefined ||
                            entry.question === null ||
                            entry.question.version !== event.payload.previousVersion
                        ) {
                            refetchCoalesced(`question:${entry.id}`, () => {
                                const before = entry.question;
                                return client
                                    .getPendingQuestion(entry.id, {
                                        signal: deadlineSignal(SNAPSHOT_RESPONSE_TIMEOUT_MS),
                                    })
                                    .then(({ question }) => {
                                        if (
                                            // A question asked meanwhile is newer than none.
                                            (question === null && entry.question === before) ||
                                            entry.question === undefined ||
                                            entry.question === null ||
                                            (question !== null &&
                                                shouldAdoptVersion(entry.question, question))
                                        ) {
                                            entry.question = question;
                                            publishSession(entry);
                                        }
                                    });
                            });
                            continue;
                        }
                        entry.question = {
                            ...applyChanges(entry.question, event.payload.changes),
                            version: event.payload.version,
                        };
                        publishSession(entry);
                    }
                }
                return;
            case "process.started":
                {
                    const entry = sessions.get(event.payload.process.agentId);
                    if (entry !== undefined) updateActivityProcess(entry, event.payload.process);
                }
                return;
            case "process.updated":
            case "process.exited": {
                const entry = sessionOwningProcess(event.payload.processId);
                if (entry !== undefined) patchActivityProcess(entry, event.payload);
                return;
            }
            case "config.updated":
                background(reloadConfig());
                return;
            case "git.updated": {
                const { git, workspaceId } = event.payload;
                const current = gitStates.get(workspaceId);
                if (current && !current.invalidated && current.current.scannedAt >= git.scannedAt)
                    return;
                gitStates.set(workspaceId, gitSnapshotStateUpdate(gitStates.get(workspaceId), git));
                gitFactsStore(workspaceId, git.facts);
                publishGroups();
                return;
            }
            case "files.updated": {
                const delta: GroupDelta = {
                    type: "files_changed",
                    workspaceId: event.payload.workspaceId,
                    paths: event.payload.paths,
                };
                publishGroupDeltas([delta]);
                return;
            }
            case "profile.updated":
                if (event.payload.userId !== undefined) {
                    const userId = event.payload.userId;
                    background(users.refresh([userId]));
                    // A teammate nothing on screen has read yet is read now, so
                    // `@` offers the name they just chose.
                    if (
                        !users.profiles.has(userId) &&
                        teammates.some((teammate) => teammate.id === userId)
                    )
                        background(users.ensure([userId]));
                    if (
                        happyCloud &&
                        config !== undefined &&
                        !teammates.some((teammate) => teammate.id === userId)
                    )
                        background(teammateArrived(userId));
                    if (currentUserId === undefined || event.payload.userId === currentUserId) {
                        background(reloadViewerProfile());
                    }
                } else {
                    background(reloadViewerProfile());
                }
                return;
            case "secret.created":
            case "secret.updated":
            case "secret.attached":
            case "secret.detached":
            case "secret.removed":
            case "terminal.created":
            case "terminal.updated":
                return;
        }
    };

    const updateRun = (agentId: string, run: Run, publish = true): void => {
        const entry = sessions.get(agentId);
        if (entry === undefined) return;
        const current = entry.runs.get(run.id);
        if (current !== undefined && current.status !== "running" && run.status === "running") {
            return;
        }
        entry.runs.set(run.id, run);
        entry.runsOrdered = undefined;
        captureRunFinalContext(entry, run);
        if (publish) publishSession(entry);
    };

    /**
     * A session follows its stream whether or not anyone reads it, so its runs would pile up for
     * as long as it works. Past a page, the oldest go, and are read again only if someone scrolls
     * back to them. A session on screen keeps up to two pages, and lets go only while every
     * reader is at its newest content and no older page is on its way, so nothing a reader is
     * looking at, or is about to be shown, disappears.
     */
    const trimHistory = (agentId: string): void => {
        const entry = sessions.get(agentId);
        if (entry === undefined || entry.loadingMore) return;
        const watched = entry.subscribers.size > 0;
        if (watched && [...entry.subscribers].some((subscriber) => !subscriber.following)) return;
        const ordered = runsOrderedOf(entry);
        if (ordered.length <= DEFAULT_HISTORY_LIMIT * (watched ? 2 : 1)) return;
        const dropped = new Set(
            ordered.slice(0, ordered.length - DEFAULT_HISTORY_LIMIT).map((run) => run.id),
        );
        for (const id of dropped) {
            entry.runs.delete(id);
            entry.runFinalContextTokens.delete(id);
        }
        for (const [id, invalid] of entry.invalidMessages)
            if (invalid.runId !== null && dropped.has(invalid.runId))
                entry.invalidMessages.delete(id);
        for (const [id, message] of entry.messages) {
            if (message.runId === null || !dropped.has(message.runId)) continue;
            entry.messages.delete(id);
            knownUserMessageIds.delete(id);
            entry.messageStreams.delete(id);
            entry.deltaGapMessageIds.delete(id);
        }
        entry.runsOrdered = undefined;
        entry.hasMore = true;
        if (entry.gap !== undefined && !entry.runs.has(entry.gap.runId)) entry.gap = undefined;
        reactionsSweep();
        clearUserIndex(entry);
        for (const { message } of entry.messages.values()) indexMessageUser(entry, message);
        if (watched) publishSession(entry);
    };

    interface ModeRefetchOptions {
        readonly expectedRoute?: {
            readonly providerId: string;
            readonly modelId: string;
        };
        readonly modeRevision?: number;
        readonly reconcileDraft?: boolean;
    }

    const modeRefetches = new Map<string, { again: boolean; options?: ModeRefetchOptions }>();

    const adoptMessageMode = (agentId: string, mode: MessageMode | null): void => {
        const entry = sessions.get(agentId);
        if (entry === undefined && agentOf(agentId) === undefined) return;
        modeRevisions.set(agentId, (modeRevisions.get(agentId) ?? 0) + 1);
        if (entry !== undefined) entry.mode = mode;
        const previous = agentModes.get(agentId);
        agentModes.set(agentId, mode);
        // Every user message restates its mode; the rows only change when it does.
        const rowsChanged =
            previous == null || mode === null
                ? (previous == null) !== (mode === null)
                : !modesEqual(previous, mode);
        if (mode !== null) {
            if (unhydratedDraftModes.has(agentId) && !intendedModes.has(agentId)) {
                unhydratedDraftModes.delete(agentId);
                reconcileUnhydratedDraftMode(
                    agentId,
                    config !== undefined ? modeOf(config, agentDrafts.get(agentId), mode) : mode,
                );
                unhydratedDraftSaveFlush(agentId);
            } else {
                unhydratedDraftModes.delete(agentId);
            }
            const intended = intendedModes.get(agentId);
            if (intended !== undefined && modesEqual(intended, mode)) {
                intendedModes.delete(agentId);
            }
        }
        if (entry !== undefined) publishSession(entry);
        if (rowsChanged) publishGroups();
    };

    // Accepting a non-user message or resolving a failure card with a route switch costs one
    // GET /v0/agents/:id/mode read (coalesced per agent) because run.started, run.boundary,
    // and switchAndContinue do not inline the resulting stored mode.
    const refetchAgentMode = (agentId: string, options?: ModeRefetchOptions): void => {
        const active = modeRefetches.get(agentId);
        if (active !== undefined) {
            active.again = true;
            if (options !== undefined) {
                active.options = {
                    ...options,
                    modeRevision: options.modeRevision ?? modeRevisions.get(agentId),
                };
            }
            return;
        }
        const state: { again: boolean; options?: ModeRefetchOptions } = { again: false };
        modeRefetches.set(agentId, state);
        const modeRevision = options?.modeRevision ?? modeRevisions.get(agentId);
        background(
            client
                .getAgentMode(agentId, { signal: deadlineSignal(SNAPSHOT_RESPONSE_TIMEOUT_MS) })
                .then(({ mode }) => {
                    if (closed || rootController.signal.aborted) return;
                    // An older daemon that has not picked up the switchAndContinue
                    // lastMode fix still answers GET /v0/agents/:id/mode with the
                    // pre-switch route; keep the client's computed switched mode
                    // until every supported daemon writes lastMode on switch.
                    if (
                        options?.expectedRoute !== undefined &&
                        (mode === null ||
                            mode.providerId !== options.expectedRoute.providerId ||
                            mode.modelId !== options.expectedRoute.modelId)
                    ) {
                        return;
                    }
                    if (
                        modeRevisions.get(agentId) === modeRevision ||
                        (mode !== null && agentModes.get(agentId) == null)
                    ) {
                        adoptMessageMode(agentId, mode);
                        if (
                            options?.reconcileDraft === true &&
                            mode !== null &&
                            !intendedModes.has(agentId)
                        ) {
                            reconcileSwitchedDraftMode(agentId, mode);
                            const entry = sessions.get(agentId);
                            if (entry !== undefined) publishSession(entry);
                            publishGroups();
                        }
                    }
                })
                .finally(() => {
                    if (modeRefetches.get(agentId) === state) {
                        modeRefetches.delete(agentId);
                        if (state.again && !closed && !rootController.signal.aborted) {
                            refetchAgentMode(agentId, state.options);
                        }
                    }
                }),
        );
    };

    const switchedModeOf = (
        agentId: string,
        message: Message,
        runId: string | null,
        providerId: string,
        modelId: string,
    ): MessageMode | undefined => {
        const entry = sessions.get(agentId);
        let base: MessageMode | undefined;
        let latestCreatedAt = -Infinity;
        if (entry !== undefined) {
            for (const candidate of entry.messages.values()) {
                if (
                    candidate.message.role === "user" &&
                    (runId === null || candidate.runId === runId) &&
                    candidate.message.createdAt <= message.createdAt &&
                    candidate.message.createdAt >= latestCreatedAt
                ) {
                    latestCreatedAt = candidate.message.createdAt;
                    base = candidate.message.mode;
                }
            }
        }
        base ??=
            agentModes.get(agentId) ??
            agentDrafts.get(agentId)?.value ??
            (config !== undefined ? defaultMode(config) : undefined);
        if (base === undefined) return undefined;
        const reference = config?.providers[providerId]?.models.find(
            (candidate) => candidate.id === modelId,
        );
        const definition = config?.models[modelId];
        const efforts = reference?.efforts ?? definition?.efforts;
        const defaultEffort = reference?.defaultEffort ?? definition?.defaultEffort;
        const effort =
            efforts !== undefined && efforts.includes(base.effort)
                ? base.effort
                : (defaultEffort ?? base.effort);
        const tierSupported =
            base.serviceTier !== null &&
            (reference?.serviceTierOptions !== undefined
                ? reference.serviceTierOptions.some((option) => option.id === base.serviceTier)
                : definition?.serviceTierOptions !== undefined
                  ? definition.serviceTierOptions.some((option) => option.id === base.serviceTier)
                  : (definition?.serviceTiers ?? []).includes(base.serviceTier));
        return {
            effort,
            modelId,
            permissionMode: base.permissionMode,
            providerId,
            serviceTier: tierSupported ? base.serviceTier : null,
        };
    };

    const adoptFailureSwitch = (
        agentId: string,
        message: Message,
        runId: string | null,
        wasUnresolvedFailure: boolean,
    ): void => {
        if (message.role !== "service") return;
        const resolution = message.failure?.resolution;
        if (
            resolution?.action !== "switched" ||
            !("providerId" in resolution) ||
            !("modelId" in resolution)
        ) {
            return;
        }
        const switchKey = `${agentId}:${message.id}`;
        if (adoptedSwitchMessages.has(switchKey)) return;
        const switchRevision = pendingSwitchRevisions.get(switchKey);
        if (switchRevision === undefined && !wasUnresolvedFailure) {
            return;
        }
        pendingSwitchRevisions.delete(switchKey);
        rememberAdoptedSwitchMessage(switchKey);
        if (
            (switchRevision !== undefined &&
                (modeRevisions.get(agentId) ?? 0) !== switchRevision) ||
            intendedModes.has(agentId)
        ) {
            return;
        }
        intendedModes.delete(agentId);
        const switched = switchedModeOf(
            agentId,
            message,
            runId,
            resolution.providerId,
            resolution.modelId,
        );
        if (switched !== undefined) {
            adoptMessageMode(agentId, switched);
            reconcileSwitchedDraftMode(agentId, switched);
            const entry = sessions.get(agentId);
            if (entry !== undefined) publishSession(entry);
            publishGroups();
        }
        refetchAgentMode(agentId, {
            expectedRoute: {
                providerId: resolution.providerId,
                modelId: resolution.modelId,
            },
            modeRevision: modeRevisions.get(agentId),
            reconcileDraft: true,
        });
    };

    /** One focused read belongs to the particular summary the preview opened. */
    const toolDetailsRead = (agentId: string, messageId: string, callId: string): void => {
        const entry = sessions.get(agentId);
        const held = entry?.messages.get(messageId);
        if (closed || !entry || !held) return;
        const source = held.message.content.find(
            (item) => item.type === "tool_call" && item.id === callId,
        );
        if (source?.type !== "tool_call" || !source.detailsOmitted) return;
        const previous = held.toolDetails?.get(callId);
        if (previous && previous.kind !== "failed") return;
        const loading: TranscriptToolDetails = { kind: "loading", signal: sessionReads.signal };
        const set = (message: TranscriptMessage, value: TranscriptToolDetails): void => {
            entry.messages.set(messageId, {
                ...message,
                toolDetails: new Map(message.toolDetails).set(callId, value),
            });
            publishSession(entry);
        };
        set(held, loading);
        const finish = (result: TranscriptToolDetails): void => {
            const current = entry.messages.get(messageId);
            if (
                closed ||
                sessions.get(agentId) !== entry ||
                loading.signal.aborted ||
                current?.toolDetails?.get(callId) !== loading
            )
                return;
            set(current, result);
        };
        const signal = AbortSignal.any([
            sessionReads.signal,
            deadlineSignal(SNAPSHOT_RESPONSE_TIMEOUT_MS),
        ]);
        void client
            .getToolCall(agentId, messageId, callId, { signal })
            .then(({ tool }) => {
                if (tool.id !== callId || tool.name !== source.name || tool.detailsOmitted)
                    throw new UserError(t().desktop.connection.conversationOpenFailed);
                finish({ kind: "ready", tool });
            })
            .catch((error: unknown) => {
                finish({ kind: "failed", error: happyAgentUserError(error).message });
            });
    };

    /** Invalidate changed details here. Only an open preview asks for them again. */
    const toolDetailsReconcile = (entry: SessionEntry, previous: TranscriptMessage): void => {
        const current = entry.messages.get(previous.message.id);
        if (!current || !previous.toolDetails) return;
        const kept = new Map<string, TranscriptToolDetails>();
        for (const block of current.message.content) {
            if (block.type !== "tool_call" || !block.detailsOmitted) continue;
            const detail = previous.toolDetails.get(block.id);
            if (!detail) continue;
            const before = previous.message.content.find(
                (item) => item.type === "tool_call" && item.id === block.id,
            );
            if (before?.type !== "tool_call" || before.name !== block.name) continue;
            if (deepEqual(before, block) && !(detail.kind === "loading" && detail.signal.aborted))
                kept.set(block.id, detail);
        }
        if (kept.size) entry.messages.set(current.message.id, { ...current, toolDetails: kept });
    };

    const updateMessage = (agentId: string, message: Message, runId: string | null): void => {
        if (message.role === "user") sendConfirm(message.id);
        const entry = sessions.get(agentId);
        const current = entry?.messages.get(message.id)?.message;
        const wasUnresolvedFailure =
            current?.role === "service" &&
            current.failure !== undefined &&
            current.failure.resolution === undefined;
        // HTTP replies and stream events can arrive independently. Acceptance
        // is final for a message ID: a late send reply must not put it back in
        // the pending tail after run.started or run.boundary already took it.
        if (
            current?.role === "user" &&
            current.status === "accepted" &&
            message.role === "user" &&
            message.status === "pending"
        ) {
            return;
        }
        if (message.role === "user") {
            rememberUserMessageId(message.id);
            adoptMessageMode(agentId, message.mode);
        } else if (
            message.role === "service" &&
            message.failure?.resolution?.action === "switched"
        ) {
            adoptFailureSwitch(agentId, message, runId, wasUnresolvedFailure);
        } else if (
            message.role === "agent" &&
            message.metadata.senderAgentId !== undefined &&
            runId !== null &&
            agentModes.get(agentId) == null
        ) {
            refetchAgentMode(agentId);
        }
        if (entry === undefined) return;
        entry.invalidMessages.delete(message.id);
        const previous = entry.messages.get(message.id);
        entry.messages.set(message.id, { message, runId });
        if (previous?.toolDetails) toolDetailsReconcile(entry, previous);
        // A reaction announced before the message arrived waits for it here.
        reactionsAdopt(agentId, message);
        indexMessageUser(entry, message);
        publishSession(entry);
    };

    // The failed message comes back carrying its resolution; it keeps the run
    // it already belongs to, and the continued run arrives through events.
    const failureResolutionAdopt = (agentId: string, response: FailureResolutionResponse): void => {
        adoptAgent(response.agent);
        const entry = sessions.get(agentId);
        const message = messageAdmit(agentId, response.message, undefined);
        if (message === undefined) {
            if (entry !== undefined) publishSession(entry);
            return;
        }
        if (entry === undefined) {
            adoptFailureSwitch(agentId, message, null, false);
            return;
        }
        updateMessage(agentId, message, entry.messages.get(message.id)?.runId ?? null);
    };

    /** What `entry` holds of one agent message, as `agentMessageFollow` follows it. */
    const agentMessageOf = (entry: SessionEntry, messageId: string): AgentMessageFollowed => ({
        shown: entry.messages.get(messageId)?.message,
        stream: entry.messageStreams.get(messageId),
    });

    /** Whether the run of the copy shown has finished, so its stream takes nothing more. */
    const agentMessageRunFinished = (entry: SessionEntry, messageId: string): boolean => {
        const runId = entry.messages.get(messageId)?.runId;
        const run = runId == null ? undefined : entry.runs.get(runId);
        return run !== undefined && run.status !== "running";
    };

    /**
     * Follows one event of an agent message's stream and shows the copy it leaves. `false` when
     * the event changed nothing.
     */
    const agentMessageFollowNow = (
        entry: SessionEntry,
        agentId: string,
        messageId: string,
        runId: string | null,
        event: MessageStreamEvent,
    ): boolean => {
        const followed = agentMessageOf(entry, messageId);
        const next = agentMessageFollow(
            followed,
            agentMessageRunFinished(entry, messageId),
            event,
            now(),
        );
        if (next === followed) return false;
        if (next.stream === undefined) entry.messageStreams.delete(messageId);
        else entry.messageStreams.set(messageId, next.stream);
        if (next.stream?.status !== "live" || next.stream.dirtySince === null)
            entry.deltaGapMessageIds.delete(messageId);
        if (next.shown !== undefined && next.shown !== followed.shown) {
            const held = entry.messages.get(messageId);
            // A delta only continues the copy; anything else is a copy the server sent.
            if (event.type === "message.delta" && held !== undefined) {
                entry.messages.set(messageId, { ...held, message: next.shown });
                publishSession(entry);
            } else updateMessage(agentId, next.shown, runId ?? held?.runId ?? null);
        }
        return true;
    };

    /** A whole copy of a message: an agent's replaces its copy wholesale, whatever its `seq`. */
    const updateMessageSnapshot = (
        agentId: string,
        message: Message,
        runId: string,
        seq: number | undefined,
    ): void => {
        const entry = sessions.get(agentId);
        if (entry === undefined || message.role !== "agent") {
            entry?.deltaGapMessageIds.delete(message.id);
            updateMessage(agentId, message, runId);
            return;
        }
        agentMessageFollowNow(entry, agentId, message.id, runId, {
            type: "message.updated",
            payload: { agentId, runId, message, ...(seq === undefined ? {} : { seq }) },
        });
    };

    /**
     * A partial is the whole current copy of a message still streaming. It mends a copy a delta
     * skipped, and starts one this connection never saw; one older than the copy is ignored.
     */
    const updateMessagePartial = (
        agentId: string,
        message: Message,
        runId: string,
        seq: number,
    ): void => {
        const entry = sessions.get(agentId);
        if (entry === undefined || message.role !== "agent") return;
        agentMessageFollowNow(entry, agentId, message.id, runId, {
            type: "message.partial",
            payload: { agentId, runId, message, seq },
        });
    };

    const createMessage = (agentId: string, message: Message, runId: string | null): void => {
        const entry = sessions.get(agentId);
        const current = entry?.messages.get(message.id);
        if (current !== undefined) {
            /*
             * Hydration can replay a creation already represented by newer history. Only a
             * locally pending user send needs the durable creation to replace it.
             */
            if (current.pendingSend && message.role === "user") {
                updateMessage(agentId, message, runId);
            } else if (message.role === "user") {
                rememberUserMessageId(message.id);
                sendConfirm(message.id);
            }
            return;
        }
        if (entry === undefined || message.role !== "agent") {
            updateMessage(agentId, message, runId);
            return;
        }
        agentMessageFollowNow(entry, agentId, message.id, runId, {
            type: "message.created",
            payload: { agentId, runId, message },
        });
    };

    const acceptMessages = (
        agentId: string,
        messageIds: readonly string[],
        runId: string,
    ): void => {
        if (messageIds.length === 0) return;
        const entry = sessions.get(agentId);
        let nonUserAccepted = false;
        for (const messageId of messageIds) {
            // A placeholder the run accepted moves into it, as its message would.
            const invalid = entry?.invalidMessages.get(messageId);
            if (invalid !== undefined) {
                if (invalid.runId === null)
                    entry!.invalidMessages.set(messageId, { ...invalid, runId });
                continue;
            }
            const current = entry?.messages.get(messageId);
            if (current?.message.role === "user") {
                entry!.messages.set(messageId, {
                    message: {
                        ...current.message,
                        status: "accepted",
                        runId,
                    },
                    runId,
                });
                continue;
            }
            if (!knownUserMessageIds.has(messageId)) nonUserAccepted = true;
        }
        if (nonUserAccepted) refetchAgentMode(agentId);
        // The event handler installs the run that accepted these messages
        // before publishing. Until then they have no projectable run.
    };

    const appendMessageDelta = (
        payload: Extract<HappyAgentEvent, { type: "message.delta" }>["payload"],
    ): void => {
        const entry = sessions.get(payload.agentId);
        if (entry === undefined) return;
        // A session nobody watches still follows its stream: applying a delta to
        // the cached message is cheap, and only projection, which publishSession
        // skips for it, is costly. Reopening it then shows the live transcript
        // at once instead of waiting on a full history read.
        // A placeholder takes no text; the message's next snapshot is checked whole.
        if (entry.invalidMessages.has(payload.messageId)) return;
        const before = entry.messageStreams.get(payload.messageId);
        const wasDirty = before?.status === "live" && before.dirtySince !== null;
        if (
            !agentMessageFollowNow(entry, payload.agentId, payload.messageId, payload.runId, {
                type: "message.delta",
                payload,
            })
        )
            return;
        const next = entry.messageStreams.get(payload.messageId);
        if (next?.status !== "live" || next.dirtySince === null || wasDirty) return;
        reportDebug({
            detail: debugDetail({
                blockIndex: payload.blockIndex,
                messageId: payload.messageId,
                offset: payload.offset,
                seq: payload.seq,
                sessionId: payload.agentId,
            }),
            level: "warning",
            message: "Message delta skipped text; holding the stream for a whole copy",
            source: "sync",
        });
        deltaGapReread(entry);
    };

    /** How long a message a delta skipped waits for a whole copy before its session is read. */
    const deltaGapGraceMs = (): number =>
        sync.source.health()?.capabilities?.messagePartials === true
            ? MESSAGE_PARTIAL_GRACE_MS
            : DELTA_GAP_REREAD_MS;

    /**
     * Once a skipped delta's grace runs out, reads its session again for every message still
     * waiting for a whole copy: the read replaces their copies and lays the events since its
     * cursor on them. A `message.partial` or `message.updated` that lands first mends the copy and
     * nothing is read. Once per break: a message the read did not mend, whose stream still skips,
     * waits for its next whole copy. Unwatched, it is read when next opened.
     */
    const deltaGapReread = (entry: SessionEntry): void => {
        if (entry.deltaGapReread !== undefined) return;
        const grace = deltaGapGraceMs();
        const scheduledAt = now();
        const reread: Promise<void> = wait(grace, rootController.signal)
            .then(() => {
                if (entry.deltaGapReread === reread) entry.deltaGapReread = undefined;
                if (closed || rootController.signal.aborted || sessions.get(entry.id) !== entry)
                    return;
                // The wait is the clock: the grace has passed since it began, whatever `now` says.
                const at = Math.max(now(), scheduledAt + grace);
                let due = false;
                let waiting = false;
                for (const [messageId, stream] of entry.messageStreams) {
                    if (stream.status !== "live" || stream.dirtySince === null) continue;
                    if (entry.deltaGapMessageIds.has(messageId)) continue;
                    if (messageStreamRereadDue(stream, at, grace)) {
                        entry.deltaGapMessageIds.add(messageId);
                        due = true;
                    } else waiting = true;
                }
                if (due) {
                    if (entry.subscribers.size === 0) entry.reconcileRequired = true;
                    else background(requestSessionLoad(entry));
                } else if (waiting) deltaGapReread(entry);
            })
            .catch(() => undefined);
        entry.deltaGapReread = reread;
    };

    /**
     * A finished run's messages take no more deltas or partials. One a delta skipped that no
     * whole copy mended is read again from history now.
     */
    const messageStreamsSettle = (agentId: string, runId: string): void => {
        const entry = sessions.get(agentId);
        if (entry === undefined) return;
        let due = false;
        for (const [messageId, stream] of entry.messageStreams) {
            if (stream.status !== "live" || entry.messages.get(messageId)?.runId !== runId)
                continue;
            const settled = agentMessageSettle(agentMessageOf(entry, messageId), now()).stream!;
            entry.messageStreams.set(messageId, settled);
            if (messageStreamRereadDue(settled, now())) due = true;
        }
        if (!due) return;
        entry.reconcileRequired = true;
        if (entry.subscribers.size === 0) return;
        background(requestSessionLoad(entry));
    };

    const updateQuestion = (agentId: string, question: Question): void => {
        const entry = sessions.get(agentId);
        if (entry === undefined) return;
        if (
            entry.question !== undefined &&
            entry.question !== null &&
            !shouldAdoptVersion(entry.question, question)
        ) {
            return;
        }
        entry.question = question;
        publishSession(entry);
    };

    const processCommandsRead = (agentId: string): void => {
        const entry = sessions.get(agentId);
        if (
            closed ||
            !entry?.subscribers.size ||
            entry.processCommands instanceof AbortController ||
            !entry.activity?.processes.some((process) => process.commandOmitted)
        )
            return;
        const request = new AbortController();
        entry.processCommands = request;
        publishSession(entry);
        const signal = AbortSignal.any([
            request.signal,
            sessionReads.signal,
            deadlineSignal(SNAPSHOT_RESPONSE_TIMEOUT_MS),
        ]);
        const finish = (source?: AgentActivityResponse): void => {
            if (
                closed ||
                sessions.get(agentId) !== entry ||
                entry.processCommands !== request ||
                !entry.activity
            )
                return;
            const filled = commandsFilled(entry.activity, signal.aborted ? undefined : source);
            // Filling text keeps the same running owners and activity revision.
            // A concurrent recovery of live state can still land.
            entry.activity = filled;
            if (filled.processes.some((process) => process.commandOmitted))
                entry.processCommands = "failed";
            else delete entry.processCommands;
            publishSession(entry);
        };
        void client.getAgentActivity(agentId, { signal }).then(finish, () => finish());
    };

    const loadActivity = (entry: SessionEntry): Promise<void> => {
        if (entry.activityLoading !== undefined) return entry.activityLoading;
        const revision = entry.activityRevision;
        const running = client
            .getAgentActivity(entry.id, {
                signal: deadlineSignal(SNAPSHOT_RESPONSE_TIMEOUT_MS),
            })
            .then((activity) => {
                if (sessions.get(entry.id) !== entry || entry.activityRevision !== revision) return;
                setActivity(entry, activity);
                publishSession(entry);
            })
            .catch((error: unknown) => {
                if (!rootController.signal.aborted) {
                    for (const subscriber of entry.subscribers) subscriber.onError?.(error);
                }
            });
        const tracked = running.finally(() => {
            if (entry.activityLoading === tracked) entry.activityLoading = undefined;
        });
        entry.activityLoading = tracked;
        return tracked;
    };

    const recoverActivity = (entry: SessionEntry): void => {
        if (entry.subscribers.size > 0) background(loadActivity(entry));
        else entry.reconcileRequired = true;
    };

    const updateActivityProcess = (entry: SessionEntry, process: BackgroundProcess): void => {
        const activity = entry.activity;
        if (activity === undefined) {
            recoverActivity(entry);
            return;
        }
        const current = activity.processes.find((candidate) => candidate.id === process.id);
        if (!shouldAdoptVersion(current, process)) return;
        setActivity(entry, {
            ...activity,
            processes: [...replaceResource(activity.processes, process)],
        });
        publishSession(entry);
    };

    const sessionOwningProcess = (processId: string): SessionEntry | undefined => {
        const agentId = processOwners.get(processId);
        if (agentId !== undefined) {
            const entry = sessions.get(agentId);
            if (entry !== undefined) return entry;
        }
        for (const entry of sessions.values()) {
            if (entry.activity?.processes.some((process) => process.id === processId)) return entry;
        }
        return undefined;
    };

    const patchActivityProcess = (
        entry: SessionEntry,
        payload: Extract<HappyAgentEvent, { type: "process.updated" }>["payload"],
    ): void => {
        const current = entry.activity?.processes.find(
            (process) => process.id === payload.processId,
        );
        if (current === undefined || current.version !== payload.previousVersion) {
            recoverActivity(entry);
            return;
        }
        updateActivityProcess(entry, {
            ...applyChanges(current, payload.changes),
            version: payload.version,
        });
    };

    const recoverQuestion = (entry: SessionEntry): void => {
        if (entry.questionRecovery !== undefined) return;
        const running = (async (): Promise<void> => {
            let retryMs = INITIAL_RECONNECT_MS;
            let lastError: unknown;
            for (let attempt = 0; attempt < 5; attempt += 1) {
                if (
                    rootController.signal.aborted ||
                    sessions.get(entry.id) !== entry ||
                    entry.subscribers.size === 0 ||
                    entry.question !== undefined ||
                    entry.agent?.pendingQuestionId === null
                ) {
                    return;
                }
                try {
                    const response = await client.getPendingQuestion(entry.id, {
                        signal: deadlineSignal(SNAPSHOT_RESPONSE_TIMEOUT_MS),
                    });
                    if (sessions.get(entry.id) !== entry) return;
                    if (
                        (response.question === null &&
                            (entry.question === undefined || entry.question === null)) ||
                        (response.question !== null &&
                            (entry.question === undefined ||
                                entry.question === null ||
                                shouldAdoptVersion(entry.question, response.question)))
                    ) {
                        entry.question = response.question;
                        publishSession(entry);
                    }
                    return;
                } catch (error) {
                    if (rootController.signal.aborted) return;
                    lastError = error;
                }
                await wait(retryMs, rootController.signal).catch(() => undefined);
                retryMs = Math.min(retryMs * 2, MAXIMUM_RECONNECT_MS);
            }
            if (lastError !== undefined) {
                for (const subscriber of entry.subscribers) subscriber.onError?.(lastError);
            }
        })();
        const tracked = running.finally(() => {
            if (entry.questionRecovery === tracked) entry.questionRecovery = undefined;
            settleSessionIfIdle(entry);
        });
        entry.questionRecovery = tracked;
    };

    const updates = (signal: AbortSignal, after?: string) => {
        const open = (requestSignal: AbortSignal) =>
            client.updates({
                signal: requestSignal,
                ...(happyCloud ? compactTools : {}),
                ...(after === undefined ? {} : { after }),
            });
        return happyCloud ? cloudUpdates(signal, open) : open(signal);
    };

    const retryUpdates = (): void => {
        if (closed || rootController.signal.aborted) return;
        retryRequested = true;
        updatesAttemptController?.abort();
        retryWake?.();
        retryWake = undefined;
    };

    const reconnectPause = async (milliseconds: number): Promise<void> => {
        if (retryRequested) {
            retryRequested = false;
            return;
        }
        let wake!: () => void;
        const requested = new Promise<void>((resolve) => {
            wake = resolve;
            retryWake = resolve;
        });
        try {
            await Promise.race([wait(milliseconds, rootController.signal), requested]);
        } finally {
            if (retryWake === wake) retryWake = undefined;
            retryRequested = false;
        }
    };

    /**
     * What a daemon's health admits: whether it is ready, and speaks a protocol this client
     * does. Health is read for every new process, so this is also where a replacement that
     * admits work again is first known.
     */
    const healthAdmit = (health: HappyAgentHealth, issuedEpoch: number): boolean => {
        reportDebug({
            detail: debugDetail(health),
            level: health.ready ? "info" : "warning",
            message: health.ready ? "Happy Agent health check passed" : "Happy Agent is not ready",
            source: "connection",
        });
        sync.writer.healthReceived(health);
        // Health is read for every new process, so this is where a
        // replacement that admits work again is first known.
        // A read sent before the drain now known answered for the moment before it.
        if (drain === undefined || issuedEpoch === drainEpoch)
            admittingSet(health.draining !== true && health.shuttingDown !== true, health.drain);
        const nextCompatibility = serverCompatibility(health.version);
        reportCompatibility(nextCompatibility);
        return nextCompatibility.status === "compatible" && health.ready;
    };

    /**
     * Starts a connection in one round trip: the desktop bootstrap is read and the update feed
     * opened right behind it, with no health check in front of either. A current daemon's
     * bootstrap carries its health; an older one's is read after it. Updates that arrive
     * before the bootstrap are held, and handed on only after it has been applied.
     *
     * Takes nothing when the step-by-step start would have stopped before the bootstrap, and
     * says which way the caller goes instead, where every such case is explained and waited out
     * exactly as it always was: `unanswered` when the bootstrap failed, which health, read
     * next, explains (a daemon still starting, a member not let in yet); `gated` when the
     * daemon speaks a protocol this client does not, or a member still owes a profile, which
     * the step-by-step start keeps checking from then on.
     */
    const bootstrapBesideFeed = async (
        attemptSignal: AbortSignal,
    ): Promise<
        | {
              /** The feed opened beside the bootstrap, or none when its read-ahead was dropped. */
              readonly feed: AsyncIterable<HappyAgentUpdate> | undefined;
              /** The bootstrap's cursor: everything at or before it is already applied. */
              readonly floor: string;
          }
        | "unanswered"
        | "gated"
    > => {
        const issuedEpoch = drainEpoch;
        reportDebug({
            level: "info",
            message: "Reading desktop bootstrap beside the managed update feed",
            source: "sync",
        });
        // The bootstrap is asked first and the feed opened only after it. Every connection of
        // a window shares one proxy origin and the browser's few HTTP/1.1 connections to it,
        // which take requests in the order they were sent; a feed holds its connection for
        // good, so feeds sent ahead of the bootstraps could take them all and leave a
        // bootstrap waiting behind them. Sent behind its own bootstrap, a feed only ever
        // waits for one, as it did when it opened after the bootstrap had answered. A client
        // with a fixed token, as every desktop connection's is, sends each request the moment
        // it is called.
        const reading: Promise<
            { readonly bootstrap: DesktopBootstrapCurrent } | { readonly error: unknown }
        > = desktopRead(
            AbortSignal.any([
                attemptSignal,
                // Only the optimistic read is short. The regular fallback gets the full minute.
                AbortSignal.timeout(happyCloud ? 15_000 : SNAPSHOT_RESPONSE_TIMEOUT_MS),
            ]),
        ).then(
            (bootstrap: DesktopBootstrapCurrent) => ({ bootstrap }),
            (error: unknown) => ({ error }),
        );
        const feedController = new AbortController();
        const iterator = updates(AbortSignal.any([attemptSignal, feedController.signal]))[
            Symbol.asyncIterator
        ]();
        const early: HappyAgentUpdate[] = [];
        let next: Promise<IteratorResult<HappyAgentUpdate>> | undefined = iterator.next();
        let feedOpen = true;
        const feedClose = (): void => {
            feedOpen = false;
            feedController.abort();
            void next?.catch(() => undefined);
            next = undefined;
            early.length = 0;
            // Ends the feed even where it rests on an update nobody will ask past.
            void iterator.return?.(undefined).catch(() => undefined);
        };
        let read: Awaited<typeof reading>;
        for (;;) {
            const pending = next;
            const step =
                pending === undefined
                    ? await reading
                    : await Promise.race([
                          reading,
                          pending.then(
                              (result) => ({ result }),
                              () => ({ result: undefined }),
                          ),
                      ]);
            if (!("result" in step)) {
                read = step;
                break;
            }
            if (step.result === undefined || step.result.done === true) {
                next = undefined;
                continue;
            }
            early.push(step.result.value);
            if (early.length >= FEED_READ_AHEAD_LIMIT) {
                reportDebug({
                    detail: debugDetail({ held: early.length }),
                    level: "warning",
                    message: "Update feed read ahead too far; reopening it after the bootstrap",
                    source: "sse",
                });
                feedClose();
                continue;
            }
            next = iterator.next();
        }
        try {
            if ("error" in read) {
                // An abandoned attempt is not the daemon's answer; the loop retries it.
                if (attemptSignal.aborted) throw read.error;
                // A member who owes a profile is refused the bootstrap and the feed alike
                // until they save one. The step-by-step start waits that out on the routes
                // they may read, instead of asking for both again every round.
                if (
                    options.memberProfileRequired !== false &&
                    read.error instanceof HappyAgentApiError &&
                    read.error.code === "profile_required"
                ) {
                    feedClose();
                    return "gated";
                }
                reportDebug({
                    detail: errorDetail(read.error),
                    level: "warning",
                    message: "Desktop bootstrap failed; asking Happy Agent health why",
                    source: "sync",
                });
                feedClose();
                return "unanswered";
            }
            const { bootstrap } = read;
            // A daemon too old to carry its health in the bootstrap is asked for it apart.
            const health =
                bootstrap.health ??
                (await client.getHealth({
                    signal: AbortSignal.any([
                        attemptSignal,
                        AbortSignal.timeout(SNAPSHOT_RESPONSE_TIMEOUT_MS),
                    ]),
                }));
            if (!healthAdmit(health, issuedEpoch)) {
                feedClose();
                return "gated";
            }
            if (
                options.memberProfileRequired !== false &&
                !bootstrap.onboarding.completed &&
                !bootstrap.onboarding.steps.profile.done
            ) {
                feedClose();
                return "gated";
            }
            await resync(false, bootstrap);
            if (rootController.signal.aborted || !feedOpen) {
                feedClose();
                return { feed: undefined, floor: bootstrap.cursor };
            }
            const held = early.splice(0);
            let pending = next;
            next = undefined;
            // The held updates first, then the read already out, then the feed itself, handed
            // through directly so a live update reaches the loop as promptly as a plain feed's.
            const feed: AsyncIterable<HappyAgentUpdate> = {
                [Symbol.asyncIterator]: () => ({
                    next: (): Promise<IteratorResult<HappyAgentUpdate>> => {
                        const value = held.shift();
                        if (value !== undefined) return Promise.resolve({ done: false, value });
                        const taken = pending;
                        pending = undefined;
                        return taken ?? iterator.next();
                    },
                    return: (): Promise<IteratorResult<HappyAgentUpdate>> => {
                        held.length = 0;
                        feedController.abort();
                        void pending?.catch(() => undefined);
                        pending = undefined;
                        void iterator.return?.(undefined).catch(() => undefined);
                        return Promise.resolve({ done: true, value: undefined });
                    },
                }),
            };
            return { feed, floor: bootstrap.cursor };
        } catch (error) {
            feedClose();
            throw error;
        }
    };

    /*
     * One network read can carry a long backlog, and applying it is a chain of microtasks
     * the window cannot paint between. Once applying has held the thread for about a frame,
     * it yields a task: what was applied so far is published and painted, and the rest
     * follows. Any task boundary, a yield or the next network read, starts a new slice.
     */
    let sliceStartedAt: number | undefined;
    const updateSliceSpent = (): boolean => {
        const at = workClock();
        if (sliceStartedAt === undefined) {
            sliceStartedAt = at;
            taskQueue.post(() => {
                sliceStartedAt = undefined;
            });
            return false;
        }
        return at - sliceStartedAt >= UPDATE_SLICE_MS;
    };
    const updateSliceYield = (): Promise<void> =>
        new Promise<void>((resolve) => {
            if (rootController.signal.aborted) resolve();
            else taskQueue.post(resolve);
        });

    /**
     * The interval after `previous`: doubled, up to a second while a drained daemon's replacement
     * is expected and up to `MAXIMUM_RECONNECT_MS` otherwise. Every way back to the daemon waits
     * on it, so an outage is asked about a bounded number of times however it ended.
     */
    const reconnectMsNext = (previous: number): number =>
        Math.min(
            previous * 2,
            now() < replacementExpectedUntil
                ? REPLACEMENT_MAXIMUM_RECONNECT_MS
                : MAXIMUM_RECONNECT_MS,
        );

    const runUpdates = async (): Promise<void> => {
        let reconnectMs = INITIAL_RECONNECT_MS;
        // Journal gaps reported since the feed last delivered an event. A gap is answered at
        // once; one that follows it with nothing in between waits out the reconnect backoff,
        // so a server that cannot resume its own cursor is not asked again in a tight loop.
        let gapStreak = 0;
        // Startup reads the bootstrap beside the feed until the daemon turns out to need the
        // step-by-step start: it speaks another protocol, or a member owes a profile. From
        // then on startup gates on health and onboarding, as it always did.
        let bootstrapOptimistic = true;
        while (!rootController.signal.aborted) {
            let connectedAt: number | undefined;
            const attemptController = new AbortController();
            updatesAttemptController = attemptController;
            const attemptSignal = AbortSignal.any([
                rootController.signal,
                attemptController.signal,
            ]);
            try {
                // The feed this attempt follows when it was opened beside the bootstrap, and
                // that bootstrap's cursor: the feed's events at or before it are in the
                // snapshot already, and a feed that opened past it missed the ones between.
                let besideFeed: AsyncIterable<HappyAgentUpdate> | undefined;
                let feedFloor: string | undefined;
                if (config === undefined && !daemonVerify && bootstrapOptimistic) {
                    const started = await bootstrapBesideFeed(attemptSignal);
                    if (started === "gated") bootstrapOptimistic = false;
                    else if (started !== "unanswered") {
                        besideFeed = started.feed;
                        feedFloor = started.floor;
                    }
                }
                // Health gates every other start because it is the only route guaranteed
                // while the daemon is booting. Once the first bootstrap lands, the client's
                // managed update feed owns reachability and reconnection — until a different
                // process may be answering it, which passes the same gate before anything of
                // its is used.
                if (feedFloor === undefined && (config === undefined || daemonVerify)) {
                    reportDebug({
                        level: "info",
                        message: "Checking Happy Agent health before managed updates",
                        source: "connection",
                    });
                    const issuedEpoch = drainEpoch;
                    const health = await client.getHealth({
                        signal: AbortSignal.any([
                            attemptSignal,
                            AbortSignal.timeout(SNAPSHOT_RESPONSE_TIMEOUT_MS),
                        ]),
                    });
                    if (!healthAdmit(health, issuedEpoch)) {
                        if (config === undefined) sync.writer.onboardingUnavailable();
                        publishConnection(config === undefined ? "connecting" : "reconnecting");
                        reportDebug({
                            detail: debugDetail({ delayMs: reconnectMs }),
                            level: "warning",
                            message: "Waiting before the next connection attempt",
                            source: "connection",
                        });
                        // The replacement of a daemon that just drained answers while it is
                        // still starting and is ready in moments; the interval stays short
                        // within that window.
                        await reconnectPause(reconnectMs);
                        reconnectMs = reconnectMsNext(reconnectMs);
                        continue;
                    }
                }
                if (feedFloor === undefined && config === undefined) {
                    // Team members without a profile can read these endpoints,
                    // but cannot read config/bootstrap or open the event stream.
                    // Keep that authorization boundary identical for every route.
                    // A solo Happy Agent has no such boundary: it reports a
                    // missing profile too, but authorizes bootstrap regardless.
                    const signal = AbortSignal.any([
                        attemptSignal,
                        AbortSignal.timeout(SNAPSHOT_RESPONSE_TIMEOUT_MS),
                    ]);
                    const [onboarding, profile] = await Promise.all([
                        client.getOnboarding({ signal }),
                        happyAgentProfileRead(client, { signal }),
                    ]);
                    if (attemptSignal.aborted) continue;
                    sync.writer.onboardingReceived({
                        onboarding,
                        profile: profile.profile,
                        suggestedPhoto: profile.suggestedPhoto ?? null,
                    });
                    if (
                        options.memberProfileRequired !== false &&
                        !onboarding.completed &&
                        !onboarding.steps.profile.done
                    ) {
                        // There is no authorized SSE channel yet. Reconcile
                        // narrow startup state until this member can bootstrap.
                        reconnectMs = INITIAL_RECONNECT_MS;
                        await reconnectPause(2_000);
                        continue;
                    }
                }
                if (feedFloor !== undefined) {
                    // Already applied beside the feed.
                } else if (config === undefined) await resync(false);
                else if (daemonVerify) {
                    // A replacement carries none of the previous process's
                    // journal, so everything applied so far is only as good as
                    // a snapshot taken again. Cleared only once that snapshot
                    // lands; a failure goes back through the gate on the
                    // ordinary reconnect backoff.
                    await resync(true);
                    daemonVerify = false;
                }
                let reopen = false;
                let gapped = false;
                // A fresh stream's hello names the journal's head when it opened. Only the
                // first one of a feed opened beside the bootstrap needs comparing with it.
                let floorHelloPending = besideFeed !== undefined;
                reportDebug({
                    detail: debugDetail({
                        after: cursor ?? null,
                        beside: besideFeed !== undefined,
                    }),
                    level: "info",
                    message: "Opening managed update feed",
                    source: "sse",
                });
                const feed = updatesAhead(
                    (signal) =>
                        besideFeed ?? updates(AbortSignal.any([attemptSignal, signal]), cursor),
                    sync.writer.updateReceived,
                );
                for await (const update of feed) {
                    if (floorHelloPending && update.kind === "connected") {
                        floorHelloPending = false;
                        if (feedFloor !== undefined && update.cursor.localeCompare(feedFloor) > 0) {
                            // The feed opened after the bootstrap's cursor, so the events
                            // between the two are in neither. Follow from the bootstrap's
                            // cursor instead, which replays exactly those.
                            reportDebug({
                                detail: debugDetail({ bootstrap: feedFloor, feed: update.cursor }),
                                level: "info",
                                message: "Update feed opened past the bootstrap; reopening from it",
                                source: "sse",
                            });
                            reopen = true;
                            break;
                        }
                    }
                    // Already part of the bootstrap snapshot; applying it again could repeat a
                    // non-idempotent change.
                    if (
                        update.kind === "event" &&
                        feedFloor !== undefined &&
                        update.cursor.localeCompare(feedFloor) <= 0
                    )
                        continue;
                    if (
                        update.kind === "event" &&
                        (update.event.type === "message.created" ||
                            update.event.type === "message.updated" ||
                            update.event.type === "message.partial")
                    ) {
                        // Somebody new is asked about before what they wrote is shown.
                        await feed.during(ensureMessageUsers([update.event.payload.message]));
                    }
                    if (rootController.signal.aborted) return;
                    sync.writer.updateReceived(update);
                    if (update.kind === "connected") {
                        // A forwarding hop can refuse work while it drains even
                        // though the remote daemon never drained. Its feed then
                        // reconnects with the same daemon ID, so verify admission
                        // without waiting for a replacement-process signal.
                        if (!admitting) {
                            const issuedEpoch = drainEpoch;
                            const health = await client.getHealth({
                                signal: AbortSignal.any([
                                    attemptSignal,
                                    AbortSignal.timeout(SNAPSHOT_RESPONSE_TIMEOUT_MS),
                                ]),
                            });
                            if (attemptSignal.aborted) break;
                            if (!healthAdmit(health, issuedEpoch)) {
                                daemonVerify = true;
                                reopen = true;
                                break;
                            }
                        }
                        reportDebug({
                            detail: debugDetail({ cursor: update.cursor }),
                            level: "info",
                            message: "Managed update feed connected",
                            source: "sse",
                        });
                        if (happyCloud) {
                            // The SDK emits connected, daemon_started and state_lost
                            // from one hello. Do not release writes between them.
                            cloudHelloTimer = setTimeout(() => {
                                if (attemptSignal.aborted) return;
                                cloudHello = true;
                                cloudReady();
                                if (preloadReady) background(preloadRecentSessions());
                            }, 0);
                        } else {
                            publishConnection("live");
                            heldWritesFlush();
                            environmentReport();
                        }
                        connectedAt ??= now();
                    } else if (update.kind === "state_lost") {
                        reportDebug({
                            detail: debugDetail({ cursor: update.cursor }),
                            level: "warning",
                            message: "Managed update feed reported a journal gap",
                            source: "sse",
                        });
                        publishConnection("reconnecting");
                        // A lost journal is also how a replacement that does
                        // not name its process shows itself, so the process is
                        // verified before it is reconciled.
                        daemonVerify = true;
                        reopen = true;
                        gapped = true;
                        taskAccessGapped = true;
                        gapStreak += 1;
                        break;
                    } else if (update.kind === "daemon_started") {
                        // Each `updates()` iterator only compares against the
                        // processes it saw itself; the connection remembers
                        // across the reopen that follows a failed attempt.
                        const replaced =
                            update.replaced ||
                            (daemonId !== undefined && daemonId !== update.daemonId);
                        daemonId = update.daemonId;
                        reportDebug({
                            detail: debugDetail({
                                cursor: update.cursor,
                                daemonId: update.daemonId,
                                replaced,
                            }),
                            level: replaced ? "warning" : "info",
                            message: replaced
                                ? "A different Happy Agent process is answering; reconciling"
                                : "Managed update feed named its Happy Agent process",
                            source: "sse",
                        });
                        // Nothing from a replacement is used until its own
                        // health admits it; the gate at the top of the loop
                        // reads that and then reconciles.
                        if (replaced) {
                            publishConnection("reconnecting");
                            daemonVerify = true;
                            reopen = true;
                            break;
                        }
                    } else if (update.kind === "draining") {
                        // A draining agent still answers and still streams, and
                        // the feed says so itself when it finally stops. It no
                        // longer admits writes, so routine ones are held.
                        admittingSet(false, update.drain, update.daemonId);
                        replacementExpectedUntil = now() + REPLACEMENT_RECONNECT_WINDOW_MS;
                        // Its replacement answers soon, however far this had backed off.
                        reconnectMs = INITIAL_RECONNECT_MS;
                        reportDebug({
                            detail: debugDetail({
                                cursor: update.cursor,
                                daemonId: update.daemonId ?? null,
                            }),
                            level: "info",
                            message: "Happy Agent stopped admitting new work",
                            source: "sse",
                        });
                    } else if (update.kind === "disconnected") {
                        reportDebug({
                            detail: debugDetail({ cursor: update.cursor ?? null }),
                            level: "warning",
                            message: "Managed update feed disconnected; reconnecting",
                            source: "sse",
                        });
                        publishConnection("reconnecting");
                        // The feed would reconnect on its own, every 100 ms for as long as
                        // a drained daemon's replacement is expected — hundreds of requests
                        // to a daemon that stopped. This attempt ends instead, and the
                        // connection's own backoff reopens it from the same cursor.
                        break;
                    } else if (
                        update.kind === "document" ||
                        update.kind === "viewers" ||
                        update.kind === "client_tool"
                    ) {
                        // A live document, viewers or client tool frame is for the stores
                        // following it; it has no cursor and is never
                        // journaled, so nothing here moves.
                    } else if (update.event.type === "command.status") {
                        // A live label advances the cursor but never enters the replay buffers,
                        // message history, or debug log. Its lifetime starts on receipt.
                        commandStatusReceived(update.event);
                    } else {
                        reportDebug({
                            detail: debugDetail(eventDebugOf(update.event)),
                            level: "info",
                            message: `SSE event arrived: ${update.event.type}`,
                            source: "sse",
                        });
                        // `updates()` has already rejected duplicate and older
                        // cursors. Keep Happy's cursor only as the durable
                        // snapshot boundary used by hydration and gap recovery.
                        rememberEvent(update.event);
                        skippedAgentsFollow(update.event);
                        try {
                            applyEvent(update.event);
                        } catch (error) {
                            // Resuming from the same cursor would only bring this event back.
                            // A new snapshot covers it and moves past.
                            daemonVerify = true;
                            throw error;
                        }
                        if (update.event.type === "run.started") {
                            currentRuns.set(
                                update.event.payload.agentId,
                                update.event.payload.run.id,
                            );
                        } else if (update.event.type === "run.boundary") {
                            currentRuns.set(
                                update.event.payload.agentId,
                                update.event.payload.startedRun.id,
                            );
                        } else if (update.event.type === "agent.removed") {
                            currentRuns.delete(update.event.payload.agentId);
                        }
                        if (update.event.type === "run.finished") {
                            const { agentId, run } = update.event.payload;
                            const current = currentRuns.get(agentId);
                            // A standalone run is no turn: the session finished nothing.
                            if (
                                run.kind !== "standalone" &&
                                !skippedAgents.has(agentId) &&
                                agentOf(agentId)?.parentAgentId === null &&
                                (current === undefined || current === run.id) &&
                                !teamTaskAgent(agentId)
                            ) {
                                // Its start may predate this connection's bootstrap.
                                currentRuns.set(agentId, run.id);
                                options.onTopLevelSessionFinished?.(
                                    agentId,
                                    () => !closed && currentRuns.get(agentId) === run.id,
                                );
                            }
                        }
                    }
                    if (update.kind === "event") {
                        // `updates()` hands its events over in cursor order within the feed.
                        cursor = update.cursor;
                        // A hello alone can be followed by an immediate drop. Only
                        // accepted work proves that this attempt made progress.
                        reconnectMs = INITIAL_RECONNECT_MS;
                        gapStreak = 0;
                    }
                    if (updateSliceSpent()) await updateSliceYield();
                }
                if (reopen) {
                    retryRequested = false;
                    if (gapped && gapStreak > 1) {
                        await reconnectPause(reconnectMs);
                        reconnectMs = reconnectMsNext(reconnectMs);
                    }
                    continue;
                }
                if (!rootController.signal.aborted) {
                    reportDebug({
                        level: retryRequested ? "info" : "warning",
                        message: retryRequested
                            ? "Managed update feed restart requested"
                            : "Managed update feed ended",
                        source: "sse",
                    });
                    publishConnection("reconnecting");
                }
            } catch (error) {
                if (rootController.signal.aborted) break;
                publishConnection(config === undefined ? "connecting" : "reconnecting");
                if (!retryRequested) {
                    // An intentional restart (including a just-saved profile)
                    // is not a failed request to display on the setup form.
                    sync.writer.errorReceived(error);
                    reportDebug({
                        detail: errorDetail(error),
                        level: "error",
                        message: "Connection or update reconciliation failed",
                        source: "connection",
                    });
                    for (const subscriber of groupSubscribers) subscriber.onError?.(error);
                    for (const entry of sessions.values()) {
                        for (const subscriber of entry.subscribers) subscriber.onError?.(error);
                    }
                }
            } finally {
                if (happyCloud) {
                    cloudHello = false;
                    warmingCancel();
                    clearTimeout(cloudHelloTimer);
                    attemptController.abort();
                }
                // Quiet streams also recover their initial retry delay once
                // they have stayed connected, without requiring traffic.
                if (connectedAt !== undefined && now() - connectedAt >= STABLE_RECONNECT_MS) {
                    reconnectMs = INITIAL_RECONNECT_MS;
                }
                if (updatesAttemptController === attemptController) {
                    updatesAttemptController = undefined;
                }
            }
            if (!rootController.signal.aborted) {
                // A resumed feed alone does not guarantee that an open chat or
                // account identity survived the loss. Read both before unpausing.
                if (happyCloud && config !== undefined && cloudConnectedOnce) daemonVerify = true;
                const immediate = retryRequested;
                if (!immediate) {
                    reportDebug({
                        detail: debugDetail({ delayMs: reconnectMs }),
                        level: "info",
                        message: "Reconnect scheduled",
                        source: "connection",
                    });
                }
                await reconnectPause(immediate ? 0 : reconnectMs);
                reconnectMs = immediate ? INITIAL_RECONNECT_MS : reconnectMsNext(reconnectMs);
            }
        }
    };

    /** Whether the server's health says it takes environment reports and devices on sends. */
    const environmentAccepted = (): boolean =>
        sync.source.health()?.capabilities?.userEnvironment === true;

    /**
     * Tells the server about this device's environment when it differs from what the server last
     * stored from this connection. Runs while the connection is live, and only for a server whose
     * health says it takes reports: one that does not is never asked, since the browser logs a
     * refused request to the console whatever the caller does with it. No failure is retried or
     * shown, though a later check sends again: the report only helps the agent and never holds
     * anything up.
     */
    const environmentReport = (): void => {
        if (closed || options.environment === undefined) return;
        if (groupsStore.getState().connection !== "live") return;
        if (!environmentAccepted()) return;
        if (environmentSending) {
            environmentRecheck = true;
            return;
        }
        let report: UserEnvironmentReport;
        try {
            report = options.environment();
        } catch (error) {
            // Runs inside the update loop, which an unreadable environment must not end.
            reportDebug({
                detail: debugDetail({ error: String(error) }),
                level: "info",
                message: "Device environment could not be read",
                source: "connection",
            });
            return;
        }
        environmentDeviceId = report.deviceId;
        const payload = JSON.stringify(report);
        if (payload === environmentStored) return;
        environmentSending = true;
        void environmentReportSend(report).then((result) => {
            environmentSending = false;
            if (rootController.signal.aborted) return;
            if (result.outcome === "reported") environmentStored = payload;
            reportDebug({
                detail: debugDetail(result),
                level: "info",
                message:
                    result.outcome === "reported"
                        ? "Device environment reported"
                        : result.outcome === "unsupported"
                          ? "Happy Agent does not take a device environment"
                          : "Device environment report failed",
                source: "connection",
            });
            if (environmentRecheck) {
                environmentRecheck = false;
                environmentReport();
            }
        });
    };

    /**
     * Sends one report; never throws. A server that says it takes reports and still answers 404
     * or 405 is `unsupported`. A report counts as stored only when the
     * answer names the device, so nothing in front of the server can be taken for it.
     */
    const environmentReportSend = async (
        report: UserEnvironmentReport,
    ): Promise<
        | { readonly outcome: "reported" }
        | { readonly outcome: "unsupported"; readonly status: number }
        | { readonly outcome: "failed"; readonly detail: string }
    > => {
        try {
            const response = await client.reportEnvironment(
                { ...report, mutationId: nextId() },
                { signal: deadlineSignal() },
            );
            return response.environment?.deviceId === report.deviceId
                ? { outcome: "reported" }
                : { outcome: "failed", detail: "The answer named no stored environment." };
        } catch (error) {
            if (
                error instanceof HappyAgentApiError &&
                (error.status === 404 || error.status === 405)
            )
                return { outcome: "unsupported", status: error.status };
            return {
                outcome: "failed",
                detail: error instanceof Error ? error.message : String(error),
            };
        }
    };

    /** A message sent from here as the server holds it, or null when it does not. */
    const sentMessageFind = async (
        sessionId: string,
        messageId: string,
        signal: AbortSignal,
    ): Promise<UserMessage | null> => {
        const sent = (messages: readonly Message[]): UserMessage | undefined =>
            messages.find(
                (message): message is UserMessage =>
                    message.id === messageId && message.role === "user",
            );
        // Pending first: a message a run takes between the two reads is in the second.
        const bootstrap = await client.getAgentBootstrap(sessionId, { signal, ...processView });
        const pending = sent(bootstrap.pending);
        if (pending !== undefined) return pending;
        const history = await client.getMessages(
            sessionId,
            { limit: DEFAULT_HISTORY_LIMIT, ...historyOptions(true) },
            { signal },
        );
        return sent(history.runs.flatMap((run) => run.messages)) ?? null;
    };

    const sendMessageWithRetry = async (
        sessionId: string,
        request: SendMessageRequest,
        confirmed: Promise<void>,
    ): Promise<SendMessageResponse | undefined> => {
        let settled = false;
        void confirmed.then(() => {
            settled = true;
        });
        let retryMs = INITIAL_SEND_RETRY_MS;
        for (let attempt = 1; ; attempt += 1) {
            try {
                return await Promise.race([
                    happyCloud
                        ? cloudRequestBound(rootController.signal, (signal) =>
                              client.sendMessage(sessionId, request, { signal }),
                          )
                        : client.sendMessage(sessionId, request, { signal: deadlineSignal() }),
                    confirmed.then(() => undefined),
                ]);
            } catch (error) {
                // A draining daemon has said it takes nothing new until it is
                // replaced, which takes far longer than any retry here waits.
                // The send fails now, so its words go back to the composer.
                if (drainingRefusal(error)) {
                    admittingSet(false);
                    throw error;
                }
                if (rootController.signal.aborted || !cloudRetryable(error)) throw error;
                if (happyCloud || attempt >= SEND_ATTEMPTS) {
                    // No answer is not a refusal: the message may be in the conversation
                    // already. It stays shown until the server says which.
                    const found = await Promise.race([
                        readRetried((signal) => sentMessageFind(sessionId, request.id!, signal)),
                        confirmed.then(() => undefined),
                    ]);
                    if (settled || rootController.signal.aborted) return undefined;
                    if (found == null) throw error;
                    updateMessage(sessionId, found, found.runId);
                    return undefined;
                }
                await wait(retryMs, rootController.signal);
                retryMs = Math.min(retryMs * 2, MAXIMUM_RECONNECT_MS);
            }
        }
    };

    const mutation = <T>(
        action: MutationAction,
        mutationId: string,
        request: () => Promise<T>,
        applied?: (value: T) => void,
        rejected?: (error: unknown) => boolean | void,
        sessionId?: string,
        queueKey = mutationId,
    ): string => {
        const creating = sessionId === undefined ? undefined : sessionCreations.get(sessionId);
        const queued = (mutationQueues.get(queueKey) ?? Promise.resolve()).then(async () => {
            await creating;
            return request();
        });
        const settled = queued.then(
            () => undefined,
            () => undefined,
        );
        mutationQueues.set(queueKey, settled);
        if (sessionId !== undefined) {
            sessionMutationCounts.set(sessionId, (sessionMutationCounts.get(sessionId) ?? 0) + 1);
        }
        const completed = queued.then((value) => {
            if (!closed) applied?.(value);
        });
        if (
            action === "switch_model" ||
            action === "set_effort" ||
            action === "set_service_tier" ||
            action === "set_permission_mode"
        ) {
            modeSaveOutcomes.keep(mutationId, completed);
        }
        if (action === "rename_task" || action === "rename_group" || action === "update_bot") {
            renameOutcomes.keep(mutationId, completed);
        }
        if (action === "update_task_privacy") {
            taskPrivacyOutcomes.keep(mutationId, completed);
        }
        if (
            action === "set_bot_avatar" ||
            action === "delete_bot_avatar" ||
            action === "set_task_avatar" ||
            action === "delete_task_avatar"
        ) {
            avatarOutcomes.keep(mutationId, completed);
        }
        const creationOutcomes =
            action === "create_session"
                ? sessionCreationOutcomes
                : action === "create_workspace"
                  ? workspaceCreationOutcomes
                  : undefined;
        if (creationOutcomes) {
            creationOutcomes.set(
                mutationId,
                completed.then(() => undefined),
            );
            void creationOutcomes.get(mutationId)!.catch(() => undefined);
            while (creationOutcomes.size > 256)
                creationOutcomes.delete(creationOutcomes.keys().next().value!);
        }
        // An optimistic conversation can accept input before its backend resource
        // exists. Sends wait for this dependency only, not the agent's work queue.
        if (action === "create_session" && sessionId !== undefined) {
            sessionCreations.set(sessionId, completed);
        }
        void completed
            .catch((error: unknown) => {
                if (!rootController.signal.aborted) {
                    const shouldReport = rejected?.(error) !== false;
                    const timedOut = error instanceof DOMException && error.name === "TimeoutError";
                    if (shouldReport) {
                        reportMutationFailure(
                            action,
                            mutationId,
                            timedOut ? new Error(t().desktop.task.agentNoAnswer) : error,
                            sessionId,
                        );
                    }
                }
            })
            .finally(() => {
                if (mutationQueues.get(queueKey) === settled) mutationQueues.delete(queueKey);
                if (sessionId !== undefined) {
                    if (sessionCreations.get(sessionId) === completed) {
                        sessionCreations.delete(sessionId);
                    }
                    const pending = (sessionMutationCounts.get(sessionId) ?? 1) - 1;
                    if (pending === 0) sessionMutationCounts.delete(sessionId);
                    else sessionMutationCounts.set(sessionId, pending);
                    const entry = sessions.get(sessionId);
                    if (entry !== undefined) settleSessionIfIdle(entry);
                }
            });
        return mutationId;
    };

    /**
     * Happy Cloud's own routes with this connection's bearer, for the pin
     * routes the protocol package has no methods for. Absent elsewhere.
     */
    const cloudRequest = happyCloud
        ? happyCloudRequestCreate({
              endpoint,
              token: options.token,
              ...(options.fetch ? { fetch: options.fetch } : {}),
          })
        : undefined;
    let reactionFailures = 0;
    reactionsKeeper =
        cloudRequest === undefined
            ? undefined
            : happyMessageReactionsKeeperCreate({
                  request: cloudRequest,
                  path: (key) => {
                      const { agentId, messageId } = reactionKeyParse(key);
                      return `v0/agents/${encodeURIComponent(agentId)}/messages/${encodeURIComponent(messageId)}/reactions`;
                  },
                  viewer: () =>
                      currentUserId === undefined ? undefined : { kind: "user", id: currentUserId },
                  idCreate: nextId,
                  onChange: (key) => {
                      const entry = sessions.get(reactionKeyParse(key).agentId);
                      if (entry !== undefined) publishSession(entry);
                  },
                  // Said in the conversation, until the reader reacts again.
                  onRefusal: (key, error) => {
                      const entry = sessions.get(reactionKeyParse(key).agentId);
                      if (entry === undefined) return;
                      reactionFailures += 1;
                      entry.reactionFailure = { key: reactionFailures, message: error.message };
                      publishSession(entry);
                  },
              });

    // Check membership when the queued write starts. An event during the request wins.
    const taskMutation = (
        taskId: string,
        action: MutationAction,
        send: (mutationId: string, signal: AbortSignal) => Promise<TaskResponse>,
    ): string => {
        const id = nextId();
        return mutation(
            action,
            id,
            () => taskAnswer(taskId, () => send(id, deadlineSignal())),
            taskResponseAdopt,
            undefined,
            undefined,
            `task:${taskId}`,
        );
    };

    // Versioned writes use the task at the head of the queue, after earlier writes landed.
    const taskEdit = (
        taskId: string,
        action: MutationAction,
        send: (options: {
            ifMatch: string;
            mutationId: string;
            signal: AbortSignal;
        }) => Promise<TaskResponse>,
    ): string =>
        taskMutation(taskId, action, async (mutationId, signal) => {
            const task = taskOf(taskId);
            if (!task) throw new Error("The task is not loaded.");
            try {
                return await send({ ifMatch: task.version, mutationId, signal });
            } catch (error) {
                if (!(error instanceof HappyAgentApiError)) throw error;
                const words = t().desktop.task;
                const name = task.name;
                if (action === "update_task_privacy") {
                    if (error.code === "private_is_final")
                        throw new Error(words.privateIsFinal({ name }));
                    if (error.status === 403) throw new Error(words.privacyOwnerOnly({ name }));
                }
                if (
                    error.status === 403 &&
                    (action === "archive_task" || action === "unarchive_task")
                )
                    throw new Error(
                        words.archiveForbidden({
                            verb: action === "archive_task" ? "archive" : "unarchive",
                            name,
                        }),
                    );
                if (
                    error.status !== 409 ||
                    action === "set_task_avatar" ||
                    action === "delete_task_avatar"
                )
                    throw error;
                taskRefetch(taskId);
                throw new Error(
                    action === "rename_task"
                        ? words.changedWhileRenaming({ name })
                        : words.changedWhileLooking({ name }),
                );
            }
        });

    const taskPrivacyUpdate = (
        taskId: string,
        change: { readonly private: boolean } | { readonly selfDestructAfterMs: number | null },
    ): string =>
        taskEdit(taskId, "update_task_privacy", ({ mutationId, ...options }) =>
            client.updateTaskPrivacy(taskId, { mutationId, ...change }, options),
        );

    const writesHeld = (): boolean => !admitting || groupsStore.getState().connection !== "live";

    /** The daemon's own refusal of a mutation because it is draining. */
    const drainingRefusal = (error: unknown): boolean =>
        error instanceof HappyAgentApiError && error.code === "draining";

    const draftSave = (sessionId: string, save: DraftSave): string => {
        if (writesHeld()) {
            if (save.confirmation) {
                save.confirmation.finish(new Error(t().desktop.connection.notConnectedOrUpdating));
                return save.mutationId;
            }
            heldDraftSaves.set(sessionId, save);
            return save.mutationId;
        }
        const account = cloudController?.signal;
        return mutation(
            "set_draft",
            save.mutationId,
            async () => {
                if (account?.aborted) return undefined;
                const request = {
                    // A draft restated from an older daemon's mode may still
                    // name a retired access level; it is saved as Auto.
                    draft:
                        save.draft.value === null
                            ? null
                            : {
                                  ...save.draft.value,
                                  permissionMode: happyAgentPermissionModeRead(
                                      save.draft.value.permissionMode,
                                  ),
                              },
                    mutationId: save.mutationId,
                    updatedAt: save.updatedAt,
                };
                for (let attempt = 1; ; attempt += 1) {
                    try {
                        if (happyCloud && !save.confirmation)
                            return await cloudRequestBound(
                                account ?? rootController.signal,
                                (signal) => client.saveAgentDraft(sessionId, request, { signal }),
                            );
                        return await client.saveAgentDraft(sessionId, request, {
                            signal: deadlineSignal(),
                        });
                    } catch (error) {
                        if (drainingRefusal(error)) {
                            admittingSet(false);
                            if (save.confirmation) throw error;
                            if (
                                !heldDraftSaves.has(sessionId) &&
                                draftRevisions.get(sessionId) === save.revision
                            )
                                heldDraftSaves.set(sessionId, save);
                            return undefined;
                        }
                        const retryable =
                            !(error instanceof HappyAgentApiError) ||
                            error.status === 408 ||
                            error.status === 429 ||
                            error.status >= 500;
                        if (
                            !save.confirmation ||
                            rootController.signal.aborted ||
                            !retryable ||
                            attempt >= SEND_ATTEMPTS
                        )
                            throw error;
                        await wait(
                            INITIAL_SEND_RETRY_MS * 2 ** (attempt - 1),
                            rootController.signal,
                        );
                    }
                }
            },
            (response) => {
                if (response === undefined || account?.aborted) return;
                const saved = response.draft;
                if (cloudDrafts && !save.confirmation)
                    background(cloudDrafts.clear(sessionId, save.updatedAt));
                if (draftRevisions.get(sessionId) !== save.revision) {
                    save.confirmation?.finish(new Error(t().desktop.draft.changed));
                    return;
                }
                draftRevisions.delete(sessionId);
                // A newer remote draft may arrive while this response is in
                // flight. An old acknowledgement must not replace that draft
                // or claim that the diagnostic is still prepared.
                if (
                    save.confirmation &&
                    (agentDrafts.get(sessionId)?.updatedAt ?? 0) > save.updatedAt
                ) {
                    save.confirmation.finish(new Error(t().desktop.draft.changed));
                    return;
                }
                replaceDraft(sessionId, saved);
                // The mode picked before this text went out with it. Once the server holds
                // it nothing is left to protect, and another device's choice must show.
                const intended = intendedModes.get(sessionId);
                if (
                    intended !== undefined &&
                    !modeSaves.has(sessionId) &&
                    config !== undefined &&
                    modesEqual(modeOf(config, saved, agentModes.get(sessionId)), intended)
                )
                    intendedModes.delete(sessionId);
                save.confirmation?.finish(
                    deepEqual(saved, save.draft) ? undefined : new Error(t().desktop.draft.changed),
                );
            },
            (error) => {
                save.confirmation?.finish(
                    error instanceof Error ? error : new Error(t().desktop.draft.saveFailed),
                );
                if (account?.aborted) return false;
                if (draftRevisions.get(sessionId) !== save.revision) return !happyCloud;
                if (!save.confirmation && (happyCloud || cloudRetryable(error))) {
                    // Keep the unsaved revision in the same map as offline edits so a
                    // chat switch or reconnect cannot resurrect the last saved text.
                    const delay = save.retryMs ?? CLOUD_RETRY_MS;
                    heldDraftSaves.set(sessionId, {
                        ...save,
                        retryMs: Math.min(delay * 2, 30_000),
                    });
                    if (!cloudRetryable(error)) return true;
                    draftRetryCancel(sessionId);
                    draftRetryTimers.set(
                        sessionId,
                        setTimeout(() => {
                            draftRetryTimers.delete(sessionId);
                            const latest = heldDraftSaves.get(sessionId);
                            if (closed || writesHeld() || latest?.mutationId !== save.mutationId)
                                return;
                            heldDraftSaves.delete(sessionId);
                            draftSave(sessionId, latest);
                        }, delay),
                    );
                    return false;
                }
                draftRevisions.delete(sessionId);
                if (
                    save.confirmation &&
                    (agentDrafts.get(sessionId)?.updatedAt ?? 0) > save.updatedAt
                )
                    return;
                replaceDraft(sessionId, save.previousDraft);
            },
            sessionId,
            `agent:${sessionId}`,
        );
    };

    const sessionReadMark = (sessionId: string, messageId?: string): string => {
        const mutationId = nextId();
        if (writesHeld()) {
            heldReads.set(sessionId, messageId);
            return mutationId;
        }
        const request: MutationOnlyRequest & { messageId?: string } = {
            mutationId,
            ...(messageId === undefined ? {} : { messageId }),
        };
        return mutation(
            "mark_session_read",
            mutationId,
            async () => {
                try {
                    return await client.markAgentRead(sessionId, request, {
                        signal: deadlineSignal(),
                    });
                } catch (error) {
                    if (!drainingRefusal(error)) throw error;
                    admittingSet(false);
                    heldReads.set(sessionId, messageId);
                    return undefined;
                }
            },
            (response) => {
                if (response !== undefined) adoptAgent(response.agent);
            },
            undefined,
            sessionId,
            `agent:${sessionId}`,
        );
    };

    /** Sends what was held, once a daemon that admits work is live again. */
    const heldWritesFlush = (): void => {
        if (closed || writesHeld()) return;
        for (const [sessionId, save] of [...heldDraftSaves]) {
            draftRetryCancel(sessionId);
            heldDraftSaves.delete(sessionId);
            // A newer edit is already scheduled and supersedes this one.
            if (pendingDraftSaves.has(sessionId)) continue;
            draftSave(sessionId, save);
        }
        for (const [sessionId, messageId] of [...heldReads]) {
            heldReads.delete(sessionId);
            sessionReadMark(sessionId, messageId);
        }
    };

    const draftSaveSchedule = (sessionId: string, save: DraftSave): void => {
        draftSaveCancel(sessionId);
        const timer = setTimeout(() => {
            const pending = pendingDraftSaves.get(sessionId);
            if (pending?.mutationId !== save.mutationId) return;
            pendingDraftSaves.delete(sessionId);
            const entry = sessions.get(sessionId);
            if (
                unhydratedDraftModes.has(sessionId) &&
                (entry?.loading !== undefined || entry?.loadRetry !== undefined)
            ) {
                unhydratedDraftSaves.set(sessionId, pending);
                return;
            }
            draftSave(sessionId, pending);
        }, DRAFT_SAVE_DEBOUNCE_MS);
        pendingDraftSaves.set(sessionId, { ...save, timer });
    };

    const draftSaveFlush = (sessionId: string): void => {
        const pending = pendingDraftSaves.get(sessionId);
        if (pending === undefined) return;
        draftSaveCancel(sessionId);
        draftSave(sessionId, pending);
    };

    /**
     * Counts one mode change settled, the server having stored `saved` when it
     * accepted it. Answers the server's mode once nothing else is out.
     */
    const modeSaveSettle = (sessionId: string, saved?: MessageMode): MessageMode | undefined => {
        const saves = modeSaves.get(sessionId);
        if (saves === undefined) return undefined;
        const next = { pending: saves.pending - 1, saved: saved ?? saves.saved };
        if (next.pending > 0) {
            modeSaves.set(sessionId, next);
            return undefined;
        }
        modeSaves.delete(sessionId);
        return next.saved;
    };

    /** Puts the composer back on the server's mode, keeping what was typed. */
    const modeRestore = (sessionId: string, saved: MessageMode): void => {
        intendedModes.delete(sessionId);
        // Text typed meanwhile is still saved, but on the server's mode.
        const onSaved = (draft: AgentDraftSnapshot): AgentDraftSnapshot =>
            draft.value === null
                ? draft
                : { ...draft, value: { ...saved, text: draft.value.text } };
        const pending = pendingDraftSaves.get(sessionId);
        if (pending !== undefined)
            pendingDraftSaves.set(sessionId, { ...pending, draft: onSaved(pending.draft) });
        const held = heldDraftSaves.get(sessionId);
        if (held !== undefined)
            heldDraftSaves.set(sessionId, { ...held, draft: onSaved(held.draft) });
        const draft = agentDrafts.get(sessionId);
        if (draft?.value == null) return;
        const { text, ...mode } = draft.value;
        if (modesEqual(mode as MessageMode, saved)) return;
        replaceDraft(sessionId, { ...draft, value: { ...saved, text } });
    };

    const saveMode = (
        sessionId: string,
        action: Extract<
            MutationAction,
            "switch_model" | "set_effort" | "set_service_tier" | "set_permission_mode"
        >,
        change: (mode: MessageMode) => MessageMode,
    ): string => {
        const mutationId = nextId();
        const agent = sessions.get(sessionId)?.agent ?? agentOf(sessionId);
        if (agent === undefined || config === undefined) {
            reportMutationFailure(action, mutationId, new Error("The agent is not loaded."));
            return mutationId;
        }
        // Preserve the agent lane's existing text-then-mode ordering when a
        // selection changes during the debounce window.
        if (unhydratedDraftModes.has(sessionId)) {
            draftSaveCancel(sessionId);
        } else {
            draftSaveFlush(sessionId);
        }
        const previousMode = intendedModes.get(sessionId);
        const previousDraft =
            agentDrafts.get(sessionId) ?? ({ value: null, updatedAt: null } as const);
        const current = modeOf(config, previousDraft, agentModes.get(sessionId), previousMode);
        const saves = modeSaves.get(sessionId) ?? { pending: 0, saved: current };
        modeSaves.set(sessionId, { ...saves, pending: saves.pending + 1 });
        const mode = change(current);
        const updatedAt = draftStampAfter(previousDraft, now());
        const draft: AgentDraftSnapshot = {
            value: { ...mode, text: previousDraft.value?.text ?? "" },
            updatedAt,
        };
        modeRevisions.set(sessionId, (modeRevisions.get(sessionId) ?? 0) + 1);
        intendedModes.set(sessionId, mode);
        unhydratedDraftModes.delete(sessionId);
        const revision = (draftRevisions.get(sessionId) ?? 0) + 1;
        draftRevisions.set(sessionId, revision);
        replaceDraft(sessionId, draft);
        return mutation(
            action,
            mutationId,
            () =>
                client.saveAgentDraft(
                    sessionId,
                    {
                        draft: draft.value,
                        mutationId,
                        updatedAt,
                    },
                    { signal: deadlineSignal() },
                ),
            ({ draft: saved }) => {
                modeSaveSettle(sessionId, modeOf(config!, saved, agentModes.get(sessionId)));
                if (draftRevisions.get(sessionId) !== revision) return;
                draftRevisions.delete(sessionId);
                intendedModes.delete(sessionId);
                replaceDraft(sessionId, saved);
            },
            () => {
                const settled = modeSaveSettle(sessionId);
                if (draftRevisions.get(sessionId) === revision) {
                    draftRevisions.delete(sessionId);
                    if (previousMode === undefined) intendedModes.delete(sessionId);
                    else intendedModes.set(sessionId, previousMode);
                    replaceDraft(sessionId, previousDraft);
                }
                // A refusal undone above may restore another change's refused
                // mode, and one overtaken by typing is not undone at all; once
                // nothing else is out, the server's mode is what stays.
                if (settled !== undefined) modeRestore(sessionId, settled);
            },
            sessionId,
            `agent:${sessionId}`,
        );
    };

    const sendResponseAdopt = (sessionId: string, response: SendMessageResponse): void => {
        // Happy Cloud answers before the run that takes the
        // message is announced: its events take a Redis hint
        // and a journal read to arrive, its reply does not.
        // The reply names that run. Only a run the stream has
        // announced is drawn, so until run.started places the
        // message it stays pending at the tail; filed under a
        // run this session does not hold it would leave the
        // transcript for that moment.
        const message = messageAdmit(sessionId, response.message, null);
        if (message === undefined) {
            const entry = sessions.get(sessionId);
            if (entry !== undefined) publishSession(entry);
        } else if (
            message.runId === null ||
            sessions.get(sessionId)?.runs.has(message.runId) !== true
        )
            updateMessage(
                sessionId,
                message.role === "user"
                    ? { ...message, runId: null, status: "pending" }
                    : { ...message, runId: null },
                null,
            );
        else updateMessage(sessionId, message, message.runId);
    };
    const cloudQueued = new Map<string, Promise<void>>();
    const cloudAcceptances = new Map<string, ReturnType<typeof sendAcceptanceCreate>>();
    const cloudTasks = new Map<
        string,
        { resolve: (response: TaskResponse) => void; reject: (error: Error) => void }
    >();
    let outbox: ReturnType<typeof cloudOutboxCreate> | undefined;
    let cloudDrafts: CloudJournal["drafts"];
    let cloudController: AbortController | undefined;
    let cloudInstance: string | undefined;
    const cloudOutboxStop = () => {
        cloudController?.abort();
        cloudDrafts = undefined;
        if (!closed) {
            // A credential or server change is a hard boundary, even if IDs or
            // the forwarding address are reused. Keep the former journal on disk.
            for (const entry of sessions.values()) {
                for (const item of outbox?.entries(entry.id) ?? []) {
                    if (entry.messages.get(item.id)?.pendingSend) entry.messages.delete(item.id);
                }
                entry.draft = undefined;
            }
            for (const id of draftRevisions.keys()) draftSaveCancel(id);
            draftRevisions.clear();
            agentDrafts.clear();
            for (const acceptance of cloudAcceptances.values())
                acceptance.reject(new UserError(t().desktop.cloudMessages.sessionChanged));
        }
        outbox = undefined;
        cloudInstance = undefined;
        for (const task of cloudTasks.values()) task.reject(new Error("The connection closed."));
        cloudTasks.clear();
        cloudAcceptances.clear();
    };
    const cloudTaskWait = (
        item: Extract<CloudOutgoing, { kind: "task" }>,
        queued?: Promise<void>,
    ) =>
        new Promise<TaskResponse>((resolve, reject) => {
            if (!outbox) {
                reject(new UserError(t().desktop.cloudMessages.stillConnecting));
                return;
            }
            cloudTasks.set(item.id, { resolve, reject });
            void queued?.catch(() => {
                cloudTasks.delete(item.id);
                reject(new UserError(t().desktop.cloudMessages.taskNotSaved));
            });
        });
    const cloudEcho = (entry: SessionEntry, item: CloudOutgoing, revised = false) => {
        if (item.kind !== "message") return;
        const held = entry.messages.get(item.id);
        if (held !== undefined && !(revised && held.pendingSend)) return;
        rememberUserMessageId(item.id);
        const { request } = item;
        entry.messages.set(item.id, {
            message: {
                id: item.id,
                role: "user",
                createdAt: item.createdAt,
                content: item.sticker
                    ? [item.sticker]
                    : [
                          ...((item.forwarded?.content ?? []) as unknown as Message["content"]),
                          { type: "text", text: request.text ?? "" },
                          ...(request.content ?? []),
                      ],
                metadata: carriedMetadata(item),
                status: "pending",
                delivery: "steer",
                mode: request.mode,
                runId: null,
            },
            runId: null,
            pendingSend: true,
        });
    };
    /** A message on its way says what it forwards or answers as the server's copy of it will. */
    const carriedMetadata = (carried: {
        readonly forwarded?: MessageForwardedSend;
        readonly replied?: MessageRepliedSend;
    }): MessageMetadata =>
        ({
            ...(carried.forwarded === undefined ? {} : { forwarded: carried.forwarded.metadata }),
            ...(carried.replied === undefined ? {} : { replyTo: carried.replied }),
        }) as MessageMetadata;
    /** Why no send can forward or answer the message this one does, or can't yet. */
    const carriedRefusal = (item: CloudOutgoing, error: unknown) => {
        if (item.kind !== "message" || !(error instanceof HappyAgentApiError)) return undefined;
        const code = error.code ?? undefined;
        return item.request.forward !== undefined
            ? happyMessagingForwardRefusal(error.status, code, error.message)
            : item.request.replyToId !== undefined
              ? happyMessagingReplyRefusal(error.status, code)
              : undefined;
    };
    const cloudMessageRemove = (sessionId: string, id: string, error: Error) => {
        const entry = sessions.get(sessionId);
        if (entry?.messages.get(id)?.pendingSend) {
            entry.messages.delete(id);
            publishSession(entry);
        }
        sendConfirmations.delete(id);
        cloudAcceptances.get(id)?.reject(error);
        cloudAcceptances.delete(id);
    };
    const cloudOutboxOpen = async () => {
        const instanceId = sync.source.health()?.instanceId;
        const userId = currentUserId;
        if (outbox && cloudInstance === instanceId) return;
        if (outbox) cloudOutboxStop();
        if (options.cloudJournal && (!instanceId || !userId)) return;
        const journal =
            instanceId && userId ? options.cloudJournal?.({ instanceId, userId }) : undefined;
        cloudController = new AbortController();
        cloudInstance = instanceId;
        const lifetime = AbortSignal.any([rootController.signal, cloudController.signal]);
        const taskCheck = (item: CloudOutgoing, response: TaskResponse) => {
            if (response.task.id !== item.id || response.task.agent.id !== item.agentId)
                throw new HappyAgentApiError(
                    409,
                    "The task identity did not match.",
                    "conflict",
                    null,
                );
            return response;
        };
        outbox = cloudOutboxCreate({
            signal: lifetime,
            waitingForChat: (agentId) => {
                const entry = sessions.get(agentId);
                return (
                    cloudChatStale.has(agentId) ||
                    (entry?.reconcileRequired === true && entry.subscribers.size > 0)
                );
            },
            now,
            ...(journal ? { journal } : {}),
            ...(options.cloudNetworkEvent ? { event: options.cloudNetworkEvent } : {}),
            upload(agentId, file, signal) {
                if (!cloudRequest) throw new UserError(t().desktop.cloudMessages.notConnected);
                // The 15s message deadline starts after file transfer. A single
                // 8 MiB chunk can take longer on a slow connection.
                return happyCloudAttachmentUpload(
                    (method, path, body, headers) =>
                        cloudRequestBound(
                            signal,
                            (partSignal) => cloudRequest(method, path, body, headers, partSignal),
                            120_000,
                        ),
                    agentId,
                    file,
                    signal,
                );
            },
            async request(item, signal) {
                if (item.kind === "task") {
                    const existing = taskOf(item.id);
                    const known =
                        existing &&
                        existing !== taskCreations.get(item.id)?.task &&
                        existing.agent.id === item.agentId;
                    const response = known
                        ? await client.getTask(item.id, { signal })
                        : await client
                              .createTask(
                                  {
                                      id: item.id,
                                      agentId: item.agentId,
                                      mutationId: item.id,
                                      ...(item.draft ? { draft: true } : {}),
                                      ...(item.content
                                          ? {
                                                about: { kind: item.content.kind },
                                                ...(item.content.private ? { private: true } : {}),
                                            }
                                          : {}),
                                      ...(item.name === undefined ? {} : { name: item.name }),
                                  },
                                  { signal },
                              )
                              .catch((error) => {
                                  if (
                                      !(error instanceof HappyAgentApiError) ||
                                      error.status !== 409
                                  )
                                      throw error;
                                  return client.getTask(item.id, { signal });
                              });
                    return { kind: "task", response: taskCheck(item, response) };
                }
                const blocks = item.uploads?.map((upload) => {
                    if (!upload.uploaded)
                        throw new UserError(t().desktop.cloudMessages.uploadUnfinished);
                    return upload.uploaded.block;
                });
                const request = blocks?.length
                    ? {
                          ...item.request,
                          content: [
                              ...(item.request.content ?? []),
                              ...blocks,
                          ] as unknown as NonNullable<SendMessageRequest["content"]>,
                      }
                    : item.request;
                const response = await client
                    .sendMessage(item.agentId, request, { signal })
                    .catch((error: unknown) => {
                        // Its picture went between being read and sent: once more, by itself.
                        if (stickerRefusalOf(error) !== "sticker_changed") throw error;
                        return client.sendMessage(item.agentId, request, { signal });
                    });
                if (response.message.id !== item.id)
                    throw new Error("The message identity did not match.");
                return { kind: "message", response };
            },
            restored(item) {
                if (item.kind === "task") {
                    if (!taskOf(item.id) && !cloudTasks.has(item.id))
                        void createTask(
                            item.name,
                            item.mode,
                            item.draft,
                            undefined,
                            item.content,
                            item,
                        ).task.catch(() => undefined);
                    return;
                }
                const entry = sessions.get(item.agentId);
                if (entry) cloudEcho(entry, item);
            },
            changed(agentId) {
                const entry = sessions.get(agentId);
                if (entry) {
                    for (const item of outbox?.entries(agentId) ?? []) cloudEcho(entry, item);
                    publishSession(entry, true);
                }
            },
            missing(item) {
                if (item.kind === "task") {
                    const waiting = cloudTasks.get(item.id);
                    cloudTasks.delete(item.id);
                    if (waiting)
                        void cloudRequestBound(lifetime, (signal) =>
                            client.getTask(item.id, { signal }),
                        )
                            .then((response) => taskCheck(item, response))
                            .then(waiting.resolve, waiting.reject);
                    return;
                }
                const entry = sessions.get(item.agentId);
                const message = entry?.messages.get(item.id);
                if (message && !message.pendingSend) {
                    cloudAcceptances.get(item.id)?.accept();
                    cloudAcceptances.delete(item.id);
                    return;
                }
                // A second window might have received the HTTP result before our
                // feed. Only release a pending question on authoritative evidence.
                void cloudRequestBound(lifetime, (signal) =>
                    sentMessageFind(item.agentId, item.id, signal),
                )
                    .catch(() => null)
                    .then((found) => {
                        if (lifetime.aborted) return;
                        if (found !== null) {
                            updateMessage(item.agentId, found, found.runId);
                            cloudAcceptances.get(item.id)?.accept();
                            cloudAcceptances.delete(item.id);
                        } else
                            cloudMessageRemove(
                                item.agentId,
                                item.id,
                                new UserError(t().desktop.cloudMessages.removedElsewhere),
                            );
                    });
            },
            accepted(item, answer) {
                if (item.kind === "task") {
                    const waiting = cloudTasks.get(item.id);
                    cloudTasks.delete(item.id);
                    if (answer?.kind === "task") {
                        if (waiting) waiting.resolve(answer.response);
                        else taskResponseAdopt(answer.response);
                    }
                    return;
                }
                sendConfirmations.delete(item.id);
                if (answer?.kind === "message") {
                    sendResponseAdopt(item.agentId, answer.response);
                    background(ensureMessageUsers([answer.response.message]));
                } else {
                    const entry = sessions.get(item.agentId);
                    if (entry?.messages.get(item.id)?.pendingSend)
                        background(requestSessionLoad(entry));
                }
                cloudAcceptances.get(item.id)?.accept();
                cloudAcceptances.delete(item.id);
            },
            refused(item, reason) {
                if (item.kind === "task") {
                    const waiting = cloudTasks.get(item.id);
                    cloudTasks.delete(item.id);
                    waiting?.reject(reason ?? new UserError(t().desktop.cloudMessages.discarded));
                    return;
                }
                cloudMessageRemove(
                    item.agentId,
                    item.id,
                    reason ?? new UserError(t().desktop.cloudMessages.discarded),
                );
            },
            unsendable(item, error) {
                // Content nobody opened yet is not made at all, and whoever asked is
                // told; one that was, as a thread, keeps its row and its words, to be
                // sent again.
                if (item.kind === "task")
                    return item.content !== undefined &&
                        !sessions.has(item.agentId) &&
                        !cloudRetryable(error)
                        ? happyAgentUserError(error)
                        : undefined;
                // A sticker that is gone is gone at every retry, and must not hold up the chat.
                const code = stickerRefusalOf(error);
                if (code !== undefined)
                    return new MessageRefusedError(t().desktop.cloudMessages.messageRefused, code);
                // What it forwards or answers was deleted meanwhile, or can't be: no
                // retry can send it, so its own words go back to the composer that waits for them. After a
                // restart none does, and it stays a failed message, words and all.
                const refusal = cloudAcceptances.has(item.id)
                    ? carriedRefusal(item, error)
                    : undefined;
                return (
                    refusal &&
                    new (refusal.final ? MessageCarriedGoneError : MessageRefusedError)(
                        refusal.message,
                    )
                );
            },
            retried(item) {
                // Refused for a model that is gone, a message goes to the one picked
                // for the chat since, and only to one picked: never to a default.
                if (item.kind !== "message" || config === undefined) return item;
                const { providers } = config;
                // One the server turned off stays listed, as the picker knows too.
                const offered = (mode: MessageMode): boolean => {
                    const provider = providers[mode.providerId];
                    return (
                        provider?.enabled === true &&
                        provider.models.some((model) => model.enabled && model.id === mode.modelId)
                    );
                };
                const mode = item.request.mode;
                const draft = agentDrafts.get(item.agentId);
                const stored = agentModes.get(item.agentId);
                const intended = intendedModes.get(item.agentId);
                if (!mode || offered(mode) || !(intended ?? draft?.value ?? stored)) return item;
                const picked = modeOf(config, draft, stored, intended);
                if (!offered(picked)) return item;
                const { permissionMode } = mode;
                return {
                    ...item,
                    request: { ...item.request, mode: { ...picked, permissionMode } },
                };
            },
            revised(item, error) {
                // With no composer left to take the words back, they wait without
                // the message they can't answer: Retry then sends them alone.
                if (
                    item.kind !== "message" ||
                    item.request.replyToId === undefined ||
                    carriedRefusal(item, error)?.final !== true
                )
                    return undefined;
                const { replied: _replied, request, ...rest } = item;
                const { replyToId: _replyToId, ...alone } = request;
                const next = { ...rest, request: alone };
                const entry = sessions.get(item.agentId);
                if (entry) cloudEcho(entry, next, true);
                return next;
            },
        });
        cloudDrafts = journal?.drafts;
        try {
            await outbox.restore();
            const edits = await cloudDrafts?.read();
            if (lifetime.aborted) return;
            for (const edit of edits ?? []) {
                const previousDraft = agentDrafts.get(edit.agentId) ?? {
                    value: null,
                    updatedAt: null,
                };
                if (
                    (previousDraft.updatedAt ?? 0) >= edit.updatedAt ||
                    draftRevisions.has(edit.agentId)
                )
                    continue;
                const save = { ...edit, revision: 1, previousDraft };
                draftRevisions.set(edit.agentId, save.revision);
                replaceDraft(edit.agentId, save.draft);
                heldDraftSaves.set(edit.agentId, save);
            }
        } catch {
            // Denied storage must not hide the account or take the feed down.
            // enqueue will reject before clearing the composer in this case.
            if (!lifetime.aborted)
                reportDebug({
                    level: "warning",
                    message: "Cloud storage unavailable",
                    source: "connection",
                });
        }
        if (!lifetime.aborted) outbox?.onlineSet(!writesHeld());
    };

    /**
     * Starts a home card's chat on Happy Cloud: the server makes the task with
     * the identities named here, and hands its agent the card's context and
     * prompt as one hidden input, so nothing of either is ever in the
     * transcript. A retry with the same task ID answers the same task.
     */
    const homeCardStartSend = async (
        cardId: string,
        taskId: string,
        agentId: string,
        mode: CreateTaskMode | undefined,
    ): Promise<TaskResponse> => {
        const request = cloudRequest;
        if (!request || config === undefined)
            throw new UserError(t().desktop.cloudMessages.stillConnecting);
        const body = {
            id: taskId,
            agentId,
            mutationId: taskId,
            mode: modeFromInput(mode ?? {}, config),
            ...(environmentDeviceId !== undefined &&
            (environmentStored !== undefined || environmentAccepted())
                ? { deviceId: environmentDeviceId }
                : {}),
        };
        const answer = (await cloudRequestBound(rootController.signal, (signal) =>
            request(
                "POST",
                `v0/home-cards/${encodeURIComponent(cardId)}/start`,
                body,
                undefined,
                signal,
            ),
        )) as Partial<TaskResponse> | null;
        if (!answer?.task || answer.task.id !== taskId || answer.task.agent?.id !== agentId)
            throw new UserError(t().desktop.cloudMessages.cardChatNotStarted);
        return { task: answer.task, membership: answer.membership ?? null };
    };

    /**
     * Discards a task whose creation the server refused, for leaving or archiving it: there is
     * nothing on the server to leave or archive, and the task's own lane waits for a creation
     * that never lands. Answers whether it did.
     */
    const taskRefusedDiscard = (taskId: string): boolean => {
        const agentId = taskCreations.get(taskId)?.task.agent.id;
        const delivery = agentId === undefined ? undefined : outbox?.delivery(agentId);
        if (delivery?.id !== taskId || delivery.status !== "failed") return false;
        outbox!.action(agentId!, taskId, "discard");
        return true;
    };

    const createTask = (
        name?: string,
        mode?: CreateTaskMode,
        draft?: boolean,
        first?: CloudFirstMessage,
        content?: CreateTaskContent,
        restored?: Extract<CloudOutgoing, { kind: "task" }>,
        homeCardId?: string,
    ): TaskCreationRequest => {
        // As with a bot, all three identities are named here, and the task
        // id doubles as the mutation key so a request repeated after a
        // dropped answer settles on the task already made.
        const taskId = restored?.id ?? nextId();
        // Happy Cloud has no workspace: its task is named by its own ID.
        const workspaceId = happyCloud ? taskId : nextId();
        const agentId = restored?.agentId ?? nextId();
        const createdAt = restored?.createdAt ?? now();
        // Publish all three identities before requesting creation.
        const optimistic: TaskCreation = {
            membershipObserved: false,
            task: {
                ...(content === undefined
                    ? {}
                    : { about: { kind: content.kind, id: agentId, format: content.format } }),
                ...(content?.private === true ? { private: true } : {}),
                agent: {
                    id: agentId,
                    workspaceId,
                    parentAgentId: null,
                    // The host titles a task's agent with the task's name.
                    title: name ?? "New Task",
                    titleStatus: "idle",
                    status: "idle",
                    subagents: { total: 0, running: 0 },
                    processes: { running: 0 },
                    pendingQuestionId: null,
                    unread: null,
                    orderKey: agentId,
                    lastCursor: cursor ?? "",
                    version: agentId,
                    createdAt,
                    updatedAt: createdAt,
                    // The host counts its making as its last activity,
                    // which is what places it at the top of Recent.
                    lastActivityAt: createdAt,
                    archivedAt: null,
                },
                archivedAt: null,
                // Its maker owns it, and an owner may archive and edit their own task.
                canArchive: true,
                canEdit: true,
                // Where the folder is, the host decides; nothing is placed
                // in it before the host has answered.
                compute: { type: "host", path: "" },
                createdAt,
                creatorAgentId: null,
                ...(draft === true ? { draft: true } : {}),
                folderName: "",
                id: taskId,
                name: name ?? "New Task",
                ownerUserId: currentUserId ?? null,
                // The maker is its owner and is in it from the start.
                ownerLeftAt: null,
                status: "active",
                updatedAt: createdAt,
                version: taskId,
                workspaceId,
            },
            // The host joins the maker at the top of their own list.
            membership: {
                joinedAt: createdAt,
                orderKey: orderKeyBefore(
                    taskMembershipFirstKey(groupsStore.getState().taskMemberships),
                ),
                taskId,
                unread: null,
                userId: currentUserId ?? null,
            },
        };
        taskCreations.set(taskId, optimistic);
        if (config !== undefined) {
            const intended = modeFromInput(mode ?? {}, config);
            intendedModes.set(agentId, intended);
            agentModes.set(agentId, intended);
        }
        unannouncedAgents.add(agentId);
        groupsStore.setState((state) => ({
            tasks: replaceResource(state.tasks, optimistic.task),
            taskMemberships: taskMembershipsReplace(state.taskMemberships, optimistic.membership),
        }));
        publishGroups();
        const item: Extract<CloudOutgoing, { kind: "task" }> = restored ?? {
            kind: "task",
            id: taskId,
            agentId,
            createdAt,
            ...(name === undefined ? {} : { name }),
            ...(mode === undefined ? {} : { mode }),
            ...(draft === undefined ? {} : { draft }),
            ...(content === undefined ? {} : { content }),
        };
        let initial: CloudOutgoing | undefined;
        if (happyCloud && first && config) {
            const id = nextId();
            const images = first.images.map((image) => ({
                type: "image" as const,
                mimeType: image.mediaType,
                data: image.data,
            }));
            const text = first.text.trim()
                ? first.text
                : [
                      ...images.map((image) => `[image:${image.mimeType}]`),
                      ...(first.uploads ?? []).map((file) => `[file:${file.name}]`),
                  ].join("");
            rememberUserMessageId(id);
            initial = {
                kind: "message",
                ...(first.uploads?.length ? { uploads: first.uploads } : {}),
                id,
                agentId,
                createdAt,
                request: {
                    id,
                    text,
                    delivery: "steer",
                    mode: modeFromInput(mode ?? {}, config),
                    ...(images.length ? { content: images } : {}),
                    ...(environmentDeviceId !== undefined &&
                    (environmentStored !== undefined || environmentAccepted())
                        ? { deviceId: environmentDeviceId }
                        : {}),
                },
            };
        }
        const queued =
            !restored && outbox && homeCardId === undefined
                ? outbox.enqueue(item, initial)
                : undefined;
        const task = (
            homeCardId !== undefined
                ? homeCardStartSend(homeCardId, taskId, agentId, mode)
                : happyCloud
                  ? cloudTaskWait(item, queued)
                  : client.createTask(
                        {
                            agentId,
                            ...(draft === true ? { draft: true } : {}),
                            id: taskId,
                            mutationId: taskId,
                            // Left out rather than sent blank: an absent name is
                            // what asks the host to name it from the first message.
                            ...(name === undefined ? {} : { name }),
                            ...(happyCloud ? {} : { workspaceId }),
                        },
                        { signal: rootController.signal },
                    )
        )
            .catch((error: unknown) => {
                const confirmed = taskOf(taskId);
                if (confirmed !== undefined && confirmed !== optimistic.task)
                    return {
                        task: confirmed,
                        membership:
                            groupsStore
                                .getState()
                                .taskMemberships.find((entry) => entry.taskId === taskId) ?? null,
                    };
                taskCreations.delete(taskId);
                unannouncedAgents.delete(agentId);
                intendedModes.delete(agentId);
                agentModes.delete(agentId);
                agentDrafts.delete(agentId);
                draftRevisions.delete(agentId);
                draftSaveCancel(agentId);
                if (taskOf(taskId) === optimistic.task) {
                    groupsStore.setState((state) => ({
                        tasks: state.tasks.filter((entry) => entry.id !== taskId),
                        taskMemberships: state.taskMemberships.filter(
                            (entry) => entry.taskId !== taskId,
                        ),
                    }));
                    publishGroups();
                }
                throw error;
            })
            .then((response) => {
                unannouncedAgents.delete(agentId);
                // Membership events received while creating outrank this response.
                taskResponseAdopt({
                    ...response,
                    membership: optimistic.membershipObserved
                        ? (groupsStore
                              .getState()
                              .taskMemberships.find((entry) => entry.taskId === taskId) ?? null)
                        : response.membership,
                });
                taskCreations.delete(taskId);
                adoptAgent(response.task.agent);
                const entry = sessions.get(agentId);
                if (entry !== undefined) background(requestSessionLoad(entry));
                return taskOwned(response.task);
            });
        // Both task actions and agent writes depend on successful creation.
        const created = task.then(() => undefined);
        sessionCreations.set(agentId, created);
        // A first turn may wait on the task's agent as on any created one.
        sessionCreationOutcomes.set(agentId, created);
        while (sessionCreationOutcomes.size > 256)
            sessionCreationOutcomes.delete(sessionCreationOutcomes.keys().next().value!);
        const settled = created.catch(() => undefined);
        const queueKeys = [`agent:${agentId}`, `task:${taskId}`];
        for (const key of queueKeys) mutationQueues.set(key, created);
        void settled.finally(() => {
            if (sessionCreations.get(agentId) === created) sessionCreations.delete(agentId);
            for (const key of queueKeys)
                if (mutationQueues.get(key) === created) mutationQueues.delete(key);
        });
        return { agentId, task, taskId, workspaceId, ...(initial && queued ? { queued } : {}) };
    };

    background(runUpdates());
    background(runGitWatchRenewal());

    const taskDirectoryHold = (): (() => void) => {
        directoryReaders++;
        taskDirectoryRead();
        return () => {
            directoryReaders--;
        };
    };

    return {
        happyCloud,
        taskDirectoryHold,
        ...(happyCloud
            ? {
                  taskAccess: {
                      subscribe(listener) {
                          const own = (lost: TaskLost | null): void => listener(lost);
                          taskAccessListeners.add(own);
                          return () => taskAccessListeners.delete(own);
                      },
                      artifacts: () =>
                          groupsStore
                              .getState()
                              .tasks.flatMap(({ about, agent }) =>
                                  about?.kind === "artifact" ? [agent.id] : [],
                              ),
                      subtasks: (agentId) => {
                          const task = groupsStore
                              .getState()
                              .tasks.find(({ agent }) => agent.id === agentId);
                          return (
                              task &&
                              (task.agent.subtasks ?? []).flatMap((child) =>
                                  agentArchived(child)
                                      ? []
                                      : [{ agentId: child.id, title: child.title ?? "" }],
                              )
                          );
                      },
                      titles: (agentIds) =>
                          new Map(
                              agentIds.size === 0
                                  ? []
                                  : groupsStore
                                        .getState()
                                        .tasks.flatMap(({ agent, name }) =>
                                            agentIds.has(agent.id) && name
                                                ? [[agent.id, name] as const]
                                                : [],
                                        ),
                          ),
                      tasksFollow(listener) {
                          const release = taskDirectoryHold();
                          const stop = groupsStore.subscribe(() => listener());
                          return () => {
                              stop();
                              release();
                          };
                      },
                      gone(agentIds) {
                          for (const { id, agent } of groupsStore.getState().tasks)
                              if (agentIds.has(agent.id)) taskRefetch(id);
                      },
                  },
              }
            : {}),
        conversationIdOf: (agent) => agentOwned(agent).workspaceId,
        conversationAt(groupId) {
            // A subtask shares its owner's ID as a group but has a folder of its own, so its
            // files are named by its agent's ID.
            const agent =
                (botOf(groupId) ?? taskOf(groupId))?.agent ??
                (happyCloud ? agentIndexCurrent().found.get(groupId)?.agent : undefined);
            if (agent === undefined) return undefined;
            const compute = agent.compute === undefined ? undefined : computeProject(agent.compute);
            return {
                agentId: agent.id,
                computerId: compute?.kind === "computer" ? compute.computerId : null,
            };
        },
        compatibility: () => compatibility,
        teammates: () =>
            teammates.flatMap((teammate) =>
                teammate.id === currentUserId
                    ? []
                    : [teammateCurrent(teammate, users.profiles.get(teammate.id))],
            ),
        team: () => ({
            ...(currentUserId === undefined ? {} : { viewerId: currentUserId }),
            members: teammates.map((teammate) =>
                teammateCurrent(teammate, users.profiles.get(teammate.id)),
            ),
        }),
        config: () => (configReload === undefined ? config : undefined),
        configRead: () =>
            configReload?.read ?? configFetch(deadlineSignal(SNAPSHOT_RESPONSE_TIMEOUT_MS)),
        configCheck: () => background(reloadConfig()),
        configSubscribe(listener) {
            configListeners.add(listener);
            return () => configListeners.delete(listener);
        },
        sync: sync.source,
        historyArtifacts,
        historyLinkPreviews,
        retry: retryUpdates,
        resume: () => {
            // A wait that can be woken is the only sign that no attempt is under way.
            if (retryWake) retryUpdates();
        },
        environmentCheck: environmentReport,
        connectGroups(subscription) {
            if (closed) throw new Error("This Happy Agent connection is closed.");
            // Whatever waits to be published reaches the subscribers already
            // here first, so the newcomer starts from the same projection.
            groupsFlush();
            const subscriber: GroupsSubscriber = { ...subscription, closed: false };
            groupSubscribers.add(subscriber);
            subscriber.onChange(
                groupsStore.getState().groups,
                groupState(),
                groupsStore.getState().botGroups,
                groupsStore.getState().taskGroups,
                undefined,
            );
            return {
                projects: () => {
                    groupsFlush();
                    return groupsStore.getState().groups;
                },
                bots: () => {
                    groupsFlush();
                    return groupsStore.getState().botGroups;
                },
                tasks: () => {
                    groupsFlush();
                    return groupsStore.getState().taskGroups;
                },
                state: groupState,
                close: () => {
                    subscriber.closed = true;
                    groupSubscribers.delete(subscriber);
                },
            };
        },
        toolDetailsRead,
        processCommandsRead,
        prefetchSession(sessionId) {
            if (closed) return;
            if (happyCloud) {
                if (intended !== sessionId && sidebarRows?.agentIds.includes(sessionId)) {
                    intended = sessionId;
                    background(preloadRecentSessions());
                }
                return;
            }
            const known = sessions.get(sessionId);
            if (known !== undefined) {
                // Already cached: only a cache a lost cursor made stale is read again.
                void ensureSessionLoaded(known);
                return;
            }
            void ensureSessionLoaded(sessionEntryCreate(sessionId));
        },
        sidebarRowsUpdate(rows) {
            if (closed) return;
            const limit = preloadLimit();
            const reported = sidebarRows !== undefined;
            const before = recentAgents(limit).map((agent) => agent.id);
            sidebarRows = rows;
            // Only a change to what would be read ahead is worth a pass.
            if (
                reported &&
                deepEqual(
                    before,
                    recentAgents(limit).map((agent) => agent.id),
                )
            )
                return;
            background(preloadRecentSessions());
        },
        connectSession(subscription) {
            if (closed) throw new Error("This Happy Agent connection is closed.");
            if (happyCloud) warmingCancel();
            const warmed = preloadedSessions.delete(subscription.sessionId);
            const entry =
                sessions.get(subscription.sessionId) ?? sessionEntryCreate(subscription.sessionId);
            if (happyCloud && warmed && entry.historyLoaded) {
                background(
                    ensureMessageUsers([...entry.messages.values()].map(({ message }) => message)),
                );
            }
            const wasInactive = entry.subscribers.size === 0;
            const subscriber: SessionSubscriber = {
                ...subscription,
                closed: false,
                following: false,
            };
            entry.subscribers.add(subscriber);
            const unpublished = sessionsUnpublished.has(entry);
            if (
                unpublished ||
                (wasInactive &&
                    !entry.reconcileRequired &&
                    entry.agent !== undefined &&
                    config !== undefined)
            ) {
                // Metadata can change while the session has no subscribers, so
                // the retained store may be older even when no transcript
                // reload is required. Re-project once on reactivation before
                // handing the snapshot to the new reader. The new reader is
                // answered now even in the middle of a burst of events.
                answeredQuestionRecord(entry);
                sessionsUnpublished.delete(entry);
                sessionPublishNow(entry, true);
            } else {
                subscriber.onChange(entry.store.elements(), entry.store.session());
                genUiActionsToldUpdate(entry.id, entry.store.elements());
            }
            void ensureSessionLoaded(entry);
            const connectedEntry = entry;
            return {
                elements: () => {
                    sessionUnpublishedFlush(connectedEntry);
                    return connectedEntry.store.elements();
                },
                session: () => {
                    sessionUnpublishedFlush(connectedEntry);
                    return connectedEntry.store.session();
                },
                loadMore: (token) => {
                    void loadEarlier(connectedEntry, token);
                },
                messageWindowRead: (messageId) => messageWindowRead(connectedEntry, messageId),
                gapFill: () => {
                    void gapFill(connectedEntry);
                },
                reactionSet: (messageId, emoji, on) => {
                    if (!connectedEntry.messages.has(messageId)) return;
                    if (connectedEntry.reactionFailure !== undefined) {
                        connectedEntry.reactionFailure = undefined;
                        publishSession(connectedEntry);
                    }
                    reactionsKeeper?.set(reactionKey(connectedEntry.id, messageId), emoji, on);
                },
                followingSet: (following) => {
                    subscriber.following = following;
                },
                close: () => {
                    subscriber.closed = true;
                    connectedEntry.subscribers.delete(subscriber);
                    if (connectedEntry.subscribers.size === 0) {
                        if (connectedEntry.processCommands instanceof AbortController) {
                            connectedEntry.processCommands.abort();
                            delete connectedEntry.processCommands;
                        }
                        cloudChatStale.delete(connectedEntry.id);
                        outbox?.refreshed(connectedEntry.id);
                        cloudReady();
                    }
                    // A load nobody reads any more holds no one else's updates back; whatever it
                    // held is applied now and marks it to reconcile once it lands.
                    if (connectedEntry.hydrating) drainHydrationBroadcastEvents();
                    settleSessionIfIdle(connectedEntry);
                    if (connectedEntry.subscribers.size === 0)
                        genUiActionsToldUpdate(connectedEntry.id);
                    if (
                        connectedEntry.subscribers.size === 0 &&
                        sessions.get(connectedEntry.id) === connectedEntry
                    ) {
                        releaseSession(connectedEntry);
                    }
                },
            };
        },
        projects: {
            async add(path, addOptions = {}) {
                if (happyCloud) throw new UserError(happyCloudNoProjects());
                try {
                    const response = await client.registerProject(
                        {
                            path,
                            ...(addOptions.projectId === undefined
                                ? {}
                                : { projectId: addOptions.projectId }),
                        },
                        { signal: addOptions.signal ?? rootController.signal },
                    );
                    adoptProject(response.project, [
                        { type: "project_added", projectId: response.project.id },
                    ]);
                    return response.project;
                } catch (error) {
                    throw projectRegistrationError(error);
                }
            },
            archive(projectId) {
                const mutationId = nextId();
                const project = groupsStore
                    .getState()
                    .projects.find((candidate) => candidate.id === projectId);
                if (project === undefined) {
                    return mutation(
                        "archive_project",
                        mutationId,
                        () => Promise.reject(new Error("The project is not loaded.")),
                        undefined,
                        undefined,
                        undefined,
                        `project:${projectId}`,
                    );
                }
                return mutation(
                    "archive_project",
                    mutationId,
                    () =>
                        client.archiveProject(projectId, {
                            ifMatch:
                                groupsStore
                                    .getState()
                                    .projects.find((candidate) => candidate.id === projectId)
                                    ?.version ?? project.version,
                            mutationId,
                            signal: deadlineSignal(),
                        }),
                    ({ project: updated }) => {
                        adoptProject(updated);
                    },
                    undefined,
                    undefined,
                    `project:${projectId}`,
                );
            },
            clone(input) {
                const projectId = input.projectId ?? nextId();
                return mutation(
                    "create_project",
                    projectId,
                    () =>
                        happyCloud
                            ? Promise.reject(new UserError(happyCloudNoProjects()))
                            : client.cloneProject(
                                  {
                                      name: input.name,
                                      projectId,
                                      source: input.source,
                                  },
                                  { signal: rootController.signal },
                              ),
                    ({ project }) =>
                        adoptProject(project, [{ type: "project_added", projectId: project.id }]),
                );
            },
        },
        createWorkspace(input) {
            const workspaceId = nextId();
            if (happyCloud)
                return mutation("create_workspace", workspaceId, () =>
                    Promise.reject(new UserError(happyCloudNoProjects())),
                );
            const project = groupsStore
                .getState()
                .projects.find((candidate) => candidate.id === input.projectId);
            const parent = workspaceOf(input.projectId);
            const createdAt = now();
            if (project !== undefined && parent !== undefined) {
                const optimistic: Workspace = {
                    agents: [],
                    archivedAt: null,
                    base: {
                        commit: project.git?.head ?? "",
                        ref: input.baseRef ?? project.defaultBranch ?? "HEAD",
                    },
                    compute: parent.compute,
                    createdAt,
                    creatorAgentId: null,
                    git: project.git,
                    id: workspaceId,
                    initialization: { attempt: 0, error: null, status: "initializing" },
                    kind: project.worktreeSupport === "supported" ? "worktree" : "copy",
                    name: input.name,
                    nameSource: "generated",
                    orderKey: workspaceId,
                    parentId: input.projectId,
                    projectId: input.projectId,
                    status: "active",
                    updatedAt: createdAt,
                    version: workspaceId,
                };
                groupsStore.setState((state) => ({
                    workspaces: replaceResource(state.workspaces, optimistic),
                }));
                publishGroups([
                    {
                        type: "workspace_added",
                        projectId: input.projectId,
                        workspaceId: optimistic.id,
                    },
                ]);
            }
            return mutation(
                "create_workspace",
                workspaceId,
                () =>
                    client.createWorkspace(
                        {
                            id: workspaceId,
                            mutationId: workspaceId,
                            name: input.name,
                            // Desktop-created workspaces begin with a placeholder
                            // name so the first chat can give the workspace its
                            // durable generated name.
                            nameConfigured: false,
                            parentId: input.projectId,
                            ...(input.baseRef === undefined ? {} : { baseRef: input.baseRef }),
                        },
                        { signal: rootController.signal },
                    ),
                ({ workspace }) =>
                    // This route only ever makes a workspace inside a project,
                    // so the delta names the project that was asked for rather
                    // than the response field a bot's workspace leaves null.
                    adoptWorkspace(workspace, [
                        {
                            type: "workspace_added",
                            projectId: input.projectId,
                            workspaceId: workspace.id,
                        },
                    ]),
                () => {
                    groupsStore.setState((state) => ({
                        workspaces: state.workspaces.filter(
                            (workspace) =>
                                workspace.id !== workspaceId || workspace.version !== workspaceId,
                        ),
                    }));
                    publishGroups();
                },
                undefined,
                `workspace:${workspaceId}`,
            );
        },
        archiveWorkspace(_projectId, workspaceId) {
            const mutationId = nextId();
            const workspace = workspaceOf(workspaceId);
            if (workspace === undefined) {
                return mutation(
                    "archive_workspace",
                    mutationId,
                    () => Promise.reject(new Error("The workspace is not loaded.")),
                    undefined,
                    undefined,
                    undefined,
                    `workspace:${workspaceId}`,
                );
            }
            return mutation(
                "archive_workspace",
                mutationId,
                () =>
                    client.archiveWorkspace(workspaceId, {
                        ifMatch: workspaceOf(workspaceId)?.version ?? workspace.version,
                        mutationId,
                        signal: deadlineSignal(),
                    }),
                ({ workspace: updated }) => adoptWorkspace(updated),
                undefined,
                undefined,
                `workspace:${workspaceId}`,
            );
        },
        createSession(input, checkoutReady) {
            const sessionId = nextId();
            const workspaceId = resolveWorkspaceId(input, groupsStore.getState().workspaces);
            if (workspaceId === undefined) {
                return mutation(
                    "create_session",
                    sessionId,
                    () => Promise.reject(new Error("No workspace matches this agent.")),
                    undefined,
                    undefined,
                    sessionId,
                    `agent:${sessionId}`,
                );
            }
            if (config !== undefined) {
                const mode = modeFromInput(input, config);
                intendedModes.set(sessionId, mode);
                agentModes.set(sessionId, mode);
            }
            unannouncedAgents.add(sessionId);
            const workspace = workspaceOf(workspaceId);
            const createdAt = now();
            if (workspace !== undefined) {
                const optimistic: Agent = {
                    id: sessionId,
                    workspaceId,
                    parentAgentId: null,
                    title: null,
                    titleStatus: "idle",
                    status: "idle",
                    subagents: { total: 0, running: 0 },
                    processes: { running: 0 },
                    pendingQuestionId: null,
                    unread: null,
                    orderKey: sessionId,
                    lastCursor: cursor ?? "",
                    version: sessionId,
                    createdAt,
                    updatedAt: createdAt,
                    archivedAt: null,
                };
                replaceAgent(optimistic);
                publishGroups([{ type: "session_added", sessionId }]);
            }
            return mutation(
                "create_session",
                sessionId,
                async () => {
                    // The name above is already out in the world; only the
                    // request waits. A workspace still being prepared settles
                    // this first, and its failure is this creation's failure.
                    if (checkoutReady !== undefined) await checkoutReady;
                    try {
                        return await client.createAgent(
                            {
                                id: sessionId,
                                mutationId: sessionId,
                                workspaceId,
                            },
                            { signal: deadlineSignal() },
                        );
                    } catch (error) {
                        if (
                            rootController.signal.aborted ||
                            (error instanceof HappyAgentApiError && error.status < 500)
                        ) {
                            throw error;
                        }
                        // The daemon may have committed the chosen agent ID and
                        // only lost the HTTP response. Read that exact resource
                        // back before declaring creation failed and releasing
                        // the first queued send.
                        try {
                            return await client.getAgent(sessionId, { signal: deadlineSignal() });
                        } catch {
                            throw error;
                        }
                    }
                },
                ({ agent, slashCommands }) => {
                    unannouncedAgents.delete(sessionId);
                    sessionCreationCatalogs.set(sessionId, slashCommands);
                    while (sessionCreationCatalogs.size > 256)
                        sessionCreationCatalogs.delete(
                            sessionCreationCatalogs.keys().next().value!,
                        );
                    if (adoptAgent(agent)) {
                        publishGroups([{ type: "session_added", sessionId: agent.id }]);
                    }
                    // The daemon can answer for this agent now. A reader who has
                    // been sitting in it since before it existed gets its real
                    // transcript without having asked for one.
                    const entry = sessions.get(sessionId);
                    if (entry !== undefined) background(requestSessionLoad(entry));
                },
                () => {
                    unannouncedAgents.delete(sessionId);
                    const authoritative = agentOf(sessionId);
                    if (authoritative !== undefined && authoritative.version !== sessionId) {
                        return false;
                    }
                    intendedModes.delete(sessionId);
                    agentModes.delete(sessionId);
                    agentDrafts.delete(sessionId);
                    draftRevisions.delete(sessionId);
                    draftSaveCancel(sessionId);
                    groupsStore.setState((state) => ({
                        workspaces: state.workspaces.map((candidate) =>
                            candidate.id === workspaceId
                                ? {
                                      ...candidate,
                                      agents: candidate.agents.filter(
                                          (agent) =>
                                              agent.id !== sessionId || agent.version !== sessionId,
                                      ),
                                  }
                                : candidate,
                        ),
                        projects: state.projects.map((candidate) =>
                            candidate.id === workspaceId
                                ? {
                                      ...candidate,
                                      agents: candidate.agents.filter(
                                          (agent) =>
                                              agent.id !== sessionId || agent.version !== sessionId,
                                      ),
                                  }
                                : candidate,
                        ),
                    }));
                    publishGroups([{ type: "session_removed", sessionId }]);
                    return true;
                },
                sessionId,
                `agent:${sessionId}`,
            );
        },
        markSessionRead(sessionId, messageId) {
            return sessionReadMark(sessionId, messageId);
        },
        sendMessage(sessionId, message, prepared) {
            const mutationId = nextId();
            const acceptance = sendAcceptanceCreate(mutationId);
            const created = sessionCreations.get(sessionId);
            const agent = sessions.get(sessionId)?.agent ?? agentOf(sessionId);
            if (agent === undefined || config === undefined) {
                acceptance.reject(new Error("The agent is not loaded."));
                reportMutationFailure(
                    "send_message",
                    mutationId,
                    new Error("The agent is not loaded."),
                );
                return mutationId;
            }
            const input = typeof message === "string" ? { text: message } : message;
            if (happyCloud && !outbox) {
                const error = new UserError(t().desktop.cloudMessages.stillConnectingShortly);
                acceptance.reject(error);
                throw error;
            }
            const mode = modeOf(
                config,
                agentDrafts.get(sessionId),
                agentModes.get(sessionId),
                intendedModes.get(sessionId),
            );
            // A Happy Cloud file block is the server's to show once it holds
            // the message: the pending row carries only what it can draw.
            const files = (input.content ?? []).filter((block) => block.type === "file");
            const forwarded =
                input.forwarding === undefined
                    ? undefined
                    : messageForwardedSend(input.forwarding, (channelId, digest) =>
                          endpointUrl(
                              endpoint,
                              `v0/messaging/channels/${encodeURIComponent(channelId)}/files/${encodeURIComponent(digest)}`,
                          ),
                      );
            const replied =
                input.replying === undefined ? undefined : messageRepliedSend(input.replying);
            const content = input.content
                ?.filter((block) => block.type !== "file")
                .map((block) =>
                    block.type === "image"
                        ? {
                              type: "image" as const,
                              mimeType: block.mediaType,
                              data: block.data,
                          }
                        : block,
                ) ?? [{ type: "text" as const, text: input.text }];
            // A sticker goes by its id alone; the row draws the block the
            // server is about to resolve it to.
            const sticker = input.sticker;
            const stickerEcho = sticker === undefined ? undefined : stickerEchoBlock(sticker);
            const richContent = content.filter((block) => block.type !== "text");
            // The composer deliberately permits an image-only turn, while the
            // daemon's send contract requires non-empty display text. Happy Agent uses
            // the image media types as the canonical display fallback; a tool
            // request names the tool it asks for.
            const requestText =
                input.text.trim().length > 0
                    ? input.text
                    : [
                          ...richContent.map((block) =>
                              block.type === "image"
                                  ? `[image:${block.mimeType}]`
                                  : `[tool:${block.name}]`,
                          ),
                          ...files.map((block) => `[file:${block.name}]`),
                          ...(input.uploads ?? []).map((file) => `[file:${file.name}]`),
                      ].join("");
            // Always steer: a message sent mid-run interrupts the run rather
            // than waiting behind it, and on an idle agent the daemon treats
            // steer and queue identically.
            const delivery = "steer" as const;
            const request: SendMessageRequest = {
                id: mutationId,
                ...(sticker !== undefined
                    ? { content: [{ type: "sticker" as const, stickerId: sticker.id }] }
                    : {
                          text: requestText,
                          ...(input.forwarding === undefined
                              ? {}
                              : {
                                    forward: happyMessagingForwardRequest(input.forwarding.source),
                                }),
                          ...(richContent.length === 0 && files.length === 0
                              ? {}
                              : {
                                    // The SDK's blocks are a Happy Agent daemon's; Happy
                                    // Cloud adds the file block, which only it is sent.
                                    content: [
                                        ...richContent,
                                        ...files,
                                    ] as unknown as typeof richContent,
                                }),
                      }),
                ...(input.replying === undefined
                    ? {}
                    : { replyToId: input.replying.source.messageId }),
                delivery,
                mode,
                ...(environmentDeviceId !== undefined &&
                (environmentStored !== undefined || environmentAccepted())
                    ? { deviceId: environmentDeviceId }
                    : {}),
            };
            let confirmSend!: () => void;
            const confirmed = new Promise<void>((resolve) => {
                confirmSend = resolve;
            });
            sendConfirmations.set(mutationId, confirmSend);
            rememberUserMessageId(mutationId);
            const entry = sessions.get(sessionId);
            if (entry !== undefined) {
                prepared?.(mutationId);
                entry.messages.set(mutationId, {
                    message: {
                        id: mutationId,
                        role: "user",
                        createdAt: now(),
                        // The files ride the echo too, so their cards show
                        // before the server answers.
                        content: stickerEcho
                            ? [stickerEcho]
                            : ([
                                  ...(forwarded?.content ?? []),
                                  ...(input.uploads?.length
                                      ? [{ type: "text", text: requestText }, ...richContent]
                                      : [...content, ...files]),
                              ] as unknown as typeof content),
                        metadata: carriedMetadata({
                            ...(forwarded === undefined ? {} : { forwarded }),
                            ...(replied === undefined ? {} : { replied }),
                        }),
                        status: "pending",
                        delivery,
                        mode,
                        runId: null,
                    },
                    runId: null,
                    pendingSend: true,
                });
                publishSession(entry);
            }
            if (outbox && !richContent.some((block) => block.type === "tool_call_request")) {
                cloudAcceptances.set(mutationId, acceptance);
                const queued = outbox
                    .enqueue({
                        kind: "message",
                        id: mutationId,
                        agentId: sessionId,
                        createdAt: now(),
                        ...(input.uploads?.length ? { uploads: input.uploads } : {}),
                        ...(forwarded === undefined ? {} : { forwarded }),
                        ...(replied === undefined ? {} : { replied }),
                        ...(stickerEcho ? { sticker: stickerEcho } : {}),
                        request,
                    })
                    .catch(() => {
                        const error = new UserError(t().desktop.cloudMessages.messageNotSaved);
                        cloudMessageRemove(sessionId, mutationId, error);
                        throw error;
                    });
                cloudQueued.set(mutationId, queued);
                void queued.finally(() => cloudQueued.delete(mutationId)).catch(() => undefined);
                return mutationId;
            }
            return mutation(
                "send_message",
                mutationId,
                async () => {
                    if (created !== undefined) await created;
                    rootController.signal.throwIfAborted();
                    const response = await sendMessageWithRetry(sessionId, request, confirmed);
                    if (response !== undefined) await ensureMessageUsers([response.message]);
                    return response;
                },
                (response) => {
                    sendConfirmations.delete(mutationId);
                    if (response !== undefined) {
                        sendResponseAdopt(sessionId, response);
                    }
                    acceptance.accept();
                },
                () => {
                    sendConfirmations.delete(mutationId);
                    const current = sessions.get(sessionId);
                    const message = current?.messages.get(mutationId);
                    if (current !== undefined && message?.pendingSend) {
                        current.messages.delete(mutationId);
                        publishSession(current);
                        acceptance.reject(
                            new MessageRefusedError(t().desktop.cloudMessages.messageRefused),
                        );
                        return true;
                    }
                    // The event stream or bootstrap already confirmed this ID;
                    // a lost HTTP response must not turn a delivered message
                    // into a visible failure.
                    if (message === undefined)
                        acceptance.reject(
                            new Error(t().desktop.cloudMessages.acceptanceUnconfirmed),
                        );
                    else acceptance.accept();
                    return message === undefined;
                },
                sessionId,
                // Each send starts independently, including while another send
                // retries. Its mode is captured above and retries reuse its ID.
            );
        },
        sendQueuedWait: (id) => cloudQueued.get(id),
        deliveryAction: (sessionId, id, action) => outbox?.action(sessionId, id, action),
        messageEchoAdd(sessionId, message) {
            const entry = sessions.get(sessionId);
            if (entry === undefined || entry.subscribers.size === 0 || config === undefined)
                return false;
            if (entry.messages.has(message.id)) return true;
            rememberUserMessageId(message.id);
            entry.messages.set(message.id, {
                message: {
                    id: message.id,
                    role: "user",
                    createdAt: now(),
                    content: [{ type: "text", text: message.text }],
                    // The pointer to the card rides in the metadata the server's copy carries too.
                    metadata: { genUiAction: message.genUiAction } as MessageMetadata,
                    status: "pending",
                    delivery: "steer",
                    mode: modeOf(
                        config,
                        agentDrafts.get(sessionId),
                        agentModes.get(sessionId),
                        intendedModes.get(sessionId),
                    ),
                    runId: null,
                },
                runId: null,
                pendingSend: true,
            });
            publishSession(entry);
            return true;
        },
        genUiActions: {
            get: () => genUiActionsTold,
            subscribe(listener) {
                genUiActionsListeners.add(listener);
                return () => void genUiActionsListeners.delete(listener);
            },
        },
        messageEchoRemove(sessionId, id) {
            const entry = sessions.get(sessionId);
            if (entry?.messages.get(id)?.pendingSend !== true) return;
            entry.messages.delete(id);
            publishSession(entry);
        },
        sendMessageConfirmed(sessionId, message, prepared) {
            const id = this.sendMessage(sessionId, message, prepared);
            return this.sendAcceptanceWait(id);
        },
        sendAcceptanceWait(mutationId) {
            return (
                sendAcceptance.get(mutationId) ??
                Promise.reject(new Error("Message acceptance is unavailable."))
            );
        },
        sessionCreationWait(sessionId) {
            const outcome = sessionCreationOutcomes.get(sessionId);
            if (outcome === undefined)
                return Promise.reject(new Error("This session creation is no longer tracked."));
            return outcome.then(async () => {
                const catalog = sessionCreationCatalogs.get(sessionId);
                if (catalog !== undefined) return catalog;
                // A task's creation answers with the task rather than its
                // agent, so that agent's catalog is read once it exists.
                const { slashCommands } = await client.getAgent(sessionId, {
                    signal: rootController.signal,
                });
                return slashCommands;
            });
        },
        sessionModeSaveWait: (id) =>
            modeSaveOutcomes.take(id, "This model save is no longer tracked."),
        renameWait: (id) => renameOutcomes.take(id, "This rename is no longer tracked."),
        taskPrivacyWait: (id) => taskPrivacyOutcomes.take(id, "This change is no longer tracked."),
        avatarWait: (id) => avatarOutcomes.take(id, "This picture change is no longer tracked."),
        workspaceCreationWait(workspaceId) {
            return (
                workspaceCreationOutcomes.get(workspaceId) ??
                Promise.reject(new Error("This workspace creation is no longer tracked."))
            );
        },
        invokeSlashCommand(sessionId, name, argumentsValue) {
            const mutationId = nextId();
            const agent = sessions.get(sessionId)?.agent ?? agentOf(sessionId);
            if (agent === undefined || config === undefined) {
                reportMutationFailure(
                    "invoke_slash_command",
                    mutationId,
                    new Error("The agent is not loaded."),
                    sessionId,
                );
                return mutationId;
            }
            const mode = modeOf(
                config,
                agentDrafts.get(sessionId),
                agentModes.get(sessionId),
                intendedModes.get(sessionId),
            );
            return mutation(
                "invoke_slash_command",
                mutationId,
                () =>
                    client.invokeSlashCommand(
                        sessionId,
                        name,
                        {
                            ...(argumentsValue === undefined ? {} : { arguments: argumentsValue }),
                            mode,
                            mutationId,
                        },
                        { signal: deadlineSignal() },
                    ),
                ({ agent: updated }) => adoptAgent(updated),
                undefined,
                sessionId,
                `agent:${sessionId}`,
            );
        },
        stopBackgroundProcess(sessionId, projectedProcessId) {
            const mutationId = nextId();
            const entry = sessions.get(sessionId);
            const matches =
                entry?.activity?.processes.filter(
                    (process) =>
                        process.status === "running" &&
                        projectNumericIdentity(process.id) === projectedProcessId,
                ) ?? [];
            const process = matches.length === 1 ? matches[0] : undefined;
            if (process === undefined) {
                reportMutationFailure(
                    "stop_background_process",
                    mutationId,
                    new Error(
                        matches.length === 0
                            ? "The background process is not loaded or is no longer running."
                            : "The background process identity is ambiguous.",
                    ),
                    sessionId,
                );
                return mutationId;
            }
            return mutation(
                "stop_background_process",
                mutationId,
                () =>
                    client.stopProcess(sessionId, process.id, {
                        signal: deadlineSignal(),
                    }),
                ({ process: stopped }) => {
                    const current = sessions.get(sessionId);
                    if (current !== undefined) updateActivityProcess(current, stopped);
                },
                undefined,
                sessionId,
                `process:${process.id}`,
            );
        },
        stopRun(sessionId) {
            const mutationId = nextId();
            return mutation(
                "stop_run",
                mutationId,
                () => client.abortAgent(sessionId, { mutationId }, { signal: deadlineSignal() }),
                ({ agent }) => adoptAgent(agent),
                undefined,
                sessionId,
                // Stop must not wait behind other work on the agent, which may be hung.
            );
        },
        stopSubagents(sessionId) {
            const mutationId = nextId();
            return mutation(
                "stop_subagents",
                mutationId,
                async () => {
                    // What is working is read again rather than taken from the copy on
                    // screen, so a child that started since is stopped too. Each child is
                    // aborted on its own: the host stops its whole subtree, while the
                    // session's own run and background processes stay as they are.
                    const activity = await client.getAgentActivity(sessionId, {
                        signal: deadlineSignal(),
                    });
                    const entry = sessions.get(sessionId);
                    if (entry !== undefined && !closed) {
                        setActivity(entry, activity);
                        publishSession(entry);
                    }
                    const working = activity.subagents.filter(
                        (child) => !agentArchived(child) && agentWorkRunning(child),
                    );
                    const outcomes = await Promise.allSettled(
                        working.map((child) =>
                            client.abortAgent(
                                child.id,
                                { mutationId: nextId() },
                                { signal: deadlineSignal() },
                            ),
                        ),
                    );
                    for (const outcome of outcomes) {
                        if (outcome.status === "fulfilled" && !closed)
                            adoptAgent(outcome.value.agent);
                    }
                    const refused = outcomes.find((outcome) => outcome.status === "rejected");
                    if (refused !== undefined) throw refused.reason;
                },
                undefined,
                undefined,
                sessionId,
                `agent:${sessionId}`,
            );
        },
        compactSession(sessionId) {
            const mutationId = nextId();
            return mutation(
                "compact_session",
                mutationId,
                async () => {
                    const response = await client.compactAgent(
                        sessionId,
                        { mutationId },
                        { signal: deadlineSignal() },
                    );
                    await ensureMessageUsers([response.message]);
                    return response;
                },
                ({ agent, message: sent, run }) => {
                    adoptAgent(agent);
                    const entry = sessions.get(sessionId);
                    if (entry === undefined) return;
                    if (!entry.runs.has(run.id)) updateRun(sessionId, run);
                    const message = messageAdmit(sessionId, sent, run.id);
                    if (message === undefined) publishSession(entry);
                    else if (!entry.messages.has(message.id))
                        updateMessage(sessionId, message, run.id);
                },
                undefined,
                sessionId,
                `agent:${sessionId}`,
            );
        },
        retryFailedTurn(sessionId, messageId) {
            const mutationId = nextId();
            return mutation(
                "retry_failed_turn",
                mutationId,
                async () => {
                    const response = await client.retryFailedTurn(
                        sessionId,
                        messageId,
                        { mutationId },
                        { signal: deadlineSignal() },
                    );
                    await ensureMessageUsers([response.message]);
                    return response;
                },
                (response) => failureResolutionAdopt(sessionId, response),
                undefined,
                sessionId,
                `agent:${sessionId}`,
            );
        },
        switchAndContinue(sessionId, messageId, target) {
            const mutationId = nextId();
            const switchKey = `${sessionId}:${messageId}`;
            const previousIntended = intendedModes.get(sessionId);
            const previousRevision = modeRevisions.get(sessionId);
            intendedModes.delete(sessionId);
            const switchRevision = (previousRevision ?? 0) + 1;
            modeRevisions.set(sessionId, switchRevision);
            pendingSwitchRevisions.set(switchKey, switchRevision);
            return mutation(
                "switch_and_continue",
                mutationId,
                async () => {
                    const response = await client.switchAndContinue(
                        sessionId,
                        messageId,
                        { providerId: target.providerId, modelId: target.modelId, mutationId },
                        { signal: deadlineSignal() },
                    );
                    await ensureMessageUsers([response.message]);
                    return response;
                },
                (response) => failureResolutionAdopt(sessionId, response),
                () => {
                    pendingSwitchRevisions.delete(switchKey);
                    if (modeRevisions.get(sessionId) === switchRevision) {
                        if (previousRevision === undefined) modeRevisions.delete(sessionId);
                        else modeRevisions.set(sessionId, previousRevision);
                        if (previousIntended !== undefined && !intendedModes.has(sessionId)) {
                            intendedModes.set(sessionId, previousIntended);
                            const entry = sessions.get(sessionId);
                            if (entry !== undefined) {
                                publishSession(entry);
                                settleSessionIfIdle(entry);
                            }
                            publishGroups();
                        }
                    }
                },
                sessionId,
                `agent:${sessionId}`,
            );
        },
        setDraft(sessionId, update) {
            const mutationId = nextId();
            const agent = sessions.get(sessionId)?.agent ?? agentOf(sessionId);
            if (agent === undefined || config === undefined) {
                reportMutationFailure(
                    "set_draft",
                    mutationId,
                    new Error("The agent is not loaded."),
                );
                return mutationId;
            }
            const value: DraftUpdate = typeof update === "string" ? { draft: update } : update;
            const modeKnown =
                unannouncedAgents.has(sessionId) ||
                intendedModes.has(sessionId) ||
                agentModes.has(sessionId) ||
                (agentDrafts.has(sessionId) && !unhydratedDraftModes.has(sessionId));
            if (!modeKnown) unhydratedDraftModes.add(sessionId);
            const mode = modeOf(
                config,
                agentDrafts.get(sessionId),
                agentModes.get(sessionId),
                intendedModes.get(sessionId),
            );
            const previousDraft =
                agentDrafts.get(sessionId) ?? ({ value: null, updatedAt: null } as const);
            const updatedAt = draftStampAfter(previousDraft, value.updatedAt ?? now());
            const draft: AgentDraftSnapshot = {
                value: value.draft === null ? null : { ...mode, text: value.draft },
                updatedAt,
            };
            const revision = (draftRevisions.get(sessionId) ?? 0) + 1;
            draftRevisions.set(sessionId, revision);
            replaceDraft(sessionId, draft);
            const save = { draft, mutationId, previousDraft, revision, updatedAt };
            // Record the edit before debounce. A late acknowledgement may
            // retire this revision, never a newer one.
            if (cloudDrafts)
                background(cloudDrafts.write({ agentId: sessionId, mutationId, draft, updatedAt }));
            if (value.draft !== null && value.draft.length > 0) {
                draftSaveSchedule(sessionId, save);
                return mutationId;
            }
            draftSaveCancel(sessionId);
            const entry = sessions.get(sessionId);
            if (
                unhydratedDraftModes.has(sessionId) &&
                (entry?.loading !== undefined || entry?.loadRetry !== undefined)
            ) {
                unhydratedDraftSaves.set(sessionId, save);
                return mutationId;
            }
            return draftSave(sessionId, save);
        },
        async draftAppendConfirmed(sessionId, text, updatedAt) {
            if (writesHeld()) throw new Error(t().desktop.connection.notConnectedOrUpdating);
            if (draftRevisions.has(sessionId))
                throw new Error(
                    t().desktop.draft.chiefOfStaffSaving({ chief: chiefOfStaffName() }),
                );
            const previous = agentDrafts.get(sessionId);
            const bootstrap = await client.getAgentBootstrap(sessionId, {
                signal: deadlineSignal(),
                ...processView,
            });
            if (closed || writesHeld()) throw new Error(t().desktop.connection.agentUnavailable);
            if (bootstrap.agent.archivedAt !== null)
                throw new Error(
                    t().desktop.connection.chiefOfStaffArchived({ chief: chiefOfStaffName() }),
                );
            // A local edit during the read must never be replaced by its answer.
            if (draftRevisions.has(sessionId) || agentDrafts.get(sessionId) !== previous)
                throw new Error(t().desktop.draft.changed);
            const previousDraft = bootstrap.draft;
            replaceDraft(sessionId, previousDraft);
            const existing = previousDraft.value?.text ?? "";
            // The complete deterministic evidence block is the dedupe value,
            // even when the reader typed directly beside it after a reload.
            if (existing.includes(text)) return;
            const next = happyAgentDraftAppended(existing, text);
            if (next === undefined) return;
            if (config === undefined) throw new Error("The agent is not loaded.");
            const mode = previousDraft.value ?? bootstrap.mode ?? defaultMode(config);
            const timestamp = draftStampAfter(previousDraft, updatedAt);
            const draft: AgentDraftSnapshot = {
                value: {
                    providerId: mode.providerId,
                    modelId: mode.modelId,
                    effort: mode.effort,
                    serviceTier: mode.serviceTier,
                    permissionMode: mode.permissionMode,
                    text: next,
                },
                updatedAt: timestamp,
            };
            // The value, timestamp and mutation ID are captured once. Retries do
            // not re-append, adopt the failed agent's mode, or advance this stamp.
            const mutationId = nextId();
            const revision = (draftRevisions.get(sessionId) ?? 0) + 1;
            draftRevisions.set(sessionId, revision);
            replaceDraft(sessionId, draft);
            await new Promise<void>((resolve, reject) => {
                let settled = false;
                const finish = (error?: Error) => {
                    if (settled) return;
                    settled = true;
                    rootController.signal.removeEventListener("abort", aborted);
                    if (error) reject(error);
                    else resolve();
                };
                const aborted = () => finish(new Error(t().desktop.draft.endedBeforeSave));
                rootController.signal.addEventListener("abort", aborted, { once: true });
                draftSave(sessionId, {
                    draft,
                    previousDraft,
                    updatedAt: timestamp,
                    mutationId,
                    revision,
                    confirmation: { finish },
                });
            });
        },
        switchModel(sessionId, selection) {
            const value = typeof selection === "string" ? { modelId: selection } : selection;
            return saveMode(sessionId, "switch_model", (mode) => ({
                ...mode,
                modelId: value.modelId,
                ...(value.providerId === undefined ? {} : { providerId: value.providerId }),
            }));
        },
        setEffort(sessionId, effort) {
            return saveMode(sessionId, "set_effort", (mode) => ({
                ...mode,
                effort: effort ?? mode.effort,
            }));
        },
        setServiceTier(sessionId, serviceTier) {
            return saveMode(sessionId, "set_service_tier", (mode) => ({
                ...mode,
                serviceTier: happyAgentServiceTierToWire(serviceTier),
            }));
        },
        setPermissionMode(sessionId, permissionMode) {
            return saveMode(sessionId, "set_permission_mode", (mode) => ({
                ...mode,
                permissionMode,
            }));
        },
        answerUserInput(sessionId, requestId, response) {
            const mutationId = nextId();
            return mutation(
                "answer_user_input",
                mutationId,
                () =>
                    client.answerQuestion(
                        sessionId,
                        requestId,
                        {
                            answers: Object.fromEntries(
                                Object.entries(response.answers).map(([key, values]) => [
                                    key,
                                    [...values],
                                ]),
                            ),
                            mutationId,
                        },
                        { signal: deadlineSignal() },
                    ),
                ({ question }) => updateQuestion(sessionId, question),
                undefined,
                sessionId,
                // A human answer must not wait behind unrelated agent work.
            );
        },
        setSessionArchived(sessionId, archived) {
            const mutationId = nextId();
            const request = () =>
                archived
                    ? client.archiveAgent(sessionId, { mutationId }, { signal: deadlineSignal() })
                    : client.unarchiveAgent(
                          sessionId,
                          { mutationId },
                          { signal: deadlineSignal() },
                      );
            return mutation(
                "set_session_archived",
                mutationId,
                request,
                ({ agent }) => {
                    adoptAgent(agent);
                    if (archived) {
                        intendedModes.delete(sessionId);
                        draftRevisions.delete(sessionId);
                    }
                    publishGroups([
                        archived
                            ? { type: "session_removed", sessionId }
                            : { type: "session_added", sessionId },
                    ]);
                },
                undefined,
                sessionId,
                `agent:${sessionId}`,
            );
        },
        renameGroup(target, name) {
            return renameGroup(target, name);
        },
        createBot(name) {
            // All three identities are named here and handed to the daemon,
            // which takes them as the bot's own. The bot id doubles as the
            // mutation key, so a request repeated after a dropped answer
            // settles on the bot that was already made rather than a second.
            const botId = nextId();
            // Happy Cloud has no workspace: its bot is named by its own ID.
            const workspaceId = happyCloud ? botId : nextId();
            const agentId = nextId();
            const bot = (async () => {
                const { bot: created } = await client.createBot(
                    {
                        agentId,
                        id: botId,
                        mutationId: botId,
                        // Left out rather than sent blank: the daemon reads an
                        // absent name as "name it from the first message", and
                        // an empty string as a name it must refuse.
                        ...(name === undefined ? {} : { name }),
                        ...(happyCloud ? {} : { workspaceId }),
                    },
                    { signal: rootController.signal },
                );
                adoptBot(created);
                const bot = botOf(created.id) ?? botOwned(created);
                // The same delta `bot.created` publishes. The event will arrive
                // too and land on the identical record; announcing it here is
                // what puts the bot in the catalog for the caller that is about
                // to open it.
                publishGroups([{ type: "bot_added", botId: bot.id, workspaceId: bot.workspaceId }]);
                return bot;
            })();
            return { agentId, bot, botId, workspaceId };
        },
        setBotAvatar(botId, image) {
            const mutationId = nextId();
            const bot = botOf(botId);
            if (bot === undefined) {
                return mutation(
                    "set_bot_avatar",
                    mutationId,
                    () => Promise.reject(new Error("The bot is not loaded.")),
                    undefined,
                    undefined,
                    undefined,
                    `bot:${botId}`,
                );
            }
            return mutation(
                "set_bot_avatar",
                mutationId,
                () =>
                    client.setBotAvatar(
                        botId,
                        { contentType: image.contentType, data: image.data },
                        {
                            ifMatch: botOf(botId)?.version ?? bot.version,
                            signal: deadlineSignal(),
                        },
                    ),
                ({ bot: updated }) => adoptBot(updated),
                undefined,
                undefined,
                `bot:${botId}`,
            );
        },
        setBotAvatarIcon(botId, icon) {
            return mutation(
                "set_bot_avatar",
                nextId(),
                () => {
                    const bot = botOf(botId);
                    if (bot === undefined) throw new Error("The bot is not loaded.");
                    return client.setBotAvatarIcon(botId, icon, {
                        ifMatch: bot.version,
                        signal: rootController.signal,
                    });
                },
                ({ bot: updated }) => {
                    groupsStore.setState((state) => ({
                        bots: replaceResource(state.bots, botOwned(updated)),
                    }));
                    publishGroups();
                },
                undefined,
                undefined,
                `bot:${botId}`,
            );
        },
        deleteBotAvatar(botId) {
            const mutationId = nextId();
            return mutation(
                "delete_bot_avatar",
                mutationId,
                () => {
                    const bot = botOf(botId);
                    if (bot === undefined) throw new Error("The bot is not loaded.");
                    return client.deleteBotAvatar(botId, {
                        ifMatch: bot.version,
                        signal: deadlineSignal(),
                    });
                },
                ({ bot: updated }) => adoptBot(updated),
                undefined,
                undefined,
                `bot:${botId}`,
            );
        },
        updateBot(botId, update) {
            const mutationId = nextId();
            return mutation(
                "update_bot",
                mutationId,
                async () => {
                    const bot = botOf(botId);
                    if (bot === undefined) throw new Error("The bot is not loaded.");
                    const request = updateBotRequestOf({ ...update, mutationId });
                    try {
                        return await client.renameBot(bot.id, request, {
                            ifMatch: bot.version,
                            signal: deadlineSignal(),
                        });
                    } catch (error) {
                        // The bot changed since it was read, as a rename by
                        // its admin bot does. The reader saved what they
                        // wrote, so it is sent once more against the host's
                        // current version rather than refused.
                        if (!(error instanceof HappyAgentApiError) || error.status !== 409)
                            throw error;
                        const { bot: current } = await client.getBot(bot.id, {
                            signal: deadlineSignal(),
                        });
                        return await client.renameBot(bot.id, request, {
                            ifMatch: current.version,
                            signal: deadlineSignal(),
                        });
                    }
                },
                ({ bot }) => {
                    adoptBot(bot);
                    adoptAgent(bot.agent);
                },
                undefined,
                undefined,
                `bot:${botId}`,
            );
        },
        archiveBot(botId) {
            const mutationId = nextId();
            const bot = botOf(botId);
            if (bot === undefined) {
                return mutation(
                    "archive_bot",
                    mutationId,
                    () => Promise.reject(new Error("The bot is not loaded.")),
                    undefined,
                    undefined,
                    undefined,
                    `bot:${botId}`,
                );
            }
            return mutation(
                "archive_bot",
                mutationId,
                () =>
                    client.archiveBot(botId, {
                        ifMatch: botOf(botId)?.version ?? bot.version,
                        mutationId,
                        signal: deadlineSignal(),
                    }),
                ({ bot: updated }) => adoptBot(updated),
                undefined,
                undefined,
                `bot:${botId}`,
            );
        },
        reorderBot(botId, afterId) {
            const mutationId = nextId();
            const bot = botOf(botId);
            if (bot === undefined) {
                return mutation(
                    "reorder_bot",
                    mutationId,
                    () => Promise.reject(new Error("The bot is not loaded.")),
                    undefined,
                    undefined,
                    undefined,
                    `bot:${botId}`,
                );
            }
            return mutation(
                "reorder_bot",
                mutationId,
                () =>
                    client.reorderBot(
                        botId,
                        { afterId, mutationId },
                        {
                            ifMatch: botOf(botId)?.version ?? bot.version,
                            signal: deadlineSignal(),
                        },
                    ),
                ({ bot: updated }) => adoptBot(updated),
                undefined,
                undefined,
                `bot:${botId}`,
            );
        },
        joinTask: (taskId) =>
            taskMutation(taskId, "join_task", (mutationId, signal) =>
                client.joinTask(taskId, { mutationId, signal }),
            ),
        leaveTask: (taskId) =>
            taskRefusedDiscard(taskId)
                ? nextId()
                : taskMutation(taskId, "leave_task", (mutationId, signal) =>
                      client.leaveTask(taskId, { mutationId, signal }),
                  ),
        reorderTask: (taskId, afterId) =>
            taskMutation(taskId, "reorder_task", (mutationId, signal) =>
                client.reorderTask(taskId, { afterId, mutationId }, { signal }),
            ),
        archiveTask: (taskId) =>
            taskRefusedDiscard(taskId)
                ? nextId()
                : taskEdit(taskId, "archive_task", (options) =>
                      client.archiveTask(taskId, options),
                  ),
        unarchiveTask: (taskId) =>
            taskEdit(taskId, "unarchive_task", (options) => client.unarchiveTask(taskId, options)),
        createTask,
        startHomeCard: (cardId, title, mode) =>
            createTask(title, mode, false, undefined, undefined, undefined, cardId),
        renameTask: (taskId, name) =>
            taskEdit(taskId, "rename_task", ({ mutationId, ...options }) =>
                client.renameTask(taskId, { mutationId, name }, options),
            ),
        setTaskAvatar: (taskId, { contentType, data }) =>
            taskEdit(taskId, "set_task_avatar", ({ ifMatch, signal }) =>
                client.setTaskAvatar(taskId, { contentType, data }, { ifMatch, signal }),
            ),
        setTaskAvatarIcon: (taskId, icon) =>
            taskEdit(taskId, "set_task_avatar", ({ ifMatch, signal }) =>
                client.setTaskAvatarIcon(taskId, icon, { ifMatch, signal }),
            ),
        deleteTaskAvatar: (taskId) =>
            taskEdit(taskId, "delete_task_avatar", ({ ifMatch, signal }) =>
                client.deleteTaskAvatar(taskId, { ifMatch, signal }),
            ),
        setTaskPrivate(taskId, isPrivate) {
            return taskPrivacyUpdate(taskId, { private: isPrivate });
        },
        setTaskSelfDestruct(taskId, afterMs) {
            return taskPrivacyUpdate(taskId, { selfDestructAfterMs: afterMs });
        },
        deleteTask(taskId) {
            const mutationId = nextId();
            return mutation(
                "delete_task",
                mutationId,
                async () => {
                    const name = taskOf(taskId)?.name;

                    try {
                        await client.deleteTask(taskId, { signal: deadlineSignal() });
                    } catch (error) {
                        if (error instanceof HappyAgentApiError && error.code === "not_private")
                            throw new Error(
                                name === undefined
                                    ? t().desktop.task.deleteNotPrivate
                                    : t().desktop.task.deleteNotPrivateNamed({ name }),
                            );
                        if (error instanceof HappyAgentApiError && error.status === 403)
                            throw new Error(
                                name === undefined
                                    ? t().desktop.task.deleteOwnerOnly
                                    : t().desktop.task.deleteOwnerOnlyNamed({ name }),
                            );
                        throw error;
                    }
                },
                () => taskDrop(taskId),
                undefined,
                undefined,
                `task:${taskId}`,
            );
        },
        reorderProject(projectId, afterId) {
            const mutationId = nextId();
            const project = groupsStore
                .getState()
                .projects.find((candidate) => candidate.id === projectId);
            if (project === undefined) {
                return mutation(
                    "reorder_group",
                    mutationId,
                    () => Promise.reject(new Error("The project is not loaded.")),
                    undefined,
                    undefined,
                    undefined,
                    `project:${projectId}`,
                );
            }
            return mutation(
                "reorder_group",
                mutationId,
                () =>
                    client.reorderProject(
                        projectId,
                        { afterId, mutationId },
                        {
                            ifMatch:
                                groupsStore
                                    .getState()
                                    .projects.find((candidate) => candidate.id === projectId)
                                    ?.version ?? project.version,
                            signal: deadlineSignal(),
                        },
                    ),
                ({ project: updated }) => adoptProject(updated),
                undefined,
                undefined,
                `project:${projectId}`,
            );
        },
        reorderWorkspace(workspaceId, afterId) {
            const mutationId = nextId();
            const workspace = workspaceOf(workspaceId);
            if (workspace === undefined) {
                return mutation(
                    "reorder_group",
                    mutationId,
                    () => Promise.reject(new Error("The workspace is not loaded.")),
                    undefined,
                    undefined,
                    undefined,
                    `workspace:${workspaceId}`,
                );
            }
            return mutation(
                "reorder_group",
                mutationId,
                () =>
                    client.reorderWorkspace(
                        workspaceId,
                        { afterId, mutationId },
                        {
                            ifMatch: workspaceOf(workspaceId)?.version ?? workspace.version,
                            signal: deadlineSignal(),
                        },
                    ),
                ({ workspace: updated }) => adoptWorkspace(updated),
                undefined,
                undefined,
                `workspace:${workspaceId}`,
            );
        },
        reorderSession(sessionId, afterId) {
            const mutationId = nextId();
            return mutation(
                "reorder_session",
                mutationId,
                () =>
                    client.reorderAgent(
                        sessionId,
                        { afterId, mutationId },
                        { signal: deadlineSignal() },
                    ),
                ({ agent }) => adoptAgent(agent),
                undefined,
                sessionId,
                `agent:${sessionId}`,
            );
        },
        reorderSubtask(sessionId, afterId) {
            const mutationId = nextId();
            return mutation(
                "reorder_subtask",
                mutationId,
                () =>
                    client.reorderSubtask(
                        sessionId,
                        { afterId, mutationId },
                        { signal: deadlineSignal() },
                    ),
                ({ agent }) => adoptAgent(agent),
                undefined,
                sessionId,
                `agent:${sessionId}`,
            );
        },
        close() {
            if (closed) return;
            closed = true;
            clearTimeout(taskAccessDoubted);
            taskAccessListeners.clear();
            reportDebug({
                level: "info",
                message: "Happy Agent connection closed",
                source: "connection",
            });
            rootController.abort();
            warmingCancel();
            configListeners.clear();
            clearTimeout(cloudHelloTimer);
            cloudOutboxStop();
            sync.writer.close();
            updatesAttemptController?.abort();
            retryWake?.();
            retryWake = undefined;
            for (const pending of pendingDraftSaves.values()) clearTimeout(pending.timer);
            pendingDraftSaves.clear();
            for (const id of draftRetryTimers.keys()) draftRetryCancel(id);
            heldDraftSaves.clear();
            unhydratedDraftSaves.clear();
            unhydratedDraftModes.clear();
            if (quietPublishTimer !== undefined) clearTimeout(quietPublishTimer);
            publishConnection("closed");
            sessionsUnpublished.clear();
            groupsUnpublished = false;
            groupDeltasUnpublished.length = 0;
            taskQueue.close();
            groupSubscribers.clear();
            for (const entry of sessions.values()) entry.subscribers.clear();
            sessions.clear();
            reactionsKeeper?.dispose();
            userSessions.clear();
            intendedModes.clear();
            modeSaves.clear();
            agentModes.clear();
            modeRevisions.clear();
            pendingSwitchRevisions.clear();
            adoptedSwitchMessages.clear();
            modeRefetches.clear();
            knownUserMessageIds.clear();
            agentDrafts.clear();
            sendConfirmations.clear();
            draftRevisions.clear();
            mutationQueues.clear();
            modeSaveOutcomes.clear();
            renameOutcomes.clear();
            avatarOutcomes.clear();
            taskPrivacyOutcomes.clear();
            sessionCreations.clear();
            sessionMutationCounts.clear();
            processOwners.clear();
            hydrationBroadcastEvents.length = 0;
            recentEvents.length = 0;
            recentEventsStart = 0;
            currentRuns.clear();
            skippedAgents.clear();
            resyncBufferedEvents.length = 0;
        },
    };

    async function loadEarlier(entry: SessionEntry, token: string): Promise<void> {
        if (entry.loadingMore || !entry.hasMore) return;
        const oldest = runsOrderedOf(entry)[0];
        if (oldest === undefined || oldest.id !== token) return;
        entry.loadingMore = true;
        entry.loadMoreError = undefined;
        publishSession(entry);
        try {
            const page = await client.getMessages(
                entry.id,
                { before: token, limit: DEFAULT_HISTORY_LIMIT, ...historyOptions() },
                { signal: deadlineSignal(SNAPSHOT_RESPONSE_TIMEOUT_MS) },
            );
            await ensureMessageUsers(page.runs.flatMap((run) => run.messages));
            if (closed) return;
            // A read of the session that landed meanwhile may have let go of the run this page
            // continues from; laid down then, it would sit behind a hole in the transcript.
            if (runsOrderedOf(entry)[0]?.id !== token) return;
            historyCarried(page);
            ingestSessionHistory(entry, page.runs, []);
            entry.hasMore = page.hasMore;
        } catch (error) {
            entry.loadMoreError = error instanceof Error ? error.message : String(error);
        } finally {
            entry.loadingMore = false;
            publishSession(entry);
            // A page that lands after its reader left is let go again with the rest.
            if (entry.subscribers.size === 0) trimHistory(entry.id);
        }
    }

    /**
     * Makes sure one message of a session is held, reading the window around it when it is not
     * (docs/sidebar-folders-mentions-presence.md, 3.5): `missing` when the conversation does not
     * hold it, or the reader may not see it. A window that does not reach the history already
     * held leaves a hole after it, which `gapFill` closes a page at a time.
     */
    async function messageWindowRead(
        entry: SessionEntry,
        messageId: string,
        reread = false,
    ): Promise<"held" | "missing"> {
        await ensureSessionLoaded(entry).catch(() => undefined);
        if (entry.messages.has(messageId)) return "held";
        const read = ++entry.windowReads;
        const reloads = entry.historyReloads;
        let page: Awaited<ReturnType<typeof client.getMessages>>;
        try {
            page = await client.getMessages(
                entry.id,
                { around: messageId, limit: DEFAULT_HISTORY_LIMIT / 2, ...historyOptions() },
                { signal: deadlineSignal(SNAPSHOT_RESPONSE_TIMEOUT_MS) },
            );
        } catch (error) {
            if (
                (error instanceof HappyAgentApiError ||
                    error instanceof HappyCloudRequestRefusal) &&
                (error.status === 404 || error.status === 403)
            )
                return "missing";
            throw error;
        }
        await ensureMessageUsers(page.runs.flatMap((run) => run.messages));
        // A newer window read wins; its reveal supersedes this one.
        if (closed || entry.windowReads !== read) return "missing";
        // The history this window was to join was read again meanwhile: read it once more.
        if (entry.historyReloads !== reloads)
            return reread ? "missing" : messageWindowRead(entry, messageId, true);
        // Still pending, the message is the agent's newest, held with the session.
        if (page.anchorPending === true || entry.messages.has(messageId))
            return entry.messages.has(messageId) ? "held" : "missing";
        const held = runsOrderedOf(entry);
        const window = [...page.runs].sort(runCompare);
        // The history held is the newest history, and before it any earlier window with its hole.
        const tailStart =
            entry.gap === undefined
                ? held[0]?.startedAt
                : entry.runs.get(entry.gap.tailRunId)?.startedAt;
        const tailIds = new Set(
            held
                .filter((run) => tailStart !== undefined && run.startedAt >= tailStart)
                .map((run) => run.id),
        );
        const tailJoined =
            page.hasMoreAfter === false ||
            tailStart === undefined ||
            window.some((run) => tailIds.has(run.id));
        const headJoined = window.some((run) => entry.runs.has(run.id) && !tailIds.has(run.id));
        if (!headJoined && tailIds.size < held.length) {
            // An earlier window this one does not touch goes with its hole.
            for (const run of held) if (!tailIds.has(run.id)) entry.runs.delete(run.id);
            for (const [id, message] of entry.messages)
                if (message.runId !== null && !tailIds.has(message.runId))
                    entry.messages.delete(id);
            entry.runsOrdered = undefined;
            reactionsSweep();
        }
        const oldestHeld = runsOrderedOf(entry)[0];
        historyCarried(page);
        ingestSessionHistory(entry, pageUnderHeld(entry, window), []);
        entry.runsOrdered = undefined;
        // What lies before the window is known only where it reaches past what was held.
        if (
            oldestHeld === undefined ||
            (window[0] !== undefined && window[0].startedAt <= oldestHeld.startedAt)
        )
            entry.hasMore = page.hasMoreBefore ?? page.hasMore;
        // The hole left is the one between the newest run before the newest history and it.
        const ordered = runsOrderedOf(entry);
        const tailRun =
            tailJoined || tailStart === undefined
                ? undefined
                : ordered.find((run) => run.startedAt >= tailStart);
        const head =
            tailRun === undefined
                ? undefined
                : ordered.filter((run) => run.startedAt < tailRun.startedAt).at(-1);
        const headMessage = head === undefined ? undefined : heldMessagesByRun(entry).get(head.id);
        const lastMessage = headMessage
            ?.slice()
            .sort((left, right) => left.createdAt - right.createdAt)
            .at(-1);
        entry.gap =
            tailRun === undefined || head === undefined || lastMessage === undefined
                ? undefined
                : { runId: head.id, messageId: lastMessage.id, tailRunId: tailRun.id };
        publishSession(entry, true);
        return entry.messages.has(messageId) ? "held" : "missing";
    }

    /** Reads the page after a window read around a message, closing its hole when it reaches. */
    async function gapFill(entry: SessionEntry): Promise<void> {
        const gap = entry.gap;
        if (gap === undefined || entry.gapFilling) return;
        entry.gapFilling = true;
        try {
            const page = await client.getMessages(
                entry.id,
                { after: gap.messageId, limit: DEFAULT_HISTORY_LIMIT, ...historyOptions() },
                { signal: deadlineSignal(SNAPSHOT_RESPONSE_TIMEOUT_MS) },
            );
            await ensureMessageUsers(page.runs.flatMap((run) => run.messages));
            if (closed || entry.gap !== gap) return;
            const tailStart = entry.runs.get(gap.tailRunId)?.startedAt;
            const runs = [...page.runs].sort(runCompare);
            historyCarried(page);
            ingestSessionHistory(entry, pageUnderHeld(entry, runs), []);
            entry.runsOrdered = undefined;
            const newest = runs.at(-1);
            const lastMessage = newest?.messages.at(-1);
            const reached =
                !page.hasMore ||
                tailStart === undefined ||
                newest === undefined ||
                lastMessage === undefined ||
                newest.startedAt >= tailStart;
            entry.gap = reached
                ? undefined
                : { runId: newest.id, messageId: lastMessage.id, tailRunId: gap.tailRunId };
        } catch {
            // The hole stays; the reader reaching it again asks again.
        } finally {
            entry.gapFilling = false;
            publishSession(entry, true);
        }
    }

    function renameGroup(target: GroupTarget, name: string): string {
        const mutationId = nextId();
        if (target.kind === "bot") {
            return mutation(
                "rename_group",
                mutationId,
                () => {
                    const bot = botOf(target.botId);
                    if (bot === undefined) throw new Error("The bot is not loaded.");
                    return client.renameBot(
                        bot.id,
                        { name, mutationId },
                        { ifMatch: bot.version, signal: deadlineSignal() },
                    );
                },
                ({ bot }) => {
                    adoptBot(bot);
                    adoptAgent(bot.agent);
                },
                undefined,
                undefined,
                `bot:${target.botId}`,
            );
        }
        if (target.kind === "project") {
            const project = groupsStore
                .getState()
                .projects.find((candidate) => candidate.id === target.projectId);
            if (project === undefined) {
                return mutation(
                    "rename_group",
                    mutationId,
                    () => Promise.reject(new Error("The project is not loaded.")),
                    undefined,
                    undefined,
                    undefined,
                    `project:${target.projectId}`,
                );
            }
            return mutation(
                "rename_group",
                mutationId,
                () =>
                    client.renameProject(
                        project.id,
                        { name, mutationId },
                        {
                            ifMatch:
                                groupsStore
                                    .getState()
                                    .projects.find((candidate) => candidate.id === project.id)
                                    ?.version ?? project.version,
                            signal: deadlineSignal(),
                        },
                    ),
                ({ project: updated }) => adoptProject(updated),
                undefined,
                undefined,
                `project:${project.id}`,
            );
        }
        const workspace = workspaceOf(target.workspaceId);
        if (workspace === undefined) {
            return mutation(
                "rename_group",
                mutationId,
                () => Promise.reject(new Error("The workspace is not loaded.")),
                undefined,
                undefined,
                undefined,
                `workspace:${target.workspaceId}`,
            );
        }
        return mutation(
            "rename_group",
            mutationId,
            () =>
                client.renameWorkspace(
                    workspace.id,
                    { name, mutationId },
                    {
                        ifMatch: workspaceOf(workspace.id)?.version ?? workspace.version,
                        signal: deadlineSignal(),
                    },
                ),
            ({ workspace: updated }) => adoptWorkspace(updated),
            undefined,
            undefined,
            `workspace:${workspace.id}`,
        );
    }
}

/** Whether a delta skipped text in a message's stream and no whole copy has mended it since. */
function messageStreamDirty(stream: MessageStream | undefined): boolean {
    if (stream?.status === "settled") return stream.dirty;
    return stream?.status === "live" && stream.dirtySince !== null;
}

/** Mechanical migration name for the former package entry point. */

function ingestHistory(
    entry: SessionEntry,
    runs: readonly (Run & { messages: Message[] })[],
    pending: readonly Message[],
    admit: (message: Message, runId: string | null) => Message | undefined,
): void {
    for (const run of runs) {
        const messages = run.messages.flatMap((message) => admit(message, run.id) ?? []);
        // A run keeps only what was admitted, so no unreadable payload is held.
        const admitted: Run & { messages: Message[] } = { ...run, messages };
        entry.runs.set(
            run.id,
            messages.every((message, index) => message === run.messages[index]) &&
                messages.length === run.messages.length
                ? run
                : admitted,
        );
        for (const message of messages) {
            entry.invalidMessages.delete(message.id);
            entry.messages.set(message.id, { message, runId: run.id });
        }
    }
    entry.runsOrdered = undefined;
    // History and pending bootstrap are independent snapshots. A message
    // already present in accepted history cannot become pending again.
    for (const message of pending) {
        const problem = messageProblem(message);
        const id = problem === undefined ? message.id : problem.messageId;
        if (id !== undefined && (entry.messages.has(id) || entry.invalidMessages.has(id))) continue;
        const admitted = admit(message, null);
        if (admitted !== undefined)
            entry.messages.set(admitted.id, { message: admitted, runId: null });
    }
}

function resolveWorkspaceId(
    input: CreateSessionInput,
    workspaces: readonly Workspace[],
): string | undefined {
    if (input.workspaceId !== undefined) return input.workspaceId;
    if (input.projectId !== undefined) return input.projectId;
    return workspaces.find(
        (workspace) => workspace.compute.type === "host" && workspace.compute.path === input.cwd,
    )?.id;
}

function modeFromInput(input: CreateTaskMode, config: DaemonConfig): MessageMode {
    const defaults = defaultMode(config);
    return {
        effort: input.effort ?? defaults.effort,
        modelId: input.modelId ?? defaults.modelId,
        permissionMode: input.permissionMode ?? defaults.permissionMode,
        providerId: input.providerId ?? defaults.providerId,
        serviceTier:
            input.serviceTier === undefined
                ? defaults.serviceTier
                : happyAgentServiceTierToWire(input.serviceTier),
    };
}

function modesEqual(left: MessageMode, right: MessageMode): boolean {
    return (
        left.effort === right.effort &&
        left.modelId === right.modelId &&
        left.permissionMode === right.permissionMode &&
        left.providerId === right.providerId &&
        left.serviceTier === right.serviceTier
    );
}

function runCompare(left: Run, right: Run): number {
    // Stable sort preserves history/event insertion order when timestamps tie;
    // opaque CUID2 identities carry no chronological information.
    return left.startedAt - right.startedAt;
}

async function optional<T>(read: () => Promise<T>): Promise<T | undefined> {
    try {
        return await read();
    } catch {
        return undefined;
    }
}

/**
 * Every project and workspace that may be watched for git changes. The daemon refuses the whole
 * watch when any one of them has no checkout yet or failed to make one, which would leave every
 * row without its changes, so only finished checkouts are named; one that finishes later is added
 * when it does.
 */
function activeGitWorkspaceIds(
    projects: readonly Project[],
    workspaces: readonly Workspace[],
): string[] {
    return [
        ...new Set([
            ...projects.filter(gitWatchableProject).map((project) => project.id),
            ...workspaces.filter(gitWatchable).map((workspace) => workspace.id),
        ]),
    ];
}

function gitWatchableProject(project: Project): boolean {
    return project.archivedAt === null && project.status === "active";
}

function gitWatchable(workspace: Workspace): boolean {
    return (
        workspace.archivedAt === null &&
        workspace.status === "active" &&
        workspace.initialization.status === "ready"
    );
}

interface GitWatchSelection {
    /** What the watch sends: the projects, then the workspaces, most recently active first. */
    readonly ids: readonly string[];
    readonly named: ReadonlySet<string>;
    /**
     * The activity of the least recent workspace named while others were left out, so a
     * workspace active after it belongs in the watch; `-Infinity` while every one fits.
     */
    readonly floor: number;
}

const GIT_WATCH_NOTHING: GitWatchSelection = {
    ids: [],
    named: new Set(),
    floor: Number.NEGATIVE_INFINITY,
};

/**
 * Every watchable project, and the watchable workspaces most recently active, as many as one
 * watch may hold. A workspace is as recent as the newest of its own record and its sessions,
 * which is what its sidebar row reports as when it was last worked in.
 */
function gitWatchSelect(
    projects: readonly Project[],
    workspaces: readonly Workspace[],
): GitWatchSelection {
    const projectIds = [
        ...new Set(projects.filter(gitWatchableProject).map((project) => project.id)),
    ].slice(0, GIT_WATCH_ID_LIMIT);
    const named = new Set(projectIds);
    // A project's root checkout shares its id and is already named as the project.
    const ranked = workspaces
        .filter((workspace) => !named.has(workspace.id) && gitWatchable(workspace))
        .map((workspace) => ({ id: workspace.id, activity: workspaceActivity(workspace) }))
        .sort((left, right) => right.activity - left.activity);
    const limit = Math.min(GIT_WATCH_WORKSPACE_LIMIT, GIT_WATCH_ID_LIMIT - projectIds.length);
    const chosen = ranked.slice(0, limit);
    for (const { id } of chosen) named.add(id);
    return {
        ids: [...projectIds, ...chosen.map(({ id }) => id)],
        named,
        floor:
            ranked.length <= limit
                ? Number.NEGATIVE_INFINITY
                : (chosen.at(-1)?.activity ?? Number.POSITIVE_INFINITY),
    };
}

function workspaceActivity(workspace: Workspace): number {
    let newest = workspace.updatedAt;
    for (const agent of workspace.agents)
        if (!agentArchived(agent) && agent.updatedAt > newest) newest = agent.updatedAt;
    return newest;
}

/** A task listed ahead of the host's answer, with the caller's place in it. */
interface TaskCreation {
    readonly task: Task;
    readonly membership: TaskMembership;
    membershipObserved: boolean;
}

/** The key at the top of the caller's own list, or null when it is empty. */
function taskMembershipFirstKey(memberships: readonly TaskMembership[]): string | null {
    let first: string | null = null;
    for (const membership of memberships)
        if (first === null || membership.orderKey < first) first = membership.orderKey;
    return first;
}

/**
 * The caller's memberships with one replaced or added. Order is carried by the
 * membership's own `orderKey`, so the array position means nothing.
 */
function taskMembershipsReplace(
    memberships: readonly TaskMembership[],
    membership: TaskMembership,
): readonly TaskMembership[] {
    const index = memberships.findIndex((entry) => entry.taskId === membership.taskId);
    if (index < 0) return [...memberships, membership];
    const current = memberships[index]!;
    if (deepEqual(current, membership)) return memberships;
    const next = [...memberships];
    next[index] = membership;
    return next;
}

/** Whether an agent update moves nothing but its `updatedAt`. */
function agentChangesOnlyTimestamp(agent: Agent, changes: Partial<Agent>): boolean {
    return Object.entries(changes).every(
        ([key, value]) => key === "updatedAt" || Object.is(agent[key as keyof Agent], value),
    );
}

function agentIdOfEvent(event: HappyAgentEvent): string | undefined {
    switch (event.type) {
        case "agent.created":
            return event.payload.agent.id;
        case "agent.updated":
        case "agent.context.updated":
        case "agent.draft.updated":
        case "agent.slash_commands.updated":
        case "run.started":
        case "run.boundary":
        case "run.finished":
        case "message.created":
        case "message.updated":
        case "message.delta":
        case "message.partial":
        case "message.deleted":
            return event.payload.agentId;
        case "question.created":
            return event.payload.question.agentId;
        case "process.started":
            return event.payload.process.agentId;
        default:
            return undefined;
    }
}

function abortableWait(milliseconds: number, signal: AbortSignal): Promise<void> {
    if (signal.aborted) return Promise.reject(signal.reason);
    return new Promise((resolve, reject) => {
        const timer = setTimeout(done, milliseconds);
        signal.addEventListener("abort", aborted, { once: true });
        function done(): void {
            signal.removeEventListener("abort", aborted);
            resolve();
        }
        function aborted(): void {
            clearTimeout(timer);
            reject(signal.reason);
        }
    });
}

/**
 * Runs callbacks in tasks of their own, in order, after whatever is already queued: the
 * renderer may paint between them. A message channel is used rather than a timer because a
 * timer is clamped once nested and throttled in a window that is out of sight.
 */
/** A publish that projected nothing replaced no group. */
const GROUPS_UNCHANGED: GroupsChanges = { projects: new Set() };

/**
 * A feed that is read on while applying one of its updates waits for the
 * server. What comes meanwhile is held and applied in order, all but client
 * tool calls and cancels, which go to `clientTool` at once: an agent's call
 * acts on the window now, whatever the journal is waiting for.
 */
function updatesAhead(
    open: (signal: AbortSignal) => AsyncIterable<HappyAgentUpdate>,
    clientTool: (update: HappyAgentUpdate) => void,
) {
    const controller = new AbortController();
    const iterator = open(controller.signal)[Symbol.asyncIterator]();
    const held: IteratorResult<HappyAgentUpdate>[] = [];
    let pending: Promise<IteratorResult<HappyAgentUpdate>> | undefined;
    return {
        async during(wait: Promise<void>): Promise<void> {
            const waited = wait.then(
                () => undefined,
                () => undefined,
            );
            while (held.length < FEED_READ_AHEAD_LIMIT) {
                pending ??= iterator.next();
                const step = await Promise.race([waited, pending]);
                if (step === undefined) break;
                pending = undefined;
                if (step.done !== true && step.value.kind === "client_tool") clientTool(step.value);
                else held.push(step);
                if (step.done === true) break;
            }
            await wait;
        },
        [Symbol.asyncIterator]: () => ({
            next: (): Promise<IteratorResult<HappyAgentUpdate>> => {
                const step = held.shift();
                if (step !== undefined) return Promise.resolve(step);
                const taken = pending;
                pending = undefined;
                return taken ?? iterator.next();
            },
            async return(): Promise<IteratorResult<HappyAgentUpdate>> {
                held.length = 0;
                const ended = iterator.return?.(undefined);
                if (pending === undefined) await ended;
                else {
                    // Ends the read nobody will take, which its end would wait for.
                    controller.abort();
                    void pending.catch(() => undefined);
                    void ended?.catch(() => undefined);
                }
                return { done: true, value: undefined };
            },
        }),
    };
}

function taskQueueCreate(): { post(run: () => void): void; close(): void } {
    const queued: (() => void)[] = [];
    let channel: MessageChannel | undefined;
    let closed = false;
    return {
        post(run) {
            if (closed) return;
            if (typeof MessageChannel === "undefined") {
                setTimeout(run, 0);
                return;
            }
            if (channel === undefined) {
                channel = new MessageChannel();
                channel.port1.onmessage = () => queued.shift()?.();
                // Node's ports would otherwise keep a finished process alive.
                (channel.port1 as { unref?: () => void }).unref?.();
            }
            queued.push(run);
            channel.port2.postMessage(undefined);
        },
        close() {
            closed = true;
            queued.length = 0;
            channel?.port1.close();
            channel = undefined;
        },
    };
}

/** A monotonic clock for measuring work, independent of the injected wall clock. */
function workClock(): number {
    return globalThis.performance?.now() ?? Date.now();
}

/**
 * A teammate as the bootstrap listed them, with the name and photo their
 * profile has carried since, once something has read it. The bootstrap lists
 * only people who are here, so a profile that says otherwise never renames them.
 */
function teammateCurrent(
    teammate: HappyAgentTeammate,
    profile: UserProfile | undefined,
): HappyAgentTeammate {
    if (profile === undefined || profile.deleted) return teammate;
    const { imageUrl: _listed, ...rest } = teammate;
    return {
        ...rest,
        name: profile.name,
        ...(profile.avatar === null ? {} : { imageUrl: profile.avatar.url }),
    };
}

/**
 * The Chief of Staff among `bots`, for a daemon whose bootstrap does not state
 * one yet and for the bot made after a bootstrap that stated none.
 */
function chiefOfStaffListed(bots: readonly Bot[]): HappyAgentChiefOfStaff | null {
    const chief = bots.find(
        (bot) => bot.systemKey === CHIEF_OF_STAFF_SYSTEM_KEY && bot.status === "active",
    );
    return chief === undefined ? null : { botId: chief.id as HappyAgentBotId, name: chief.name };
}
