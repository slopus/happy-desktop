import { happyAgentConversationReactionsApply } from "./happyAgentConversationReactions.js";
import type { HappyCloudAttachmentFile } from "./happyAgentAttachmentPlacement.js";
import { createStore } from "zustand/vanilla";
import { cuid2Create } from "../utils/cuid2Create.js";
import {
    conversationArrivalsCreate,
    type ConversationArrival,
} from "../conversation/conversationArrivals.js";
import { entriesMerge } from "../conversation/conversationEntries.js";
import type { ConversationFileEdit } from "../conversation/conversationFileChanges.js";
import type { Loadable } from "../conversation/loadable.js";
import {
    conversationMediaOrder,
    type ConversationAttachment,
    type ConversationEntry,
    type ConversationRequestSubmission,
} from "../conversation/conversationEntry.js";
import {
    chatElementRunOutput,
    MessageCarriedGoneError,
    MessageRefusedError,
    type ChatElement,
    type MutationRejectedDelta,
    type HappyAgentConnection,
    type SessionState,
    type SessionUsage,
} from "../happyAgentConnection/index.js";
import type {
    HappyMessagingForwarding,
    HappyMessagingReplying,
} from "../messaging/messagingTypes.js";
import type { ComposerCarriedMessage } from "../modules/composer/composerState.js";
import {
    happyAgentMessageForwarding,
    happyAgentMessageReplying,
    type HappyAgentForwardWho,
} from "./happyAgentMessageForwarding.js";
import { UserError } from "../types.js";
import {
    happyAgentConversationCacheCreate,
    happyAgentConversationProject,
    happyAgentTurnStartedAt,
    happyAgentConversationAgentAuthor,
    happyAgentAutomatonLog,
    type HappyAgentAutomatonLogLine,
    messageImageNameOf,
    type HappyAgentTranscriptDisplay,
} from "./happyAgentConversationProject.js";
import type { ConversationAuthor } from "../conversation/conversationAuthor.js";
import { happyAgentMenusDerive } from "./happyAgentMenusStore.js";
import {
    happyAgentSelectionEffortUpdate,
    happyAgentSelectionModelUpdate,
    happyAgentSelectionServiceTierUpdate,
} from "./happyAgentSessionDraftStore.js";
import {
    deepEqual,
    happyAgentPermissionModeRead,
    happyAgentUserError,
} from "./happyAgentSupport.js";
import {
    happyAgentTranscriptSenderIds,
    type HappyAgentAgentIdentitySource,
} from "./happyAgentAgentIdentities.js";
import type { HappyAgentLinksStore } from "../links/linksStore.js";
import { stickerRefusalMessage } from "../stickers/stickerRead.js";
import type { HappyAgentSticker } from "../stickers/stickerTypes.js";
import type {
    ConversationAgentIdentity,
    ConversationRetrying,
} from "../conversation/conversationEntry.js";
import { happyAgentRetryingProject } from "./happyAgentFailureProject.js";
import type {
    HappyAgentAnsweredUserInput,
    HappyAgentBackgroundProcess,
    HappyAgentGoal,
    HappyAgentImageInput,
    HappyCloudFileBlock,
    HappyAgentMenusSnapshot,
    HappyAgentCompute,
    HappyAgentRepositoryBinding,
    HappyAgentContextGauge,
    HappyAgentModel,
    HappyAgentModelCatalog,
    HappyAgentModelEffortRemembered,
    HappyAgentFailureSwitchTarget,
    HappyAgentModelSelection,
    HappyAgentPermissionMode,
    HappyAgentQueuedMessage,
    HappyAgentSelection,
    HappyAgentServiceTier,
    HappyAgentSession,
    HappyAgentSessionId,
    HappyAgentSessionStatus,
    HappyAgentSessionUsage,
    HappyAgentSlashCommand,
    SubagentSummary,
    HappyAgentTodo,
    HappyAgentThinkingLevel,
    HappyAgentUserInputAnswers,
    HappyAgentUserInputRequest,
    HappyAgentWorkingPhase,
    HappyAgentProjectId,
    HappyAgentWorktreeId,
} from "./happyAgentTypes.js";
import { t } from "happy-desktop-i18n";

const WORKING_LABEL_MAX = 64;
const SENT_IMAGE_BUDGET_BYTES = 32 * 1024 * 1024;
const PENDING_MUTATION_LIMIT = 2_048;
/** Keep a released store alive long enough to surface a slow mutation refusal. */
const PENDING_MUTATION_RETENTION_MS = 2 * 60_000;

function transcriptSessionBusy(session: SessionState): boolean {
    return session.activeTurn !== undefined;
}

function waitingForModelProject(
    session: SessionState | undefined,
    elements: readonly ChatElement[] | undefined,
    runStatus: HappyAgentChatSnapshot["runStatus"],
): boolean {
    if (runStatus !== "running" || session === undefined || elements === undefined) return false;
    const activeGroup = session.activeGroup;
    if (activeGroup !== undefined) {
        const activeElement = elements.find(
            (element) => element.groupId === activeGroup.groupId && chatElementRunOutput(element),
        );
        return activeElement?.kind === "inference";
    }
    const activeTurn = session.activeTurn;
    if (activeTurn === undefined) return false;
    const produced = elements.some(
        (element) =>
            element.runId === activeTurn.runId &&
            chatElementRunOutput(element) &&
            element.kind !== "inference" &&
            element.kind !== "group_end",
    );
    if (produced) return false;
    return (
        session.activity.kind === "idle" ||
        session.activity.kind === "queued" ||
        session.activity.kind === "thinking"
    );
}

function workingPhaseProject(
    session: SessionState | undefined,
    waitingForModel: boolean,
): HappyAgentWorkingPhase {
    if (waitingForModel) return "waiting";
    switch (session?.activity.kind) {
        case "thinking":
            return "thinking";
        case "generating_message":
            return "texting";
        case "generating_tool_call":
            return "generatingTools";
        case "executing_tool_call":
            return "callingTools";
        default:
            return "working";
    }
}

function workingLabelProject(
    session: SessionState | undefined,
    waitingForModel: boolean,
): string | undefined {
    if (waitingForModel) return undefined;
    const activity = session?.activity;
    if (activity === undefined || activity.kind === "idle") return undefined;
    const label = activity.label.split("\n")[0]?.trim() ?? "";
    if (label.length === 0) return undefined;
    return label.length > WORKING_LABEL_MAX
        ? `${label.slice(0, WORKING_LABEL_MAX - 1).trimEnd()}…`
        : label;
}

export interface HappyAgentWorkingWait {
    readonly startedAt: number;
    readonly dueAt: number;
}

function workingWaitProject(session: SessionState | undefined): HappyAgentWorkingWait | undefined {
    const wait = session?.activity.wait;
    if (wait === undefined || !Number.isFinite(wait.startedAt) || !Number.isFinite(wait.dueAt))
        return undefined;
    return { startedAt: wait.startedAt, dueAt: wait.dueAt };
}

function transcriptUsageProject(
    usage: SessionUsage,
    catalog: HappyAgentModelCatalog,
): HappyAgentSessionUsage {
    return {
        currentProviderId: usage.currentProviderId,
        groups: usage.groups.map((group) => ({
            modelId: group.modelId,
            providerId: group.providerId,
            inputTokens: group.usage.input,
            outputTokens: group.usage.output,
            cacheReadTokens: group.usage.cacheRead,
            cacheWriteTokens: group.usage.cacheWrite,
            totalTokens: group.usage.totalTokens,
            ...(group.usage.reasoning === undefined
                ? {}
                : { reasoningTokens: group.usage.reasoning }),
            cost: group.usage.cost.total,
        })),
        totalTokens: usage.totalTokens,
        totalCost: usage.totalCost,
        ...(usage.context
            ? {
                  context: {
                      ...(usage.context.modelId === undefined
                          ? {}
                          : { modelId: usage.context.modelId }),
                      providerId: usage.context.providerId,
                      totalTokens: usage.context.totalTokens,
                      contextWindow: usage.context.contextWindow,
                      approximate: usage.context.approximate,
                  },
              }
            : {}),
        quotas: usage.quotas.map((quota) => {
            const provider = catalog.providers.find((entry) => entry.id === quota.providerId);
            return {
                providerId: quota.providerId,
                ...(provider?.name === undefined ? {} : { providerName: provider.name }),
                ...(provider === undefined ? {} : { providerType: provider.type }),
                windows: (
                    [
                        ["fiveHour", quota.quota.windows.fiveHour],
                        ["weekly", quota.quota.windows.weekly],
                    ] as const
                ).flatMap(([kind, window]) =>
                    window?.status === "available"
                        ? [{ kind, usedPercent: window.usedPercent, resetsAt: window.resetsAt }]
                        : [],
                ),
            };
        }),
    };
}

function transcriptPendingUserInputsProject(
    session: SessionState,
): readonly HappyAgentUserInputRequest[] {
    return session.pendingUserInputs.map((request) => ({
        requestId: request.requestId,
        toolCallId: request.toolCallId,
        ...(request.context === undefined ? {} : { context: request.context }),
        questions: request.questions.map((question) => ({
            id: question.id,
            header: question.header,
            question: question.question,
            multiSelect: question.multiSelect,
            required: question.required ?? false,
            options: question.options,
        })),
    }));
}

function transcriptQueuedMessagesProject(
    session: SessionState,
): readonly HappyAgentQueuedMessage[] {
    return session.pendingSteeringMessages.map((pending) => ({
        id: pending.message.id,
        text: pending.message.blocks
            .filter((block) => block.type === "text")
            .map((block) => block.text)
            .join("\n"),
    }));
}

function transcriptTasksProject(session: SessionState): readonly HappyAgentTodo[] {
    return session.tasks.map((task) => ({
        id: task.id,
        subject: task.subject,
        description: task.description,
        status: task.status,
        ...(task.activeForm === undefined ? {} : { activeForm: task.activeForm }),
        ...(task.owner === undefined ? {} : { owner: task.owner }),
        blockedBy: task.blockedBy,
        blocks: task.blocks,
    }));
}

function transcriptGoalProject(session: SessionState): HappyAgentGoal | undefined {
    const goal = session.goal;
    return goal === undefined
        ? undefined
        : {
              objective: goal.objective,
              status: goal.status,
              createdAt: goal.createdAt,
              updatedAt: goal.updatedAt,
          };
}

function transcriptSubagentsProject(session: SessionState): readonly SubagentSummary[] {
    return session.subagents.map((subagent) => ({
        id: subagent.id as HappyAgentSessionId,
        parentSessionId: subagent.parentSessionId as HappyAgentSessionId,
        ...(subagent.parentToolCallId === undefined
            ? {}
            : { parentToolCallId: subagent.parentToolCallId }),
        description: subagent.description,
        ...(subagent.taskName === undefined ? {} : { taskName: subagent.taskName }),
        modelId: subagent.modelId,
        status: subagent.status,
        depth: subagent.depth,
        createdAt: subagent.createdAt,
        updatedAt: subagent.updatedAt,
        ...(subagent.activeSince === undefined ? {} : { activeSince: subagent.activeSince }),
        ...(subagent.elapsedMs === undefined ? {} : { elapsedMs: subagent.elapsedMs }),
        ...(subagent.latestText === undefined ? {} : { latestText: subagent.latestText }),
        ...(subagent.totalTokens === undefined ? {} : { totalTokens: subagent.totalTokens }),
    }));
}

function transcriptBackgroundProcessesProject(
    session: SessionState,
): readonly HappyAgentBackgroundProcess[] {
    return session.backgroundProcesses.map((process) => ({
        id: process.sessionId,
        command: process.command,
        ...(process.commandState ? { commandState: process.commandState } : {}),
        cwd: process.cwd,
        status: process.status,
        ...(process.exitCode === undefined ? {} : { exitCode: process.exitCode }),
        ...(process.startedAt === undefined ? {} : { startedAt: process.startedAt }),
        ...(process.endedAt === undefined ? {} : { endedAt: process.endedAt }),
    }));
}

function detachedProcessIdsFromElements(elements: readonly ChatElement[]): ReadonlySet<number> {
    const ids = new Set<number>();
    for (const element of elements) {
        if (element.kind !== "tool_call") continue;
        if (element.terminalId !== undefined) ids.add(element.terminalId);
        const presentation = element.presentation;
        if (presentation?.kind === "command" && presentation.terminalId !== undefined)
            ids.add(presentation.terminalId);
        if (presentation?.kind === "terminal_input") ids.add(presentation.terminalId);
    }
    return ids;
}

/** @internal Purely classifies the current process snapshot for activity UI. */
export function detachedProcessIdsUpdate(
    previous: ReadonlySet<number>,
    elements: readonly ChatElement[],
    processes: readonly SessionState["backgroundProcesses"][number][],
    activeTurn: SessionState["activeTurn"] = undefined,
): ReadonlySet<number> {
    const detachedIds = new Set(detachedProcessIdsFromElements(elements));
    const activeIds = new Set(processes.map((process) => process.sessionId));
    const next = new Set<number>();
    for (const id of previous) if (activeIds.has(id)) next.add(id);
    for (const id of detachedIds) if (activeIds.has(id)) next.add(id);
    if (activeTurn === undefined) for (const id of activeIds) next.add(id);
    if (next.size === previous.size && [...next].every((id) => previous.has(id))) return previous;
    return next;
}

function contextGaugeDerive(
    catalog: HappyAgentModelCatalog,
    context: HappyAgentSessionUsage["context"],
    selection?: { readonly modelId: string; readonly providerId: string },
): HappyAgentContextGauge | undefined {
    const catalogModel = (providerId: string, modelId: string) =>
        catalog.providers
            .find((provider) => provider.id === providerId)
            ?.models.find((model) => model.id === modelId);
    // The daemon compacts at the model's published threshold, so that point, not a share of
    // the window, is where the meter marks compaction; a limit at or past the window is no
    // threshold at all.
    const compactTokensOf = (
        model: HappyAgentModel | undefined,
        total: number,
    ): { readonly compactTokens: number } | Record<never, never> =>
        model?.autoCompactWindow !== undefined &&
        model.autoCompactWindow > 0 &&
        model.autoCompactWindow < total
            ? { compactTokens: model.autoCompactWindow }
            : {};
    if (!context) {
        if (selection === undefined) return undefined;
        const model = catalogModel(selection.providerId, selection.modelId);
        const total = model?.contextWindow;
        if (total === undefined || total <= 0) return undefined;
        return {
            usedTokens: 0,
            remainingTokens: total,
            totalTokens: total,
            remainingFraction: 1,
            ...compactTokensOf(model, total),
            approximate: false,
            measured: false,
        };
    }
    const model =
        context.modelId === undefined
            ? undefined
            : catalogModel(context.providerId, context.modelId);
    const total = context.contextWindow ?? model?.contextWindow;
    if (total == null || total <= 0) return undefined;
    const usedTokens = Math.max(0, Math.min(context.totalTokens, total));
    const remainingTokens = total - usedTokens;
    return {
        usedTokens,
        remainingTokens,
        totalTokens: total,
        remainingFraction: remainingTokens / total,
        ...compactTokensOf(model, total),
        approximate: context.approximate,
    };
}

/**
 * One picture the conversation shows, by where it lives: an attachment on a
 * message, or an item a tool call presented.
 */
type HappyAgentImageRef =
    | { readonly kind: "attachment"; readonly messageId: string; readonly attachmentId: string }
    | { readonly kind: "toolMedia"; readonly entryId: string; readonly index: number };

interface HappyAgentGalleryImage {
    readonly ref: HappyAgentImageRef;
    readonly kind: HappyAgentOpenImage["kind"];
    readonly id: string;
    readonly messageId?: string;
    readonly url: string;
    readonly alt: string;
    readonly name: string;
    readonly thumbnail?: HappyAgentOpenImage["thumbnail"];
}

function imageRefEqual(left: HappyAgentImageRef, right: HappyAgentImageRef): boolean {
    if (left.kind === "attachment")
        return (
            right.kind === "attachment" &&
            left.messageId === right.messageId &&
            left.attachmentId === right.attachmentId
        );
    return (
        right.kind === "toolMedia" && left.entryId === right.entryId && left.index === right.index
    );
}

function imageSourceOf(
    attachment: ConversationAttachment,
): Pick<HappyAgentGalleryImage, "kind" | "url" | "alt" | "name" | "thumbnail"> | undefined {
    if (attachment.kind === "inlineImage")
        return {
            kind: "image",
            url: `data:${attachment.mediaType};base64,${attachment.data}`,
            alt: t().desktop.chat.attachedImage,
            name: messageImageNameOf(attachment.mediaType),
            thumbnail: {
                url: `data:${attachment.mediaType};base64,${attachment.data}`,
                width: attachment.width,
                height: attachment.height,
            },
        };
    if (
        attachment.attachmentKind === "image" &&
        attachment.openUrl &&
        // A sticker is not a picture to open.
        attachment.sticker === undefined
    )
        return {
            kind: "image",
            url: attachment.openUrl,
            alt: attachment.name,
            name: attachment.name,
            thumbnail: {
                url: attachment.thumbnailUrl ?? attachment.openUrl,
                thumbhash: attachment.thumbhash,
                width: attachment.width,
                height: attachment.height,
            },
        };
    return undefined;
}

/**
 * Every picture the transcript shows, in reading order: message attachments
 * and the pictures tool calls presented, so stepping through them walks the
 * conversation the way the reader sees it.
 */
/**
 * The calls among `elements` that edited files, failed ones left out. The
 * previous record is kept while no edit has changed, so it stays the same
 * value from one commit to the next.
 */
function fileEditsProject(
    elements: readonly ChatElement[],
    previous: readonly ConversationFileEdit[],
): readonly ConversationFileEdit[] {
    const edits: ConversationFileEdit[] = [];
    for (const element of elements) {
        if (element.kind !== "tool_call" || element.status === "failed") continue;
        if (element.presentation?.kind !== "file_edit") continue;
        edits.push({
            toolName: element.name,
            arguments: element.arguments,
            files: element.presentation.files,
        });
    }
    return edits.length === previous.length &&
        edits.every(
            (edit, index) =>
                edit.files === previous[index]!.files &&
                edit.arguments === previous[index]!.arguments,
        )
        ? previous
        : edits;
}

function imageGalleryOf(entries: readonly ConversationEntry[]): readonly HappyAgentGalleryImage[] {
    const gallery: HappyAgentGalleryImage[] = [];
    for (const entry of entries) {
        if (entry.kind === "message") {
            const messageId = entry.messageId ?? entry.message.id;
            for (const attachment of entry.message.attachments) {
                const source = imageSourceOf(attachment);
                if (source)
                    gallery.push({
                        ref: {
                            kind: "attachment",
                            messageId: entry.message.id,
                            attachmentId: attachment.id,
                        },
                        id: attachment.id,
                        messageId,
                        ...source,
                    });
            }
            continue;
        }
        if (entry.kind !== "agentActivity" || entry.activity.kind !== "tool") continue;
        const presentation = entry.activity.tool.presentation;
        if (presentation?.type !== "media") continue;
        const inMessage = entry.messageId === undefined ? {} : { messageId: entry.messageId };
        /* A tree names its items in its own order, which is the order the
           reader sees them in; stepping follows it. */
        for (const index of conversationMediaOrder(
            presentation.items.length,
            presentation.layout,
        )) {
            const item = presentation.items[index];
            if (item?.sticker !== undefined) continue;
            if (item?.kind === "image")
                gallery.push({
                    ref: { kind: "toolMedia", entryId: entry.id, index },
                    kind: "image",
                    id: `${entry.id}:${String(index)}`,
                    ...inMessage,
                    url: item.url,
                    alt: item.name,
                    name: item.name,
                    thumbnail: {
                        url: item.url,
                        thumbhash: item.thumbhash,
                        width: item.width,
                        height: item.height,
                        ...(item.scale === undefined ? {} : { scale: item.scale }),
                    },
                });
            else if (item?.kind === "video")
                gallery.push({
                    ref: { kind: "toolMedia", entryId: entry.id, index },
                    kind: "video",
                    id: `${entry.id}:${String(index)}`,
                    ...inMessage,
                    url: item.url,
                    alt: item.name,
                    name: item.name,
                });
        }
    }
    return gallery;
}

/**
 * The picture or recording open full size over the conversation. Recordings
 * are stepped through with the pictures, in the order the reader sees them.
 */
export interface HappyAgentOpenImage {
    readonly kind: "image" | "video";
    readonly id: string;
    /** The message it is in, which is what forwarding it forwards. */
    readonly messageId?: string;
    readonly url: string;
    readonly alt: string;
    /** File name the picture is saved under when downloaded. */
    readonly name: string;
    /** The selected transcript thumbnail, available while its full image decodes. */
    readonly thumbnail?: {
        readonly url?: string;
        readonly thumbhash?: string;
        readonly width?: number;
        readonly height?: number;
        /** Pixels per point; the viewer's actual size is the picture's point size. */
        readonly scale?: number;
    };
    readonly index: number;
    readonly total: number;
    /**
     * Immediate neighbors in arrow navigation order, including wraparound,
     * where they are pictures to decode ahead of time.
     */
    readonly previousUrl?: string;
    readonly nextUrl?: string;
}

function openImageProject(
    entries: readonly ConversationEntry[],
    ref: HappyAgentImageRef | undefined,
): HappyAgentOpenImage | undefined {
    if (!ref) return undefined;
    const gallery = imageGalleryOf(entries);
    const index = gallery.findIndex((image) => imageRefEqual(image.ref, ref));
    const found = gallery[index];
    if (!found) return undefined;
    const previous =
        gallery.length > 1 ? gallery[(index - 1 + gallery.length) % gallery.length] : undefined;
    const next = gallery.length > 1 ? gallery[(index + 1) % gallery.length] : undefined;
    return {
        kind: found.kind,
        id: found.id,
        ...(found.messageId === undefined ? {} : { messageId: found.messageId }),
        url: found.url,
        alt: found.alt,
        name: found.name,
        ...(found.thumbnail === undefined ? {} : { thumbnail: found.thumbnail }),
        index,
        total: gallery.length,
        ...(previous?.kind === "image" ? { previousUrl: previous.url } : {}),
        ...(next?.kind === "image" ? { nextUrl: next.url } : {}),
    };
}

function sessionStatusProject(session: SessionState): HappyAgentSessionStatus {
    if (session.archived) return "archived";
    return session.status === "failed" ? "error" : session.status;
}

function sessionProject(session: SessionState): HappyAgentSession {
    const projectId = (session.projectId ??
        session.workspaceId ??
        session.sessionId) as HappyAgentProjectId;
    const scope =
        session.scope.kind === "workspace"
            ? {
                  kind: "workspace" as const,
                  projectId: session.scope.projectId as HappyAgentProjectId,
                  worktreeId: session.scope.workspaceId as HappyAgentWorktreeId,
              }
            : {
                  kind: "project" as const,
                  projectId:
                      session.scope.kind === "project"
                          ? (session.scope.projectId as HappyAgentProjectId)
                          : projectId,
              };
    return {
        id: session.sessionId as HappyAgentSessionId,
        scope,
        ...(session.orderKey === undefined ? {} : { orderKey: session.orderKey }),
        cwd: session.cwd,
        displayCwd: session.cwd,
        providerId: session.providerId,
        modelId: session.modelId,
        models: [],
        ...(session.effort === undefined
            ? {}
            : { effort: session.effort as HappyAgentThinkingLevel }),
        ...(session.serviceTier === undefined
            ? {}
            : { serviceTier: session.serviceTier as HappyAgentServiceTier }),
        permissionMode: happyAgentPermissionModeRead(session.permissionMode),
        modelLocked: session.modelLocked,
        status: sessionStatusProject(session),
        ...(session.title === undefined ? {} : { title: session.title }),
        ...(session.recap === undefined ? {} : { recap: session.recap }),
        queuedMessages: transcriptQueuedMessagesProject(session),
        pendingUserInputs: transcriptPendingUserInputsProject(session),
        ...(transcriptGoalProject(session) === undefined
            ? {}
            : { goal: transcriptGoalProject(session)! }),
        tasks: transcriptTasksProject(session),
        subagents: transcriptSubagentsProject(session),
        backgroundProcesses: transcriptBackgroundProcessesProject(session),
        createdAt: session.activity.since,
        updatedAt: session.activity.since,
    };
}

/** The stored draft's two fields of a chat snapshot, present or absent as they are there. */
function chatDraftOf(
    snapshot: HappyAgentChatSnapshot,
): Pick<HappyAgentChatSnapshot, "draft" | "draftUpdatedAt"> {
    return {
        ...(snapshot.draft === undefined ? {} : { draft: snapshot.draft }),
        ...(snapshot.draftUpdatedAt === undefined
            ? {}
            : { draftUpdatedAt: snapshot.draftUpdatedAt }),
    };
}

/** A chat snapshot without its stored draft, every other part by reference. */
function chatDraftless(
    snapshot: HappyAgentChatSnapshot,
): Omit<HappyAgentChatSnapshot, "draft" | "draftUpdatedAt"> {
    const { draft: _draft, draftUpdatedAt: _draftUpdatedAt, ...rest } = snapshot;
    return rest;
}

/** The log of a conversation that is not an automaton's. */
const NO_AUTOMATON_LOG: readonly HappyAgentAutomatonLogLine[] = [];

/** What the composer of a conversation's first message is told as it goes out. */
export interface HappyAgentFirstSend {
    /** The message is safe on this device, or on its way where nothing keeps it. */
    queued(): void;
    /** The message was taken; its row is in the transcript when this returns to its caller. */
    taken(): void;
}

export interface HappyAgentChatSnapshot {
    readonly delivery?: SessionState["delivery"];
    readonly sessionId: HappyAgentSessionId;
    /**
     * Who signs the agent's messages: an automaton's root agent as the
     * automaton is named, absent for any other conversation, which is Happy's.
     */
    readonly agentAuthor?: ConversationAuthor;
    /** How much of the transcript is shown; see `HappyAgentTranscriptDisplay`. */
    readonly transcriptDisplay: HappyAgentTranscriptDisplay;
    /**
     * An automaton's log, oldest first: its `automaton_log` lines, which its
     * chat never shows; empty for any other conversation.
     */
    readonly automatonLog: readonly HappyAgentAutomatonLogLine[];
    readonly connection: SessionState["connection"];
    readonly ready: boolean;
    readonly archived: boolean;
    readonly title?: string;
    /** Where its tools run, on a Happy Cloud server; absent on a Happy Agent. */
    readonly compute?: HappyAgentCompute;
    /** The repository its agent attached, on a Happy Cloud server. */
    readonly repository?: HappyAgentRepositoryBinding;
    readonly cwd?: string;
    readonly draft?: string;
    readonly draftUpdatedAt?: number;
    readonly session: Loadable<HappyAgentSession>;
    readonly entries: readonly ConversationEntry[];
    /**
     * Its first message is on its way and not taken yet: the composer still
     * shows it, and the conversation stands as it did, with nothing in it.
     */
    readonly sendHeld?: true;
    /**
     * When each message that came in live or was sent here arrived, by its
     * row key (`ConversationArrivals`); history is not in it.
     */
    readonly arrivals: ReadonlyMap<string, ConversationArrival>;
    readonly runStatus: "idle" | "running";
    /** The latest message this client started during a running turn. */
    readonly steeringSendId?: string;
    /**
     * Whether agents this conversation delegated to are still working, which
     * can outlast its own turn. `subagentsAbort` stops them.
     */
    readonly subagentsRunning: boolean;
    readonly workingPhase: HappyAgentWorkingPhase;
    readonly workingLabel?: string;
    readonly workingWait?: HappyAgentWorkingWait;
    /** The automatic recovery the turn is running, which the working line reports. */
    readonly retrying?: ConversationRetrying;
    readonly activeTurnId?: string;
    readonly runId?: string;
    readonly runStartedAt?: number;
    readonly turnElapsedMs?: number;
    readonly transcriptComplete: boolean;
    readonly loadingMore: boolean;
    readonly loadMoreError?: string;
    readonly pendingUserInputs: readonly HappyAgentUserInputRequest[];
    readonly requestSubmissions: readonly ConversationRequestSubmission[];
    readonly requestSelections: ReadonlyMap<string, Readonly<Record<string, readonly string[]>>>;
    readonly queuedMessages: readonly HappyAgentQueuedMessage[];
    /** Complete ordered slash-command catalog projected from the focused agent. */
    readonly slashCommands: readonly HappyAgentSlashCommand[];
    readonly tasks: readonly HappyAgentTodo[];
    readonly goal?: HappyAgentGoal;
    readonly subagents: readonly SubagentSummary[];
    readonly backgroundProcesses: readonly HappyAgentBackgroundProcess[];
    /**
     * Every call that edited files, in order, folded turns included: what the
     * conversation changed, which `entries` shows only while a turn is open.
     */
    readonly fileEdits: readonly ConversationFileEdit[];
    readonly detachedBackgroundProcessIds: ReadonlySet<number>;
    readonly modelLocked: boolean;
    readonly showReasoning: boolean;
    readonly expandedTurnIds: ReadonlySet<string>;
    readonly expandedMessageIds: ReadonlySet<string>;
    readonly usage?: HappyAgentSessionUsage;
    readonly usageLoading: boolean;
    readonly usageError?: string;
    readonly contextGauge?: HappyAgentContextGauge;
    readonly activityPanelOpen: boolean;
    readonly openImage?: HappyAgentOpenImage;
    readonly menus?: HappyAgentMenusSnapshot;
    /**
     * Whether a failed turn can be continued on any account and model the live
     * catalog offers. A daemon before protocol 32 accepts only the targets it
     * stored with the failure, which this client no longer reads, so it is
     * offered Retry instead.
     */
    readonly failureSwitchSupported: boolean;
    /** The reader's last reaction here the server refused or could not be reached for, until dismissed. */
    readonly reactionFailure?: { readonly key: number; readonly message: string };
    /** Why the last sticker was not sent, until dismissed or another is sent. */
    readonly stickerFailure?: string;
}

export type HappyAgentChatOutput =
    | {
          readonly type: "messageSent";
          readonly sessionId: HappyAgentSessionId;
          readonly steered: boolean;
      }
    | { readonly type: "runAborted"; readonly sessionId: HappyAgentSessionId }
    | { readonly type: "subagentsAborted"; readonly sessionId: HappyAgentSessionId }
    | {
          readonly type: "inputAnswered";
          readonly sessionId: HappyAgentSessionId;
          readonly requestId: string;
      };

export interface HappyAgentChatStore {
    get(): HappyAgentChatSnapshot;
    /** True while an action still needs this store to surface a rejection. */
    hasPendingMutations(): boolean;
    subscribe(listener: () => void): () => void;
    deliveryAction?(id: string, action: "retry" | "discard"): void;
    sessionRetry(): void;
    historyLoadMore(): void;
    /**
     * Makes sure one message is held, reading the messages around it when it
     * is not: `missing` when the conversation does not hold it for the reader.
     */
    historyMessageReveal(messageId: string): Promise<"held" | "missing">;
    /** Reads on into the newer messages a reveal left unread. */
    historyGapFill(): void;
    /** Turns the reader's own reaction with this emoji on one message on or off. */
    messageReactionSet(messageId: string, emoji: string, on: boolean): void;
    reactionFailureDismiss(): void;
    stickerFailureDismiss(): void;
    /** Whether the reader follows the newest content, which lets a growing transcript shed its oldest. */
    historyFollowingSet(following: boolean): void;
    /**
     * Sends a message the moment it is handed over, resolving once it is on its
     * way. `refused` is called if the host then refuses it outright, so it was
     * never delivered and its row has gone: the caller can put its words back.
     */
    messageSend(
        text: string,
        images?: readonly HappyAgentImageInput[],
        refused?: (error: UserError, carriedGone: boolean) => void,
        /** Files already uploaded to this Happy Cloud conversation. */
        files?: readonly HappyCloudFileBlock[],
        uploads?: readonly HappyCloudAttachmentFile[],
        /** The message forwarded or answered with it; `carriedGone` says it never can be. */
        carried?: ComposerCarriedMessage,
        /**
         * Holds a conversation's first message back from the transcript until
         * the host took it, and resolves only then. It rejects when the host
         * refuses it, which `refused` is then not told. In a conversation that
         * turns out to hold something already, the message goes out as any other.
         */
        first?: HappyAgentFirstSend,
    ): Promise<void>;
    /**
     * What forwarding one of its messages sends; undefined for one that is
     * still being written, or that holds nothing to pass on.
     */
    messageForwarding(messageId: string): HappyMessagingForwarding | undefined;
    /**
     * What answering one of its messages quotes; undefined for one whose words
     * are still being written, or that shows nothing.
     */
    messageReplying(messageId: string): HappyMessagingReplying | undefined;
    /**
     * Sends a sticker at once, as a message of its own, answering one of this
     * conversation's where given; the draft and its files stay as they are.
     */
    stickerSend(sticker: HappyAgentSticker, reply?: ComposerCarriedMessage): Promise<void>;
    /** Exact-text human confirmation from voice. Never routes text into a pending question. */
    voiceMessageSendConfirmed(
        text: string,
        permissionMode: HappyAgentPermissionMode,
    ): Promise<void>;
    /**
     * Runs one command this agent offers. The caller names the catalog entry
     * it resolved, since a conversation created a moment ago has not read its
     * own catalog yet.
     */
    slashCommandInvoke(command: HappyAgentSlashCommand, argumentsValue?: string): Promise<void>;
    draftSet(draft: string, updatedAt: number, origin: string): Promise<void>;
    draftAppendConfirmed(text: string, updatedAt: number): Promise<void>;
    runAbort(): Promise<void>;
    /**
     * Stops every agent this conversation delegated to that is still working,
     * and everything below them, without stopping the conversation's own run
     * or archiving anyone.
     */
    subagentsAbort(): Promise<void>;
    answerInput(input: HappyAgentUserInputAnswers): Promise<void>;
    requestSelectionUpdate(
        requestId: string,
        answers: Readonly<Record<string, readonly string[]>>,
    ): void;
    modelUpdate(input: HappyAgentModelSelection): void;
    /** Selects a model and waits for every resulting mode save to be acknowledged. */
    modelChange(input: HappyAgentModelSelection): Promise<void>;
    effortUpdate(effort?: HappyAgentThinkingLevel): void;
    permissionModeUpdate(permissionMode: HappyAgentPermissionMode): void;
    serviceTierUpdate(serviceTier?: HappyAgentServiceTier): void;
    compact(): Promise<void>;
    /** Runs the turn a failure card's entry failed again. */
    failureRetry(entryId: string): Promise<void>;
    /**
     * Moves to an account and model the live catalog offers and continues the
     * failed turn there. Only offered when `failureSwitchSupported`.
     */
    failureSwitch(entryId: string, target: HappyAgentFailureSwitchTarget): Promise<void>;
    backgroundProcessStop(processId: number): Promise<void>;
    usageGet(): Promise<HappyAgentSessionUsage>;
    activityPanelToggle(): void;
    activityPanelShow(): void;
    activityPanelClose(): void;
    imageOpen(messageId: string, attachmentId: string): void;
    /** Opens one picture a tool call presented, by the entry and its media position. */
    toolImageOpen(entryId: string, index: number): void;
    imageNext(): void;
    imagePrevious(): void;
    imageClose(): void;
    reasoningToggle(): void;
    turnTraceToggle(turnId: string): void;
    /** The finished turn a loaded message belongs to, whose steps may be folded over it. */
    messageFinishedTurn(messageId: string): string | undefined;
    messageExpandedSet(messageId: string, expanded: boolean): void;
    /** Begins a new visit with every completed turn folded, including manually opened turns. */
    turnTracesFold(): void;
    /**
     * Tells which of the turns left open because the reader watched them
     * finish one view of this chat has on screen. Each such turn folds once no
     * view showing the chat has any of it on screen; a turn the reader opened
     * stays open.
     */
    turnTracesSeen(viewer: HappyAgentTraceViewer, turnIds: ReadonlySet<string>): void;
    [Symbol.dispose](): void;
}

/**
 * One view of a chat that reports what it has on screen. Several views can
 * show the same chat; one that is gone no longer holds a turn open.
 */
export interface HappyAgentTraceViewer {
    live(): boolean;
}

export interface HappyAgentChatDeps {
    /** Told that a sticker the reader's picker still offers is gone. */
    readonly stickerGone?: () => void;
    readonly catalog: HappyAgentModelCatalog;
    /** Local presentation retained when an inactive chat store was evicted. */
    readonly initialExpandedMessageIds?: ReadonlySet<string>;
    /**
     * Owner-only authoritative input: the connection's current model catalog.
     * The listener is called with it now and again on every change; the
     * returned function stops it, and the store calls it when disposed. The
     * pickers and context gauge re-derive from it; the session's own selection
     * is the daemon's and is left alone.
     */
    readonly catalogFollow?: (listener: (catalog: HappyAgentModelCatalog) => void) => () => void;
    readonly transcriptConnect: HappyAgentChatTranscriptConnect;
    readonly connectActions: Pick<
        HappyAgentConnection,
        | "answerUserInput"
        | "compactSession"
        | "invokeSlashCommand"
        | "retryFailedTurn"
        | "switchAndContinue"
        | "sendMessage"
        | "sendMessageConfirmed"
        | "sendAcceptanceWait"
        | "sendQueuedWait"
        | "deliveryAction"
        | "setDraft"
        | "draftAppendConfirmed"
        | "setEffort"
        | "setPermissionMode"
        | "setServiceTier"
        | "stopBackgroundProcess"
        | "stopRun"
        | "stopSubagents"
        | "switchModel"
        | "sessionModeSaveWait"
    >;
    readonly connectMutationSubscribe: (
        listener: (rejection: MutationRejectedDelta) => void,
    ) => () => void;
    readonly selectionUsed?: (selection: HappyAgentSelection) => void;
    /** Reports the provider of a model picked here, which new sessions then start on. */
    readonly providerPicked?: (providerId: string) => void;
    /** Reports a model or effort picked here by hand. */
    readonly selectionPicked?: (selection: HappyAgentSelection) => void;
    readonly modelSelect?: (
        current: HappyAgentSelection,
        input: HappyAgentModelSelection,
    ) => HappyAgentSelection;
    readonly output?: (event: HappyAgentChatOutput) => void;
    readonly effortRemembered?: HappyAgentModelEffortRemembered;
    /** Names the agents that send messages into this conversation. */
    readonly agentIdentities?: HappyAgentAgentIdentitySource;
    /** Who wrote its messages, for one forwarded from here; absent where none can be. */
    readonly messageWho?: (use: "forward" | "reply") => HappyAgentForwardWho;
    /** The protocol the connection's daemon last reported in its health, once heard. */
    readonly daemonProtocol?: () => number | undefined;
    /** How much of the transcript is shown, followed live; in full when absent. */
    readonly transcriptDisplay?: HappyAgentTranscriptDisplaySource;
    /** Whether links are drawn, followed live; never when absent. */
    readonly links?: Pick<HappyAgentLinksStore, "get" | "subscribe">;
}

/** How much of one conversation's transcript is shown, and word of it changing. */
export interface HappyAgentTranscriptDisplaySource {
    get(): HappyAgentTranscriptDisplay;
    subscribe(listener: () => void): () => void;
}

/** Protocol 32 validates a failure switch against the live catalog, not a stored list. */
export const HAPPY_AGENT_FAILURE_SWITCH_PROTOCOL_VERSION = 32;

export interface HappyAgentChatTranscriptConnection {
    close(): void;
    loadMore(token: string): void;
    /** See `HappyAgentSessionConnection.messageWindowRead`; absent where history has no windows. */
    messageWindowRead?(messageId: string): Promise<"held" | "missing">;
    gapFill?(): void;
    /** See `HappyAgentSessionConnection.reactionSet`; absent where messages take no reactions. */
    reactionSet?(messageId: string, emoji: string, on: boolean): void;
    /** Whether the reader follows the newest content; see `HappyAgentSessionConnection`. */
    followingSet?(following: boolean): void;
}

export type HappyAgentChatTranscriptConnect = (options: {
    readonly sessionId: HappyAgentSessionId;
    readonly onChange: (
        elements: readonly ChatElement[],
        session: SessionState,
        answeredUserInputs: readonly HappyAgentAnsweredUserInput[],
    ) => void;
    readonly onError: (error: unknown) => void;
}) => HappyAgentChatTranscriptConnection;

function transcriptSelectionOf(session: SessionState): HappyAgentSelection {
    return {
        providerId: session.providerId,
        modelId: session.modelId,
        effort: session.effort as HappyAgentThinkingLevel | undefined,
        permissionMode: happyAgentPermissionModeRead(session.permissionMode),
        serviceTier: session.serviceTier as HappyAgentServiceTier | undefined,
    };
}

export function happyAgentChatStoreCreate(
    sessionId: HappyAgentSessionId,
    deps: HappyAgentChatDeps,
): HappyAgentChatStore {
    const output = deps.output ?? (() => undefined);
    const store = createStore<HappyAgentChatSnapshot>()(() => ({
        sessionId,
        transcriptDisplay: deps.transcriptDisplay?.get() ?? "full",
        automatonLog: NO_AUTOMATON_LOG,
        connection: "connecting",
        session: { type: "loading" },
        modelLocked: false,
        ready: false,
        archived: false,
        entries: [],
        arrivals: new Map(),
        runStatus: "idle",
        subagentsRunning: false,
        workingPhase: "working",
        transcriptComplete: true,
        loadingMore: false,
        pendingUserInputs: [],
        requestSubmissions: [],
        requestSelections: new Map(),
        queuedMessages: [],
        slashCommands: [],
        tasks: [],
        subagents: [],
        backgroundProcesses: [],
        fileEdits: [],
        detachedBackgroundProcessIds: new Set<number>(),
        showReasoning: false,
        expandedTurnIds: new Set<string>(),
        expandedMessageIds: deps.initialExpandedMessageIds ?? new Set<string>(),
        usageLoading: false,
        activityPanelOpen: false,
        failureSwitchSupported: false,
    }));

    const listeners = new Set<() => void>();
    let steeringSendId: string | undefined;
    /* The connection's current model catalog; the daemon can change what it
       offers while this conversation is open. */
    let catalog = deps.catalog;
    let disposed = false;
    let active = false;
    let status: "loading" | "ready" | "error" = "loading";
    let error: UserError | undefined;
    let transcriptElements: readonly ChatElement[] | undefined;
    let transcriptSession: SessionState | undefined;
    let slashCommandSource: SessionState["slashCommands"] | undefined;
    let slashCommands: readonly HappyAgentSlashCommand[] = [];
    let transcriptAnsweredUserInputs: readonly HappyAgentAnsweredUserInput[] = [];
    let transcriptConnection: HappyAgentChatTranscriptConnection | undefined;
    let readerFollowing = false;
    let detachedBackgroundProcessIds: ReadonlySet<number> = new Set();
    let mutationRejection: MutationRejectedDelta | undefined;
    /** The reaction failure the reader put away. */
    let reactionFailureDismissed: number | undefined;
    let stickerFailure: string | undefined;
    const pendingMutationIds = new Set<string>();
    const pendingMutationOrder: { readonly id: string; readonly trackedAt: number }[] = [];
    /* Replaced rather than edited, so the transcript projection can settle
       "were these the images the last projection saw?" by identity. */
    let sentImages: ReadonlyMap<string, readonly HappyAgentImageInput[]> = new Map();
    let sentMessageIds: ReadonlySet<string> = new Set();
    let sentImageBytes = 0;
    const conversationCache = happyAgentConversationCacheCreate();
    let linksOffered = deps.links?.get().offered === true;
    let transcriptDisplay: HappyAgentTranscriptDisplay = deps.transcriptDisplay?.get() ?? "full";
    /* The agents that sent messages into this transcript, as the window knows
       them. One map is kept while none of them changed, because the projection
       compares it by identity and a new one rebuilds every turn. */
    let senderIdsFrom: readonly ChatElement[] | undefined;
    let senderIds: ReadonlySet<string> = new Set();
    let senders: ReadonlyMap<string, ConversationAgentIdentity> = new Map();
    let unsubscribeSenders: (() => void) | undefined;
    const sendersResolve = (): boolean => {
        const source = deps.agentIdentities;
        if (source === undefined || senderIds.size === 0) return false;
        const next = new Map<string, ConversationAgentIdentity>();
        for (const agentId of senderIds) {
            const known = source.lookup(agentId);
            if (known === undefined) source.request(agentId);
            else next.set(agentId, known);
        }
        if (
            next.size === senders.size &&
            [...next].every(([agentId, known]) => deepEqual(known, senders.get(agentId)))
        )
            return false;
        senders = next;
        return true;
    };
    /* The conversation's own agent as it is named for itself: only an
       automaton's root agent is, by the automaton. Kept while unchanged,
       because the projection compares it by identity. */
    let ownAgent: ConversationAgentIdentity | undefined;
    const ownAgentResolve = (): boolean => {
        const next =
            transcriptDisplay === "automatonReplies"
                ? deps.agentIdentities?.lookup(sessionId)
                : undefined;
        if (deepEqual(next, ownAgent)) return false;
        ownAgent = next;
        return true;
    };
    const identitiesFollow = (): void => {
        if (deps.agentIdentities === undefined) return;
        unsubscribeSenders ??= deps.agentIdentities.subscribe(() => {
            if (disposed) return;
            const senders = sendersResolve();
            if (ownAgentResolve() || senders) commit();
        });
    };
    const sendersFollow = (elements: readonly ChatElement[]): void => {
        if (elements === senderIdsFrom) return;
        senderIdsFrom = elements;
        const ids = happyAgentTranscriptSenderIds(elements, sessionId);
        if (ids.size === senderIds.size && [...ids].every((agentId) => senderIds.has(agentId)))
            return;
        senderIds = ids;
        sendersResolve();
        // Followed only once someone has written in: a transcript nobody else
        // speaks in has nothing to name, and needs no word of the list moving.
        if (senderIds.size > 0) identitiesFollow();
    };
    /* Nothing is projected into this conversation from outside it, and the
       projection compares what it was given last time, so the empty list is one
       object rather than a new one per commit. */
    const NO_EPHEMERAL: readonly ConversationEntry[] = [];
    let runStatus: "idle" | "running" = "idle";
    let runId: string | undefined;
    let runStartedAt: number | undefined;
    let turnElapsedMs: number | undefined;
    let showReasoning = false;
    /* Turns the reader opened. */
    let openedTurnIds: ReadonlySet<string> = new Set();
    /* Turns that finished while this store followed them. Folding a turn the
       reader is looking at would pull its work out from under them, so it
       stays open until its rows leave the screen. */
    let settlingTurnIds: ReadonlySet<string> = new Set();
    /* Every turn open, either way: what the projection and the view read. */
    let expandedTurnIds: ReadonlySet<string> = new Set();
    let expandedMessageIds = deps.initialExpandedMessageIds ?? new Set<string>();
    /* Groups seen finished, and seen still running, in the transcript. */
    const endedGroupIds = new Set<string>();
    const runningGroupIds = new Set<string>();
    /* What each view showing this chat last reported on screen, and as of
       which settling: a turn folds only once every view has reported since it
       began to settle, so the view still showing it is always heard. */
    const traceViewers = new Map<
        HappyAgentTraceViewer,
        { readonly turnIds: ReadonlySet<string>; readonly epoch: number }
    >();
    let settleEpoch = 0;
    const settledAt = new Map<string, number>();
    const turnsOpenPublish = (): void => {
        expandedTurnIds =
            settlingTurnIds.size === 0
                ? openedTurnIds
                : openedTurnIds.size === 0
                  ? settlingTurnIds
                  : new Set([...openedTurnIds, ...settlingTurnIds]);
    };
    /*
     * Finds the turns that finished since the last read. Only the tail can
     * change, so the scan walks back from the end and stops at the first group
     * already seen finished; history loaded above was never seen running and
     * opens folded, as does everything finished before the first read.
     */
    const turnsSettledFollow = (elements: readonly ChatElement[]): void => {
        let settled: Set<string> | undefined;
        for (let index = elements.length - 1; index >= 0; index -= 1) {
            const element = elements[index]!;
            if (element.kind === "group_end") {
                if (endedGroupIds.has(element.groupId)) break;
                endedGroupIds.add(element.groupId);
                if (runningGroupIds.delete(element.groupId) && element.turnKind !== "compaction") {
                    (settled ??= new Set(settlingTurnIds)).add(element.groupId);
                    settledAt.set(element.groupId, settleEpoch + 1);
                }
            } else if (!endedGroupIds.has(element.groupId)) runningGroupIds.add(element.groupId);
        }
        if (!settled) return;
        settleEpoch += 1;
        settlingTurnIds = settled;
        turnsOpenPublish();
    };
    let activityPanelOpen = false;
    let openImageRef: HappyAgentImageRef | undefined;
    const requestSubmissions = new Map<string, ConversationRequestSubmission>();
    const requestMutationIds = new Map<string, string>();
    const requestSelections = new Map<string, Readonly<Record<string, readonly string[]>>>();
    /* Sends made before the conversation's first full read, waiting for it.
       Until it lands nothing here knows the session's mode or its open
       question, and the agent of a Surface's chat is in no list the connection
       holds, so a message sent then would go out wrong or not at all. */
    let arrivalWaiters: {
        readonly resolve: () => void;
        readonly reject: (error: UserError) => void;
    }[] = [];

    const arrived = (): boolean =>
        transcriptSession !== undefined && transcriptSession.historyLoading !== true;

    const arrivalWait = (): Promise<void> =>
        !active || disposed
            ? Promise.reject(new UserError(t().desktop.chat.notOpen))
            : new Promise((resolve, reject) => {
                  arrivalWaiters.push({ resolve, reject });
              });

    const arrivalSettle = (failure?: UserError): void => {
        const waiters = arrivalWaiters;
        arrivalWaiters = [];
        for (const waiter of waiters) {
            if (failure === undefined) waiter.resolve();
            else waiter.reject(failure);
        }
    };

    const sessionLoadable = (): Loadable<HappyAgentSession> =>
        status === "ready" && transcriptSession !== undefined
            ? { type: "ready", value: sessionProject(transcriptSession) }
            : status === "error" && error !== undefined
              ? { type: "error", error }
              : { type: "loading" };

    /** The last rows given their reactions, kept while what they were made from is the same. */
    let reactionsHeld:
        | {
              readonly built: readonly ConversationEntry[];
              readonly reactions: SessionState["reactions"];
              readonly agent: ConversationAgentIdentity | undefined;
              readonly senders: typeof senders;
              readonly entries: readonly ConversationEntry[];
          }
        | undefined;
    const reactionsApplied = (
        built: readonly ConversationEntry[],
        reactions: SessionState["reactions"],
    ): readonly ConversationEntry[] => {
        const held = reactionsHeld;
        if (
            held !== undefined &&
            held.built === built &&
            held.reactions === reactions &&
            held.agent === ownAgent &&
            held.senders === senders
        )
            return held.entries;
        const entries = happyAgentConversationReactionsApply(built, reactions, {
            sessionId,
            ...(ownAgent === undefined ? {} : { agent: ownAgent }),
            agentIdentities: senders,
        });
        reactionsHeld = { built, reactions, agent: ownAgent, senders, entries };
        return entries;
    };
    /** The first message is out and the host has not taken it, so nothing of it shows yet. */
    let sendHeld = false;
    const sendRelease = (): void => {
        if (!sendHeld) return;
        sendHeld = false;
        commit();
    };
    const arrivalsFollowed = conversationArrivalsCreate();
    let arrivalsSnapshotReads = 0;
    const commit = (): void => {
        const previous = store.getState();
        const connected = transcriptSession;
        const elements = transcriptElements ?? [];
        const pendingUserInputs =
            connected === undefined ? [] : transcriptPendingUserInputsProject(connected);
        if (connected?.slashCommands !== slashCommandSource) {
            slashCommandSource = connected?.slashCommands;
            slashCommands = (connected?.slashCommands ?? []).map((command) => ({
                name: command.name,
                description: command.description,
                hasArguments: command.hasArguments,
                ...(command.kind === undefined ? {} : { kind: command.kind }),
            }));
        }
        const subagents = connected === undefined ? [] : transcriptSubagentsProject(connected);
        sendersFollow(elements);
        // An automaton's chat is signed by the automaton, followed as it is renamed.
        ownAgentResolve();
        if (transcriptDisplay === "automatonReplies") identitiesFollow();
        const tasks = connected === undefined ? [] : transcriptTasksProject(connected);
        const goal = connected === undefined ? undefined : transcriptGoalProject(connected);
        const backgroundProcesses =
            connected === undefined ? [] : transcriptBackgroundProcessesProject(connected);
        const built =
            connected === undefined
                ? []
                : happyAgentConversationProject({
                      cache: conversationCache,
                      models: catalog.models,
                      providers: catalog.providers,
                      elements,
                      sentImages,
                      sentMessageIds,
                      sessionId,
                      display: transcriptDisplay,
                      ...(ownAgent === undefined ? {} : { agent: ownAgent }),
                      showReasoning,
                      ephemeral: NO_EPHEMERAL,
                      pendingUserInputs,
                      answeredUserInputs: transcriptAnsweredUserInputs,
                      expandedGroupIds: expandedTurnIds,
                      settlingGroupIds: settlingTurnIds,
                      subagents,
                      agentIdentities: senders,
                      links: linksOffered,
                  });
        const reacted = reactionsApplied(built, connected?.reactions);
        const withHistory: readonly ConversationEntry[] =
            connected?.loadingMore === true
                ? [
                      {
                          kind: "notice",
                          id: "happy-agent:loading-more",
                          variant: "notice",
                          level: "info",
                          text: t().desktop.chat.loadingEarlier,
                          sequence: "",
                      },
                      ...reacted,
                  ]
                : connected?.loadMoreError
                  ? [
                        {
                            kind: "notice",
                            id: "happy-agent:load-more-error",
                            variant: "notice",
                            level: "error",
                            title: t().desktop.chat.earlierUnavailable,
                            text: connected.loadMoreError,
                            sequence: "",
                        },
                        ...reacted,
                    ]
                  : reacted;
        const withMutation: readonly ConversationEntry[] =
            mutationRejection === undefined
                ? withHistory
                : [
                      {
                          kind: "notice",
                          id: `happy-agent:mutation-rejected:${mutationRejection.mutationId}`,
                          variant: "notice",
                          level: "error",
                          title: t().desktop.chat.actionNotApplied,
                          text: mutationRejection.message,
                          sequence: "",
                      },
                      ...withHistory,
                  ];
        const entries = entriesMerge(previous.entries, sendHeld ? NO_EPHEMERAL : withMutation);
        const reactionFailure =
            connected?.reactionFailure !== undefined &&
            connected.reactionFailure.key !== reactionFailureDismissed
                ? connected.reactionFailure
                : undefined;
        // A commit that carries a read of the conversation (its first, or one
        // catching up after a gap) brings history, not arrivals.
        const snapshotReads = connected?.snapshotReads ?? 0;
        const arrivals = arrivalsFollowed.follow(
            entries.length,
            (index) => {
                const entry = entries[index]!;
                return entry.kind === "message"
                    ? {
                          key: entry.message.id,
                          local: entry.source === "local",
                          ...(entry.clientMutationId === undefined
                              ? {}
                              : { mutation: entry.clientMutationId }),
                      }
                    : undefined;
            },
            previous.ready && snapshotReads === arrivalsSnapshotReads,
        );
        arrivalsSnapshotReads = snapshotReads;
        const shownRunStatus = sendHeld ? "idle" : runStatus;
        const waitingForModel =
            !sendHeld && waitingForModelProject(connected, transcriptElements, runStatus);
        const usage =
            connected?.usage === undefined
                ? undefined
                : transcriptUsageProject(connected.usage, catalog);
        const workingLabel = workingLabelProject(connected, waitingForModel);
        const workingWait = workingWaitProject(connected);
        const retrying = happyAgentRetryingProject(connected?.activity.retrying);
        const openImage = openImageProject(entries, openImageRef);
        const fileEdits = fileEditsProject(elements, previous.fileEdits);
        const automatonLog =
            transcriptDisplay === "automatonReplies"
                ? happyAgentAutomatonLog(elements, previous.automatonLog)
                : NO_AUTOMATON_LOG;
        const next: HappyAgentChatSnapshot = {
            sessionId,
            ...(stickerFailure === undefined ? {} : { stickerFailure }),
            ...(reactionFailure === undefined
                ? {}
                : {
                      reactionFailure: {
                          key: reactionFailure.key,
                          message: reactionFailure.message,
                      },
                  }),
            connection: connected?.connection ?? "connecting",
            ...(connected?.delivery ? { delivery: connected.delivery } : {}),
            ready: connected !== undefined && connected.historyLoading !== true,
            archived: connected?.archived ?? false,
            ...(connected?.title === undefined ? {} : { title: connected.title }),
            ...(connected?.compute === undefined ? {} : { compute: connected.compute }),
            ...(connected?.repository === undefined ? {} : { repository: connected.repository }),
            ...(connected?.cwd === undefined ? {} : { cwd: connected.cwd }),
            ...(connected?.draft === undefined ? {} : { draft: connected.draft }),
            ...(connected?.draftUpdatedAt === undefined
                ? {}
                : { draftUpdatedAt: connected.draftUpdatedAt }),
            session: sessionLoadable(),
            entries,
            ...(sendHeld ? { sendHeld } : {}),
            arrivals,
            runStatus: shownRunStatus,
            ...(steeringSendId === undefined ? {} : { steeringSendId }),
            subagentsRunning: connected?.subagentsRunning ?? false,
            workingPhase: workingPhaseProject(connected, waitingForModel),
            ...(workingLabel === undefined ? {} : { workingLabel }),
            ...(workingWait === undefined ? {} : { workingWait }),
            ...(retrying === undefined ? {} : { retrying }),
            ...(runId === undefined ? {} : { runId }),
            ...(runStartedAt === undefined ? {} : { runStartedAt }),
            ...(turnElapsedMs === undefined ? {} : { turnElapsedMs }),
            transcriptComplete: connected?.transcriptComplete ?? true,
            loadingMore: connected?.loadingMore ?? false,
            ...(connected?.loadMoreError === undefined
                ? {}
                : { loadMoreError: connected.loadMoreError }),
            pendingUserInputs,
            requestSubmissions: [...requestSubmissions.values()],
            requestSelections: new Map(requestSelections),
            queuedMessages:
                connected === undefined || sendHeld
                    ? []
                    : transcriptQueuedMessagesProject(connected),
            slashCommands,
            tasks,
            ...(goal === undefined ? {} : { goal }),
            subagents,
            backgroundProcesses,
            fileEdits,
            detachedBackgroundProcessIds,
            modelLocked: !sendHeld && (connected?.modelLocked ?? false),
            transcriptDisplay,
            automatonLog,
            ...(ownAgent === undefined
                ? {}
                : { agentAuthor: happyAgentConversationAgentAuthor(ownAgent) }),
            showReasoning,
            expandedTurnIds,
            expandedMessageIds,
            ...(usage === undefined ? {} : { usage }),
            usageLoading: false,
            contextGauge: contextGaugeDerive(
                catalog,
                usage?.context,
                connected === undefined
                    ? undefined
                    : {
                          modelId: connected.modelId,
                          providerId: connected.providerId,
                      },
            ),
            activityPanelOpen,
            ...(openImage === undefined ? {} : { openImage }),
            ...(connected === undefined || connected.selectionKnown === false
                ? {}
                : {
                      menus: happyAgentMenusDerive(
                          catalog,
                          transcriptSelectionOf(connected),
                          deps.effortRemembered,
                      ),
                  }),
            failureSwitchSupported:
                (deps.daemonProtocol?.() ?? 0) >= HAPPY_AGENT_FAILURE_SWITCH_PROTOCOL_VERSION,
        };
        /* The transcript answers for itself: `entriesMerge` returns the very
           list it was given when nothing moved, so a new one is a change and
           needs no further inspection. Only when the transcript stood still is
           the rest of the snapshot worth comparing — and then the comparison
           settles the transcript on one reference rather than walking it.
           Message choices are immutable sets, whose changed identity is a
           change too. */
        if (entries !== previous.entries || expandedMessageIds !== previous.expandedMessageIds) {
            store.setState(next, true);
            return;
        }
        if (deepEqual(previous, next)) return;
        /* The stored draft follows the composer a keystroke at a time. When it
           is all that moved, every other part keeps its reference, so a reader
           of the session, the menus, or the queue settles it with one
           comparison instead of drawing the conversation again per key. */
        if (deepEqual(chatDraftless(previous), chatDraftless(next)))
            store.setState({ ...chatDraftless(previous), ...chatDraftOf(next) }, true);
        else store.setState(next, true);
    };

    const start = (): void => {
        if (active || disposed) return;
        active = true;
        transcriptConnection = deps.transcriptConnect({
            sessionId,
            onChange: (elements, connected, answeredUserInputs) => {
                if (!active || disposed) return;
                transcriptElements = elements;
                turnsSettledFollow(elements);
                // A refusal belongs to the connection that made it. Once a
                // new one is live — after an update or an outage — it no
                // longer describes anything, so it does not outlive it.
                if (
                    transcriptSession !== undefined &&
                    transcriptSession.connection !== "live" &&
                    connected.connection === "live"
                )
                    mutationRejection = undefined;
                transcriptSession = connected;
                transcriptAnsweredUserInputs = answeredUserInputs;
                // Only authoritative question state settles the local submission.
                // Keep selections through transport failure so Retry sends them again.
                const pendingRequests = new Set(
                    connected.pendingUserInputs.map((request) => request.requestId),
                );
                for (const requestId of requestSubmissions.keys()) {
                    if (pendingRequests.has(requestId)) continue;
                    requestSubmissions.delete(requestId);
                    requestSelections.delete(requestId);
                }
                for (const [mutationId, requestId] of requestMutationIds) {
                    if (pendingRequests.has(requestId)) continue;
                    requestMutationIds.delete(mutationId);
                    pendingMutationIds.delete(mutationId);
                }
                detachedBackgroundProcessIds = detachedProcessIdsUpdate(
                    detachedBackgroundProcessIds,
                    elements,
                    connected.backgroundProcesses,
                    connected.activeTurn,
                );
                runStatus = transcriptSessionBusy(connected) ? "running" : "idle";
                runId = connected.activeTurn?.runId;
                runStartedAt =
                    connected.activeTurn === undefined
                        ? undefined
                        : happyAgentTurnStartedAt(elements, connected.activeTurn, { sentImages });
                turnElapsedMs = undefined;
                if (connected.activeTurn === undefined)
                    for (let index = elements.length - 1; index >= 0; index -= 1) {
                        const element = elements[index];
                        if (element?.kind !== "group_end") continue;
                        turnElapsedMs = element.turnElapsedMs;
                        break;
                    }
                status = "ready";
                error = undefined;
                if (arrived()) arrivalSettle();
                commit();
            },
            onError: (caught) => {
                if (!active || disposed) return;
                arrivalSettle(happyAgentUserError(caught));
                if (transcriptSession === undefined) {
                    status = "error";
                    error = happyAgentUserError(caught);
                } else {
                    transcriptSession = { ...transcriptSession, connection: "closed" };
                }
                commit();
            },
        });
        transcriptConnection.followingSet?.(readerFollowing);
    };

    const stop = (): void => {
        active = false;
        // A turn ending before the next read was not watched to completion.
        runningGroupIds.clear();
        transcriptConnection?.close();
        transcriptConnection = undefined;
        arrivalSettle(new UserError(t().desktop.chat.closedBeforeSent));
    };

    const notify = (): void => {
        for (const listener of listeners) listener();
    };
    const storeUnsubscribe = store.subscribe(notify);

    const connectMutationTrack = (mutationId: string): void => {
        const rejectionWasVisible = mutationRejection !== undefined;
        mutationRejection = undefined;
        pendingMutationIds.add(mutationId);
        pendingMutationOrder.push({ id: mutationId, trackedAt: Date.now() });
        while (pendingMutationOrder.length > PENDING_MUTATION_LIMIT) {
            const expired = pendingMutationOrder.shift();
            if (expired !== undefined) pendingMutationIds.delete(expired.id);
        }
        if (rejectionWasVisible) commit();
    };

    const pendingMutationActive = (): boolean => {
        const cutoff = Date.now() - PENDING_MUTATION_RETENTION_MS;
        while (pendingMutationOrder[0]?.trackedAt < cutoff) {
            const expired = pendingMutationOrder.shift();
            if (expired !== undefined) pendingMutationIds.delete(expired.id);
        }
        return pendingMutationIds.size > 0;
    };

    const unsubscribeCatalog = deps.catalogFollow?.((next) => {
        if (disposed || next === catalog) return;
        catalog = next;
        commit();
    });
    const unsubscribeTranscriptDisplay = deps.transcriptDisplay?.subscribe(() => {
        const next = deps.transcriptDisplay?.get() ?? "full";
        if (disposed || next === transcriptDisplay) return;
        transcriptDisplay = next;
        commit();
    });

    const unsubscribeLinks = deps.links?.subscribe(() => {
        const next = deps.links?.get().offered === true;
        if (disposed || next === linksOffered) return;
        linksOffered = next;
        commit();
    });

    const unsubscribeMutationRejections = deps.connectMutationSubscribe((rejection) => {
        if (!pendingMutationIds.delete(rejection.mutationId)) return;
        const requestId = requestMutationIds.get(rejection.mutationId);
        if (requestId !== undefined) {
            requestMutationIds.delete(rejection.mutationId);
            const submitted = requestSubmissions.get(requestId);
            if (submitted === undefined) return;
            requestSubmissions.set(requestId, {
                requestId,
                status: "failed",
                answers: submitted.answers,
                error: new UserError(rejection.message),
            });
            commit();
            return;
        }
        mutationRejection = rejection;
        commit();
    });

    const rejecting = async (run: () => void | Promise<void>): Promise<void> => {
        try {
            await run();
        } catch (caught) {
            throw happyAgentUserError(caught);
        }
    };

    // A failure action names the durable service message its card was
    // projected from, and only while that failure is still unresolved.
    const failedMessageOf = (entryId: string): string => {
        const entry = store
            .getState()
            .entries.find((candidate) => candidate.kind === "notice" && candidate.id === entryId);
        if (
            entry?.kind !== "notice" ||
            entry.variant !== "notice" ||
            entry.failure === undefined ||
            entry.source === undefined
        )
            throw new UserError(t().desktop.chat.failureGone);
        if (entry.failure.resolution !== undefined)
            throw new UserError(t().desktop.chat.failureHandled);
        return entry.source.messageId;
    };

    const sentImagesRemember = (
        messageId: string,
        images: readonly HappyAgentImageInput[],
    ): void => {
        const bytes = images.reduce((total, image) => total + image.data.length, 0);
        const next = new Map(sentImages);
        next.set(messageId, images);
        sentImageBytes += bytes;
        for (const [oldest, held] of next) {
            if (sentImageBytes <= SENT_IMAGE_BUDGET_BYTES || oldest === messageId) break;
            next.delete(oldest);
            sentImageBytes -= held.reduce((total, image) => total + image.data.length, 0);
        }
        sentImages = next;
    };

    const answerInputRun = (input: HappyAgentUserInputAnswers): Promise<void> =>
        rejecting(() => {
            if (requestSubmissions.get(input.requestId)?.status === "pending") return;
            requestSubmissions.set(input.requestId, {
                requestId: input.requestId,
                status: "pending",
                answers: input.answers,
            });
            commit();
            try {
                const mutationId = deps.connectActions.answerUserInput(sessionId, input.requestId, {
                    answers: input.answers,
                });
                requestMutationIds.set(mutationId, input.requestId);
                connectMutationTrack(mutationId);
            } catch (error) {
                requestSubmissions.set(input.requestId, {
                    requestId: input.requestId,
                    status: "failed",
                    answers: input.answers,
                    error: happyAgentUserError(error),
                });
                commit();
                throw error;
            }
            output({ type: "inputAnswered", sessionId, requestId: input.requestId });
        });

    const imageStep = (direction: 1 | -1): void => {
        if (openImageRef === undefined) return;
        const gallery = imageGalleryOf(store.getState().entries);
        if (gallery.length < 2) return;
        const current = openImageRef;
        const at = gallery.findIndex((image) => imageRefEqual(image.ref, current));
        if (at < 0) return;
        const next = gallery[(at + direction + gallery.length) % gallery.length];
        if (next === undefined) return;
        openImageRef = next.ref;
        commit();
    };

    const modelUpdateRun = (input: HappyAgentModelSelection): string[] => {
        const connected = transcriptSession;
        if (connected === undefined) throw new UserError(t().desktop.chat.notReady);
        const current = transcriptSelectionOf(connected);
        const next =
            deps.modelSelect?.(current, input) ??
            happyAgentSelectionModelUpdate(catalog, current, input);
        deps.selectionUsed?.(next);
        deps.providerPicked?.(next.providerId);
        deps.selectionPicked?.(next);
        const mutations = [
            deps.connectActions.switchModel(sessionId, {
                providerId: next.providerId,
                modelId: next.modelId,
            }),
        ];
        if (next.effort !== current.effort)
            mutations.push(deps.connectActions.setEffort(sessionId, next.effort));
        if (next.serviceTier !== current.serviceTier)
            mutations.push(deps.connectActions.setServiceTier(sessionId, next.serviceTier));
        for (const id of mutations) connectMutationTrack(id);
        return mutations;
    };

    /** One message on its way: a draft's words, pictures, files and what it forwards or answers, or a sticker. */
    const messageSendRun = (
        text: string,
        images?: readonly HappyAgentImageInput[],
        refused?: (error: UserError, carriedGone: boolean, code?: string) => void,
        files?: readonly HappyCloudFileBlock[],
        uploads?: readonly HappyCloudAttachmentFile[],
        carried?: ComposerCarriedMessage,
        first?: HappyAgentFirstSend,
        sticker?: HappyAgentSticker,
    ): Promise<void> =>
        rejecting(async () => {
            if (!arrived()) await arrivalWait();
            const pendingQuestion = store.getState().pendingUserInputs[0];
            const steered = runStatus === "running";
            const carries =
                carried === undefined
                    ? {}
                    : carried.kind === "messageForward"
                      ? { forwarding: carried.forwarding }
                      : { replying: carried.replying };
            const held =
                first !== undefined &&
                store.getState().entries.length === 0 &&
                pendingQuestion === undefined &&
                !steered;
            const failed = (error: unknown): never => {
                if (held) sendRelease();
                throw error;
            };
            const returned = held ? { returned: true as const } : {};
            const mutationId = deps.connectActions.sendMessage(
                sessionId,
                sticker
                    ? { text, sticker, ...carries }
                    : (images && images.length > 0) ||
                        (files && files.length > 0) ||
                        uploads?.length ||
                        carried !== undefined
                      ? {
                            text,
                            ...carries,
                            ...returned,
                            ...(uploads?.length ? { uploads } : {}),
                            content: [
                                { type: "text", text },
                                ...(images ?? []).map((image) => ({
                                    type: "image" as const,
                                    mediaType: image.mediaType,
                                    data: image.data,
                                })),
                                ...(files ?? []).map((file) => ({ ...file })),
                            ],
                        }
                      : held
                        ? { text, ...returned }
                        : text,
                (id) => {
                    // Before its row is in the transcript, which it is next.
                    if (held) sendHeld = true;
                    if (steered) steeringSendId = id;
                },
            );
            if (images && images.length > 0) sentImagesRemember(mutationId, images);
            sentMessageIds = new Set([...sentMessageIds, mutationId]);
            connectMutationTrack(mutationId);
            // A composer reply is always a real message, including its images
            // and attachment references. Only release the question after that
            // message is accepted, so the agent cannot resume before it exists.
            // Steering may already have settled the request in the meantime.
            if (pendingQuestion !== undefined)
                void deps.connectActions.sendAcceptanceWait(mutationId).then(
                    () => {
                        if (
                            !store
                                .getState()
                                .pendingUserInputs.some(
                                    (request) => request.requestId === pendingQuestion.requestId,
                                ) ||
                            requestSubmissions.get(pendingQuestion.requestId)?.status === "pending"
                        )
                            return;
                        // Failure belongs to the card's existing Retry action,
                        // not the composer: its message has already been sent.
                        // What the person ticked on the card goes with the
                        // reply; a question with nothing ticked points at it.
                        const ticked = requestSelections.get(pendingQuestion.requestId);
                        void answerInputRun({
                            requestId: pendingQuestion.requestId,
                            answers: Object.fromEntries(
                                pendingQuestion.questions.map((question) => {
                                    const selected = ticked?.[question.id] ?? [];
                                    return [
                                        question.id,
                                        selected.length > 0
                                            ? [...selected]
                                            : [
                                                  "Replied in chat. Read the user's message and attachments.",
                                              ],
                                    ];
                                }),
                            ),
                        }).catch(() => undefined);
                    },
                    () => undefined,
                );
            const accepted = held ? deps.connectActions.sendAcceptanceWait(mutationId) : undefined;
            void accepted?.catch(() => undefined);
            if (refused !== undefined && !held)
                void deps.connectActions.sendAcceptanceWait(mutationId).catch((error) => {
                    if (error instanceof MessageRefusedError)
                        refused(
                            happyAgentUserError(error),
                            error instanceof MessageCarriedGoneError,
                            error.code,
                        );
                });
            const queued = deps.connectActions.sendQueuedWait?.(mutationId);
            if (queued) await queued.catch(failed);
            first?.queued();
            if (accepted)
                await accepted.catch((error: unknown) => {
                    // A connection that ended keeps what it queued and sends it
                    // later; anything else came back.
                    if (queued === undefined || error instanceof MessageRefusedError) failed(error);
                });
            // In one call with the row's arrival, so no frame has both or neither.
            first?.taken();
            if (held) sendRelease();
            output({ type: "messageSent", sessionId, steered });
        });

    return {
        get: () => store.getState(),
        hasPendingMutations: pendingMutationActive,
        subscribe(listener) {
            listeners.add(listener);
            if (listeners.size === 1) start();
            return () => {
                listeners.delete(listener);
                if (listeners.size === 0) stop();
            };
        },
        messageForwarding: (messageId) =>
            deps.messageWho &&
            happyAgentMessageForwarding({
                agentId: sessionId,
                messageId,
                elements: transcriptElements ?? [],
                display: transcriptDisplay,
                who: deps.messageWho("forward"),
            }),
        messageReplying(messageId) {
            const who = deps.messageWho?.("reply");
            return (
                who &&
                happyAgentMessageReplying({
                    agentId: sessionId,
                    messageId,
                    elements: transcriptElements ?? [],
                    display: transcriptDisplay,
                    who: {
                        ...who,
                        // Another agent's message is under its name here, a task's too.
                        agent: (agentId) =>
                            agentId === sessionId
                                ? who.agent(agentId)
                                : {
                                      ...who.agent(agentId),
                                      name: senders.get(agentId)?.name ?? who.agent(agentId).name,
                                  },
                    },
                })
            );
        },
        deliveryAction: (id, action) => deps.connectActions.deliveryAction?.(sessionId, id, action),
        sessionRetry() {
            if (!active || status !== "error") return;
            stop();
            status = "loading";
            error = undefined;
            start();
            commit();
        },
        historyFollowingSet(following) {
            readerFollowing = following;
            transcriptConnection?.followingSet?.(following);
        },
        historyLoadMore() {
            const token = transcriptSession?.loadMoreToken;
            if (token === undefined || transcriptSession?.loadingMore === true) return;
            transcriptConnection?.loadMore(token);
        },
        historyMessageReveal(messageId) {
            const read = transcriptConnection?.messageWindowRead;
            return read === undefined
                ? Promise.resolve("missing" as const)
                : read.call(transcriptConnection, messageId);
        },
        historyGapFill() {
            transcriptConnection?.gapFill?.();
        },
        reactionFailureDismiss() {
            const failure = store.getState().reactionFailure;
            if (failure === undefined) return;
            reactionFailureDismissed = failure.key;
            commit();
        },
        messageReactionSet(messageId, emoji, on) {
            transcriptConnection?.reactionSet?.(messageId, emoji, on);
        },
        voiceMessageSendConfirmed: (text, permissionMode) =>
            rejecting(async () => {
                const current = store.getState();
                if (current.session.type !== "ready")
                    throw new Error("The conversation is not ready.");
                if (
                    current.pendingUserInputs.length > 0 ||
                    current.session.value.pendingUserInputs.length > 0
                )
                    throw new Error(
                        "Answer the pending question yourself before sending a voice draft.",
                    );
                if (current.session.value.permissionMode !== permissionMode)
                    throw new Error("The access mode changed. Review the message again.");
                const steered = runStatus === "running";
                await deps.connectActions.sendMessageConfirmed(sessionId, text, (id) => {
                    if (steered) steeringSendId = id;
                });
                output({ type: "messageSent", sessionId, steered });
            }),
        messageSend: messageSendRun,
        stickerSend(sticker, reply) {
            if (stickerFailure !== undefined) {
                stickerFailure = undefined;
                commit();
            }
            const refused = (error: UserError, _carriedGone: boolean, code?: string) => {
                // Without a code it was refused for the message it answers, which says so itself.
                stickerFailure =
                    reply !== undefined && code === undefined
                        ? error.message
                        : stickerRefusalMessage(code);
                if (code === "sticker_not_found") deps.stickerGone?.();
                commit();
            };
            return messageSendRun(
                "",
                undefined,
                refused,
                undefined,
                undefined,
                reply,
                undefined,
                sticker,
            );
        },
        stickerFailureDismiss() {
            if (stickerFailure === undefined) return;
            stickerFailure = undefined;
            commit();
        },
        slashCommandInvoke: (command, argumentsValue) =>
            rejecting(() => {
                // A skill is not a command the daemon runs on its own: it is a
                // document the model has to read before it acts. So invoking one
                // sends an ordinary user message that carries an explicit request
                // for the `read_skill` tool. Happy Agent runs that tool before
                // inference, records the call and its result in the transcript, and
                // the model continues with the instructions loaded. The message text
                // is the command as the reader typed it, so the transcript shows the
                // invocation and the model reads the ask beside the loaded document.
                const name = command.name;
                if (command.kind === "skill") {
                    const steered = runStatus === "running";
                    const text =
                        argumentsValue === undefined || argumentsValue.trim().length === 0
                            ? `/${name}`
                            : `/${name} ${argumentsValue}`;
                    connectMutationTrack(
                        deps.connectActions.sendMessage(
                            sessionId,
                            {
                                text,
                                content: [
                                    { type: "text", text },
                                    {
                                        type: "tool_call_request",
                                        name: "read_skill",
                                        arguments: { name },
                                    },
                                ],
                            },
                            (id) => {
                                if (steered) steeringSendId = id;
                            },
                        ),
                    );
                    output({ type: "messageSent", sessionId, steered });
                    return;
                }
                connectMutationTrack(
                    deps.connectActions.invokeSlashCommand(sessionId, name, argumentsValue),
                );
            }),
        draftSet: (draft, updatedAt, origin) =>
            rejecting(() => {
                connectMutationTrack(
                    deps.connectActions.setDraft(sessionId, { draft, updatedAt, origin }),
                );
            }),
        draftAppendConfirmed: (text, updatedAt) =>
            rejecting(() => deps.connectActions.draftAppendConfirmed(sessionId, text, updatedAt)),
        runAbort: () =>
            rejecting(() => {
                connectMutationTrack(deps.connectActions.stopRun(sessionId));
                output({ type: "runAborted", sessionId });
            }),
        subagentsAbort: () =>
            rejecting(() => {
                connectMutationTrack(deps.connectActions.stopSubagents(sessionId));
                output({ type: "subagentsAborted", sessionId });
            }),
        answerInput: answerInputRun,
        requestSelectionUpdate(requestId, answers) {
            requestSelections.set(requestId, answers);
            commit();
        },
        modelUpdate(input) {
            if (transcriptSession !== undefined) modelUpdateRun(input);
        },
        async modelChange(input) {
            try {
                if (!arrived()) await arrivalWait();
                await Promise.all(
                    modelUpdateRun(input).map((id) => deps.connectActions.sessionModeSaveWait(id)),
                );
            } catch (error) {
                throw happyAgentUserError(error);
            }
        },
        effortUpdate(effort) {
            if (transcriptSession !== undefined) {
                const next = happyAgentSelectionEffortUpdate(
                    transcriptSelectionOf(transcriptSession),
                    effort,
                );
                deps.selectionUsed?.(next);
                deps.selectionPicked?.(next);
            }
            connectMutationTrack(deps.connectActions.setEffort(sessionId, effort));
        },
        permissionModeUpdate(permissionMode) {
            connectMutationTrack(deps.connectActions.setPermissionMode(sessionId, permissionMode));
        },
        serviceTierUpdate(serviceTier) {
            if (transcriptSession !== undefined)
                deps.selectionUsed?.(
                    happyAgentSelectionServiceTierUpdate(
                        transcriptSelectionOf(transcriptSession),
                        serviceTier,
                    ),
                );
            connectMutationTrack(deps.connectActions.setServiceTier(sessionId, serviceTier));
        },
        compact: () =>
            rejecting(() => {
                connectMutationTrack(deps.connectActions.compactSession(sessionId));
            }),
        failureRetry: (entryId) =>
            rejecting(() => {
                const messageId = failedMessageOf(entryId);
                connectMutationTrack(deps.connectActions.retryFailedTurn(sessionId, messageId));
            }),
        failureSwitch: (entryId, target) =>
            rejecting(() => {
                const messageId = failedMessageOf(entryId);
                connectMutationTrack(
                    deps.connectActions.switchAndContinue(sessionId, messageId, {
                        providerId: target.providerId,
                        modelId: target.modelId,
                    }),
                );
            }),
        backgroundProcessStop: (processId) =>
            rejecting(() => {
                connectMutationTrack(
                    deps.connectActions.stopBackgroundProcess(sessionId, processId),
                );
            }),
        usageGet() {
            const usage = transcriptSession?.usage;
            return usage === undefined
                ? Promise.reject(new UserError(t().desktop.chat.usageUnavailable))
                : Promise.resolve(transcriptUsageProject(usage, catalog));
        },
        activityPanelToggle() {
            activityPanelOpen = !activityPanelOpen;
            commit();
        },
        activityPanelShow() {
            if (activityPanelOpen) return;
            activityPanelOpen = true;
            commit();
        },
        activityPanelClose() {
            if (!activityPanelOpen) return;
            activityPanelOpen = false;
            commit();
        },
        imageOpen(messageId, attachmentId) {
            const ref = { kind: "attachment", messageId, attachmentId } as const;
            if (openImageProject(store.getState().entries, ref) === undefined) return;
            openImageRef = ref;
            commit();
        },
        toolImageOpen(entryId, index) {
            const ref = { kind: "toolMedia", entryId, index } as const;
            if (openImageProject(store.getState().entries, ref) === undefined) return;
            openImageRef = ref;
            commit();
        },
        imageNext() {
            imageStep(1);
        },
        imagePrevious() {
            imageStep(-1);
        },
        imageClose() {
            if (openImageRef === undefined) return;
            openImageRef = undefined;
            commit();
        },
        reasoningToggle() {
            showReasoning = !showReasoning;
            commit();
        },
        turnTracesFold() {
            // The tail-follow cache does not include older turns loaded later.
            const finished = new Set(
                (transcriptElements ?? []).flatMap((element) =>
                    element.kind === "group_end" ? [element.groupId] : [],
                ),
            );
            const opened = new Set([...openedTurnIds].filter((id) => !finished.has(id)));
            if (opened.size === openedTurnIds.size && settlingTurnIds.size === 0) return;
            openedTurnIds = opened;
            settlingTurnIds = new Set();
            turnsOpenPublish();
            commit();
        },
        messageExpandedSet(messageId, expanded) {
            if (expandedMessageIds.has(messageId) === expanded) return;
            const next = new Set(expandedMessageIds);
            if (expanded) next.add(messageId);
            else next.delete(messageId);
            expandedMessageIds = next;
            commit();
        },
        messageFinishedTurn(messageId) {
            const elements = transcriptElements ?? [];
            const turnId = elements.find(
                (element) => "messageId" in element && element.messageId === messageId,
            )?.groupId;
            return elements.some(
                (element) => element.kind === "group_end" && element.groupId === turnId,
            )
                ? turnId
                : undefined;
        },
        turnTraceToggle(turnId) {
            if (expandedTurnIds.has(turnId)) {
                const opened = new Set(openedTurnIds);
                const settling = new Set(settlingTurnIds);
                opened.delete(turnId);
                settling.delete(turnId);
                openedTurnIds = opened;
                settlingTurnIds = settling;
            } else openedTurnIds = new Set([...openedTurnIds, turnId]);
            turnsOpenPublish();
            commit();
        },
        turnTracesSeen(viewer, turnIds) {
            traceViewers.set(viewer, { turnIds, epoch: settleEpoch });
            if (settlingTurnIds.size === 0) return;
            const seen = new Set<string>();
            /* The oldest settling every live view has reported since. */
            let heard = settleEpoch;
            for (const [other, report] of traceViewers) {
                if (!other.live()) {
                    traceViewers.delete(other);
                    continue;
                }
                heard = Math.min(heard, report.epoch);
                for (const id of report.turnIds) seen.add(id);
            }
            let settling: Set<string> | undefined;
            for (const id of settlingTurnIds)
                if (!seen.has(id) && (settledAt.get(id) ?? 0) <= heard)
                    (settling ??= new Set(settlingTurnIds)).delete(id);
            if (!settling) return;
            settlingTurnIds = settling;
            turnsOpenPublish();
            commit();
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            stop();
            unsubscribeMutationRejections();
            unsubscribeCatalog?.();
            unsubscribeTranscriptDisplay?.();
            unsubscribeLinks?.();
            unsubscribeSenders?.();
            storeUnsubscribe();
            listeners.clear();
            pendingMutationIds.clear();
            pendingMutationOrder.length = 0;
            sentImages = new Map();
            sentMessageIds = new Set();
            sentImageBytes = 0;
            conversationCache.context = undefined;
            conversationCache.elements = undefined;
            conversationCache.entries = undefined;
            conversationCache.groups = new Map();
            requestSubmissions.clear();
            requestMutationIds.clear();
            requestSelections.clear();
        },
    };
}
