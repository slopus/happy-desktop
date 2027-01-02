import { happyMessagingEmbedEntries } from "../messaging/messagingForward.js";
import type { HappyMessagingQuoted } from "../messaging/messagingTypes.js";
import { happyAgentToolForwardOf } from "./happyAgentToolForward.js";
import type {
    ChatElement,
    ToolPresentation,
    UserMessageFile,
    UserMessageImage,
} from "../happyAgentConnection/index.js";
import type { ConversationAuthor } from "../conversation/conversationAuthor.js";
import {
    entryAgentOwned,
    entryTraceWith,
    noticeInformational,
    type ConversationActivityPresentation,
    type ConversationAgentIdentity,
    type ConversationAttachment,
    type ConversationEntry,
    type ConversationJson,
    type ConversationMessageProjection,
    type ConversationRequestEntry,
    type ConversationToolBrief,
    type ConversationToolCall,
} from "../conversation/conversationEntry.js";
import { inlineImageSize } from "../conversation/inlineImageSize.js";
import { happyAgentArtifactTypeProject } from "../artifacts/artifactProject.js";
import type { HappyAgentArtifactId } from "../artifacts/artifactTypes.js";
import type { AgentTurnTraceSummary } from "../types.js";
import { happyAgentInboundMessageOmit } from "./happyAgentInboundMessageProject.js";
import { happyAgentStreamingMarkdownTrim } from "./happyAgentStreamingMarkdown.js";
import {
    happyAgentDelegatedChildrenByRow,
    happyAgentDelegationEntryProject,
    type PlaceableSubagent,
} from "./happyAgentDelegationProject.js";
import type {
    HappyAgentImageInput,
    HappyAgentAnsweredUserInput,
    SubagentSummary,
    HappyAgentUserInputRequest,
} from "./happyAgentTypes.js";
import { agentAuthor, happyAgentOwnerAuthor } from "./happyAgentConversationAuthors.js";
import { happyAgentCompactionSubject } from "./happyAgentTokenFormat.js";
import { happyAgentConfigurationChanges } from "./happyAgentConfigurationChanges.js";
import { happyAgentFailureProject } from "./happyAgentFailureProject.js";
import { happyAgentPermissionModeRead } from "./happyAgentSupport.js";
import { happyAgentGenUiConfirmationText } from "./happyAgentGenUiActionResult.js";

import type { HappyAgentModel, HappyAgentModelProvider } from "./happyAgentTypes.js";
import { t } from "happy-desktop-i18n";

type HappyAgentProfile = NonNullable<Extract<ChatElement, { kind: "user_message" }>["profile"]>;

/**
 * What one turn's rows were projected from, so the next projection can tell
 * whether they still stand.
 *
 * The transcript is rebuilt from the whole element list on every update the
 * daemon sends, and during a run that is once per streamed fragment. Rebuilding
 * the settled turns above the live one produced identical rows out of identical
 * rows, and then cost the reader a deep comparison of every tool call, every
 * argument tree, and every diff line to discover that nothing had moved. A turn
 * whose elements are the same objects at the same place in the transcript keeps
 * the rows it already has, and the work of an update falls to the turn that
 * actually changed.
 */
const agentAuthors = new WeakMap<ConversationAgentIdentity, ConversationAuthor>();

/**
 * The conversation's own agent as its messages are signed: Happy, or the
 * agent as its row names it. It keeps the one agent identity id either way,
 * which a turn's trace and grouping key on.
 */
export function happyAgentConversationAgentAuthor(
    identity: ConversationAgentIdentity | undefined,
): ConversationAuthor {
    if (identity === undefined) return agentAuthor;
    const held = agentAuthors.get(identity);
    if (held) return held;
    const author: ConversationAuthor = {
        id: agentAuthor.id,
        displayName: identity.name,
        username: identity.name,
        kind: "agent",
        ...(identity.face.kind === "image"
            ? {
                  imageUrl: identity.face.url,
                  ...(identity.face.tile === undefined ? {} : { imageTile: identity.face.tile }),
              }
            : { placeholderSeed: identity.face.seed }),
    };
    agentAuthors.set(identity, author);
    return author;
}

/** The tool an automaton's root agent replies to people with; its `text` argument is the reply. */
export const HAPPY_AGENT_AUTOMATON_REPLY_TOOL = "automaton_reply";
/**
 * The root-only tool an automaton's agent keeps its log with, `{ text }`: a
 * line of what is happening, shown in the automaton's log and never in its chat.
 */
export const HAPPY_AGENT_AUTOMATON_LOG_TOOL = "automaton_log";
/**
 * The tool any agent shows a Gen UI card or form with. An automaton's root
 * agent asks people through its forms, so its chat shows these calls as a
 * normal chat does.
 */
export const HAPPY_AGENT_GEN_UI_TOOL = "gen_ui";

/**
 * How much of a transcript a conversation shows. `full` is everything.
 * `automatonReplies` is an automaton's root agent's conversation as people
 * read it: their own messages, each `automaton_reply` call as the agent's
 * message in its words, and each `gen_ui` call as the card or form it shows;
 * its other text, thinking, tool calls, results, and run rows are left out. It is the same conversation either way, read and
 * written through the same routes.
 */
export type HappyAgentTranscriptDisplay = "full" | "automatonReplies";

interface ConversationGroupCache {
    /** Exactly the elements these rows were projected from, by reference. */
    readonly elements: readonly ChatElement[];
    /** Where the turn began, since a row's sequence is its place in the whole. */
    readonly startIndex: number;
    readonly entries: readonly ConversationEntry[];
}

/**
 * Everything a projection depends on besides the elements themselves. All of it
 * is small and changes rarely, so one comparison of these decides whether any
 * cached turn may be reused at all — no turn has to track them itself.
 */
interface ConversationContext {
    readonly models?: readonly HappyAgentModel[];
    readonly providers?: readonly HappyAgentModelProvider[];
    readonly sessionId: string;
    readonly display: HappyAgentTranscriptDisplay;
    readonly agent?: ConversationAgentIdentity;
    readonly showReasoning: boolean;
    readonly ephemeral: readonly ConversationEntry[];
    readonly pendingUserInputs: readonly HappyAgentUserInputRequest[];
    readonly answeredUserInputs: readonly HappyAgentAnsweredUserInput[];
    readonly expandedGroupIds: ReadonlySet<string>;
    readonly settlingGroupIds?: ReadonlySet<string>;
    readonly subagents: readonly SubagentSummary[];
    readonly sentImages?: HappyAgentConversationInput["sentImages"];
    readonly agentIdentities?: HappyAgentConversationInput["agentIdentities"];
    readonly links?: boolean;
}

/**
 * One conversation's projection memory. It holds only what the last projection
 * produced, so dropping it costs a rebuild and never correctness.
 */
export interface HappyAgentConversationCache {
    context?: ConversationContext;
    elements?: readonly ChatElement[];
    entries?: readonly ConversationEntry[];
    groups: Map<number, ConversationGroupCache>;
}

/** Creates the projection memory owned by one conversation. */
export function happyAgentConversationCacheCreate(): HappyAgentConversationCache {
    return { groups: new Map() };
}

export interface HappyAgentConversationInput {
    /** Messages submitted by this store, independent of daemon acceptance. */
    readonly sentMessageIds?: ReadonlySet<string>;
    readonly models?: readonly HappyAgentModel[];
    /** The catalog's accounts, which name the one a failure or a configuration change switched to. */
    readonly providers?: readonly HappyAgentModelProvider[];
    readonly elements: readonly ChatElement[];
    readonly sessionId: string;
    /** How much of the transcript is shown; `full` when absent. */
    readonly display?: HappyAgentTranscriptDisplay;
    /**
     * Who the conversation's own agent is, as its row names it, when it is
     * named for itself: an automaton's root agent by the automaton's name and
     * face. Absent, it is Happy. Compared by identity.
     */
    readonly agent?: ConversationAgentIdentity;
    readonly showReasoning: boolean;
    readonly ephemeral: readonly ConversationEntry[];
    readonly pendingUserInputs: readonly HappyAgentUserInputRequest[];
    readonly answeredUserInputs: readonly HappyAgentAnsweredUserInput[];
    readonly expandedGroupIds: ReadonlySet<string>;
    /**
     * Of those, the ones open only because the reader watched them finish.
     * Their rows keep the shape they had while the turn ran.
     */
    readonly settlingGroupIds?: ReadonlySet<string>;
    /** Whether links are drawn (the `links` feature flag); off, a call that shows one is an ordinary call. */
    readonly links?: boolean;
    /** Children delegated from this session, matched to the call that spawned each. */
    readonly subagents: readonly SubagentSummary[];
    /**
     * The agents that sent messages into this transcript, by agent id, as the
     * rest of the window names and pictures them. An agent missing here is
     * shown by its id. Compared by identity, so the owner keeps one map while
     * nothing in it changed.
     */
    readonly agentIdentities?: ReadonlyMap<string, ConversationAgentIdentity>;
    /**
     * Images this window sent, by message identity. A message is shown from the
     * prediction made when it was submitted, and that prediction is text alone,
     * so what was attached to it is known only to the sender until the whole
     * transcript is read again. These fill that gap and supply the dimensions
     * when the server echoes a reference without the bytes.
     */
    readonly sentImages?: ReadonlyMap<
        string,
        readonly { readonly mediaType: string; readonly data: string }[]
    >;
    /**
     * Projection memory from the last call, owned by the conversation. Omitting
     * it projects everything from scratch, which is what a one-off caller — a
     * blueprint page, a test — wants.
     */
    readonly cache?: HappyAgentConversationCache;
}

/** Current human profile carried by one attributed Happy Agent message. */
function profileAuthor(
    profile: HappyAgentProfile | undefined,
    identity: string | null,
): ConversationAuthor {
    if (!profile)
        return identity === null
            ? happyAgentOwnerAuthor
            : { ...happyAgentOwnerAuthor, id: identity };
    const id = identity ?? happyAgentOwnerAuthor.id;
    const cached = profileAuthors.get(profile);
    if (cached?.id === id) return cached;
    const author: ConversationAuthor = {
        id,
        userId: profile.id,
        displayName: profile.name,
        username: profile.name,
        kind: "human",
        ...(profile.avatar === null
            ? {}
            : {
                  avatar: { thumbhash: profile.avatar.thumbhash },
                  imageUrl: profile.avatar.url,
              }),
    };
    profileAuthors.set(profile, author);
    return author;
}

/** One minimal profile object gives every occurrence the same author identity. */
const profileAuthors = new WeakMap<HappyAgentProfile, ConversationAuthor>();

/**
 * Projects Happy Agent's flat application transcript into Happy's shared
 * conversation rows. The element order is already authoritative; this pass only
 * changes presentation vocabulary and assigns matching sequence keys. A question
 * takes the place of the call that asked it, waiting or answered; one whose call
 * has no row yet is appended at the end until that row arrives.
 */
export function happyAgentConversationProject(
    given: HappyAgentConversationInput,
): readonly ConversationEntry[] {
    const display = given.display ?? "full";
    // An automaton's replies are projected from the elements they keep: the
    // person's messages, each reply as the agent's text, and its Gen UI cards
    // and forms. It asks through those forms; question calls are not kept.
    const input: HappyAgentConversationInput =
        display === "automatonReplies"
            ? {
                  ...given,
                  elements: automatonReplyElements(given.elements),
                  pendingUserInputs: NO_USER_INPUTS,
                  answeredUserInputs: NO_ANSWERED_USER_INPUTS,
              }
            : given;
    const cache = input.cache;
    const context: ConversationContext = {
        ...(input.models === undefined ? {} : { models: input.models }),
        ...(input.providers === undefined ? {} : { providers: input.providers }),
        sessionId: input.sessionId,
        display,
        ...(input.agent === undefined ? {} : { agent: input.agent }),
        showReasoning: input.showReasoning,
        ephemeral: input.ephemeral,
        pendingUserInputs: input.pendingUserInputs,
        answeredUserInputs: input.answeredUserInputs,
        expandedGroupIds: input.expandedGroupIds,
        ...(input.settlingGroupIds === undefined
            ? {}
            : { settlingGroupIds: input.settlingGroupIds }),
        subagents: input.subagents,
        ...(input.sentImages === undefined ? {} : { sentImages: input.sentImages }),
        ...(input.agentIdentities === undefined ? {} : { agentIdentities: input.agentIdentities }),
        ...(input.links === undefined ? {} : { links: input.links }),
    };
    const contextStands =
        cache?.context !== undefined && conversationContextEqual(cache.context, context);
    // Nothing about this conversation moved: the elements are the same array and
    // everything projected alongside them is unchanged. This is every update
    // that is not transcript content — an activity tick, a background process,
    // a context measurement — and it costs one comparison.
    if (contextStands && cache?.entries !== undefined && cache.elements === input.elements)
        return cache.entries;

    const entries: ConversationEntry[] = [];
    // Keyed by the call that asked each question, which is the row it takes.
    const userInputs = new Map<string, ProjectableUserInput>();
    for (const request of input.pendingUserInputs)
        userInputs.set(request.toolCallId, { state: "pending", request });
    // The resolved inbox record is authoritative across the brief interval in
    // which a session snapshot can still carry the same request as pending.
    for (const request of input.answeredUserInputs)
        userInputs.set(request.toolCallId, { state: "answered", request });
    const { starts, omittedInboundMessageIds } = turnStartsOf(input.elements, input);
    // A session with no children has no row to place one on, so the whole
    // placement pass — and the scan of every element that feeds it — is skipped.
    const delegatedChildByRow =
        input.subagents.length === 0
            ? NO_DELEGATED_CHILDREN
            : happyAgentDelegatedChildrenByRow({
                  parentSessionId: input.sessionId,
                  parentToolCalls: input.elements.flatMap((element) =>
                      element.kind === "tool_call"
                          ? [{ rowId: element.id, toolCallId: element.toolCallId }]
                          : [],
                  ),
                  subagents: input.subagents,
              });

    /* Keyed by position rather than by group id, because a turn's rows depend on
       where the turn sits: its sequence numbers are its place in the finished
       transcript. A turn that keeps its place keeps its key. */
    const groups = new Map<number, ConversationGroupCache>();
    /* Every turn opens its own author line: that line is where its traces
       control lives from the start, so the control never has to bring a
       header in when it ends. */
    for (let group = 0; group < starts.length; group += 1) {
        const start = starts[group]!;
        const end = starts[group + 1] ?? input.elements.length;
        const startIndex = entries.length;
        const cached = contextStands ? cache?.groups.get(group) : undefined;
        if (
            cached !== undefined &&
            cached.startIndex === startIndex &&
            sameElements(cached.elements, input.elements, start, end)
        ) {
            for (const entry of cached.entries) entries.push(entry);
            groups.set(group, cached);
            continue;
        }
        const elements = input.elements.slice(start, end);
        const turn = happyAgentConnectGroupProject(
            turnStandaloneSettled(elements),
            input,
            userInputs,
            omittedInboundMessageIds,
            delegatedChildByRow,
        );
        const projected = replyOpened(turn);
        // A row's sequence is its place in the finished transcript, so it is
        // assigned here rather than in one pass at the end: a turn whose rows
        // are kept must keep the sequence it was projected with too.
        const sequenced = projected.map((entry, index) => resequence(entry, startIndex + index));
        for (const entry of sequenced) entries.push(entry);
        groups.set(group, {
            elements,
            startIndex,
            entries: sequenced,
        });
    }

    for (const entry of input.ephemeral) entries.push(resequence(entry, entries.length));
    // A connector may report a question before its tool row arrives. Keep that
    // request visible once until the chronological row can take its place.
    const projectedRowIds = new Set(
        entries.flatMap((entry) => (entry.kind === "request" ? [entry.id] : [])),
    );
    for (const request of input.pendingUserInputs) {
        // An answered record settles the same question in place, so a session
        // snapshot still calling it pending adds nothing here.
        if (userInputs.get(request.toolCallId)?.state !== "pending") continue;
        if (projectedRowIds.has(userInputRowId(request.toolCallId))) continue;
        entries.push(
            resequence(userInputRequestProject({ state: "pending", request }, ""), entries.length),
        );
    }
    if (cache) {
        cache.context = context;
        cache.elements = input.elements;
        cache.entries = entries;
        cache.groups = groups;
    }
    return entries;
}

const NO_DELEGATED_CHILDREN: ReadonlyMap<string, PlaceableSubagent> = new Map();
const NO_USER_INPUTS: readonly HappyAgentUserInputRequest[] = [];
const NO_ANSWERED_USER_INPUTS: readonly HappyAgentAnsweredUserInput[] = [];

/* Kept by identity, so an unchanged transcript projects from the same array
   and the same reply elements, and its cached turns are reused. */
const automatonReplyTranscripts = new WeakMap<readonly ChatElement[], readonly ChatElement[]>();
const automatonReplies = new WeakMap<
    Extract<ChatElement, { kind: "tool_call" }>,
    readonly Extract<ChatElement, { kind: "agent_text" }>[]
>();

/**
 * A reply's paragraphs, each drawn as a bubble of its own: split at blank
 * lines, never inside a fenced code block.
 */
function automatonReplyParagraphs(text: string): readonly string[] {
    const paragraphs: string[] = [];
    let current: string[] = [];
    let fenced = false;
    for (const line of text.split("\n")) {
        if (/^\s*(```|~~~)/u.test(line)) fenced = !fenced;
        if (!fenced && line.trim() === "") {
            if (current.length > 0) paragraphs.push(current.join("\n"));
            current = [];
            continue;
        }
        current.push(line);
    }
    if (current.length > 0) paragraphs.push(current.join("\n"));
    return paragraphs;
}

/** One `automaton_reply` call as the agent's text, a paragraph to each; none while it says nothing yet. */
function automatonReplyOf(
    call: Extract<ChatElement, { kind: "tool_call" }>,
): readonly Extract<ChatElement, { kind: "agent_text" }>[] {
    const held = automatonReplies.get(call);
    if (held !== undefined) return held;
    const text =
        typeof call.arguments === "object" && call.arguments !== null
            ? (call.arguments as { readonly text?: unknown }).text
            : undefined;
    // A refused reply never reached anyone.
    const paragraphs =
        typeof text === "string" && call.status !== "failed" ? automatonReplyParagraphs(text) : [];
    const reply = paragraphs.map((paragraph, index) => ({
        kind: "agent_text" as const,
        id: index === 0 ? call.id : `${call.id}:${String(index)}`,
        groupId: call.groupId,
        runId: call.runId,
        createdAt: call.createdAt,
        // The message people react to, pin, link to, and forward is the one holding the call.
        messageId: call.messageId ?? call.toolCallId,
        text: paragraph,
        // Only the last paragraph can still be growing.
        complete: call.argumentsComplete || index < paragraphs.length - 1,
    }));
    automatonReplies.set(call, reply);
    return reply;
}

/** The elements an automaton's replies are shown from; see `HappyAgentTranscriptDisplay`. */
function automatonReplyElements(elements: readonly ChatElement[]): readonly ChatElement[] {
    const held = automatonReplyTranscripts.get(elements);
    if (held !== undefined) return held;
    const kept = elements.flatMap((element): readonly ChatElement[] => {
        // A message another agent put in the user slot is the agent's work, not a person's.
        if (element.kind === "user_message")
            return element.senderAgent === undefined ? [element] : [];
        if (element.kind !== "tool_call") return [];
        if (element.name === HAPPY_AGENT_GEN_UI_TOOL) return [element];
        if (element.name !== HAPPY_AGENT_AUTOMATON_REPLY_TOOL) return [];
        return automatonReplyOf(element);
    });
    automatonReplyTranscripts.set(elements, kept);
    return kept;
}

/** One line of an automaton's log: what its root agent wrote with `automaton_log`. */
export interface HappyAgentAutomatonLogLine {
    /** The call's id, stable while its text streams in and after. */
    readonly id: string;
    readonly text: string;
    /** When the call was made, in milliseconds. */
    readonly at: number;
}

const automatonLogLines = new WeakMap<
    Extract<ChatElement, { kind: "tool_call" }>,
    HappyAgentAutomatonLogLine | null
>();

/** One `automaton_log` call as its line; none while it says nothing yet, or when it was refused. */
function automatonLogLineOf(
    call: Extract<ChatElement, { kind: "tool_call" }>,
): HappyAgentAutomatonLogLine | null {
    const held = automatonLogLines.get(call);
    if (held !== undefined) return held;
    const text =
        typeof call.arguments === "object" && call.arguments !== null
            ? (call.arguments as { readonly text?: unknown }).text
            : undefined;
    const line =
        typeof text === "string" && text.trim() !== "" && call.status !== "failed"
            ? { id: call.toolCallId, text, at: call.createdAt }
            : null;
    automatonLogLines.set(call, line);
    return line;
}

/**
 * An automaton's log, oldest first: the text of each `automaton_log` call in
 * its root agent's transcript, the same transcript its chat is shown from. A
 * line keeps its object while its call is unchanged, and the log keeps
 * `previous` while every line does.
 */
export function happyAgentAutomatonLog(
    elements: readonly ChatElement[],
    previous: readonly HappyAgentAutomatonLogLine[],
): readonly HappyAgentAutomatonLogLine[] {
    const lines: HappyAgentAutomatonLogLine[] = [];
    for (const element of elements) {
        if (element.kind !== "tool_call" || element.name !== HAPPY_AGENT_AUTOMATON_LOG_TOOL)
            continue;
        const line = automatonLogLineOf(element);
        if (line !== null) lines.push(line);
    }
    return lines.length === previous.length &&
        lines.every((line, index) => line === previous[index])
        ? previous
        : lines;
}

/** Whether a cached turn's rows came from exactly these elements. */
function sameElements(
    cached: readonly ChatElement[],
    elements: readonly ChatElement[],
    start: number,
    end: number,
): boolean {
    if (cached.length !== end - start) return false;
    for (let index = 0; index < cached.length; index += 1)
        if (cached[index] !== elements[start + index]) return false;
    return true;
}

/**
 * Whether everything a projection reads besides the elements is unchanged.
 *
 * All of it is small — a handful of questions, the children this session
 * spawned, the turns the reader has opened — so it is compared in full rather
 * than tracked. Anything here changing rebuilds the transcript once, which is
 * exactly the moment a rebuild is warranted.
 */
/**
 * The name and face a sending agent is shown with: what the window knows the
 * agent as, else the description this session gave a child it delegated to,
 * else nothing, which leaves the row to show the agent's id.
 */
function senderOf(
    input: HappyAgentConversationInput,
    agentId: string,
): { readonly agentName?: string; readonly agentFace?: ConversationAgentIdentity["face"] } {
    const known = input.agentIdentities?.get(agentId);
    if (known !== undefined) return { agentName: known.name, agentFace: known.face };
    const description = input.subagents.find((child) => child.id === agentId)?.description;
    return description === undefined ? {} : { agentName: description };
}

const NO_GROUP_IDS: ReadonlySet<string> = new Set();

function conversationContextEqual(left: ConversationContext, right: ConversationContext): boolean {
    return (
        left.sessionId === right.sessionId &&
        left.display === right.display &&
        left.agent === right.agent &&
        left.models === right.models &&
        left.providers === right.providers &&
        left.showReasoning === right.showReasoning &&
        left.sentImages === right.sentImages &&
        left.agentIdentities === right.agentIdentities &&
        left.links === right.links &&
        listEqual(left.ephemeral, right.ephemeral, referenceEqual) &&
        setEqual(left.expandedGroupIds, right.expandedGroupIds) &&
        setEqual(left.settlingGroupIds ?? NO_GROUP_IDS, right.settlingGroupIds ?? NO_GROUP_IDS) &&
        listEqual(left.pendingUserInputs, right.pendingUserInputs, userInputRequestEqual) &&
        listEqual(left.answeredUserInputs, right.answeredUserInputs, answeredUserInputEqual) &&
        listEqual(left.subagents, right.subagents, subagentEqual)
    );
}

function referenceEqual<T>(left: T, right: T): boolean {
    return left === right;
}

function setEqual(left: ReadonlySet<string>, right: ReadonlySet<string>): boolean {
    if (left === right) return true;
    if (left.size !== right.size) return false;
    for (const value of left) if (!right.has(value)) return false;
    return true;
}

function listEqual<T>(
    left: readonly T[],
    right: readonly T[],
    equal: (left: T, right: T) => boolean,
): boolean {
    if (left === right) return true;
    if (left.length !== right.length) return false;
    for (let index = 0; index < left.length; index += 1)
        if (!equal(left[index]!, right[index]!)) return false;
    return true;
}

function userInputRequestEqual(
    left: HappyAgentUserInputRequest,
    right: HappyAgentUserInputRequest,
): boolean {
    return (
        left === right ||
        (left.requestId === right.requestId &&
            left.toolCallId === right.toolCallId &&
            left.context === right.context &&
            listEqual(left.questions, right.questions, requestQuestionEqual))
    );
}

function answeredUserInputEqual(
    left: HappyAgentAnsweredUserInput,
    right: HappyAgentAnsweredUserInput,
): boolean {
    if (left === right) return true;
    return (
        left.requestId === right.requestId &&
        left.toolCallId === right.toolCallId &&
        left.context === right.context &&
        left.createdAt === right.createdAt &&
        left.resolvedAt === right.resolvedAt &&
        left.answers === right.answers &&
        listEqual(left.questions, right.questions, requestQuestionEqual)
    );
}

function requestQuestionEqual(
    left: HappyAgentUserInputRequest["questions"][number],
    right: HappyAgentUserInputRequest["questions"][number],
): boolean {
    return (
        left === right ||
        (left.id === right.id &&
            left.header === right.header &&
            left.question === right.question &&
            left.multiSelect === right.multiSelect &&
            left.required === right.required &&
            left.options === right.options)
    );
}

/** The fields a delegated row is drawn from; see `happyAgentDelegationEntryProject`. */
function subagentEqual(left: SubagentSummary, right: SubagentSummary): boolean {
    if (left === right) return true;
    return (
        left.id === right.id &&
        left.parentSessionId === right.parentSessionId &&
        left.parentToolCallId === right.parentToolCallId &&
        left.description === right.description &&
        left.taskName === right.taskName &&
        left.modelId === right.modelId &&
        left.status === right.status &&
        left.createdAt === right.createdAt &&
        left.activeSince === right.activeSince &&
        left.elapsedMs === right.elapsedMs &&
        left.totalTokens === right.totalTokens
    );
}

type ProjectableUserInput =
    | { readonly state: "pending"; readonly request: HappyAgentUserInputRequest }
    | { readonly state: "answered"; readonly request: HappyAgentAnsweredUserInput };

/**
 * A quoted message under the name this conversation knows its agent by. The
 * server names bots and automata; another task's agent only by its ID.
 */
function quotedNamed(
    input: Pick<HappyAgentConversationInput, "agentIdentities" | "sessionId">,
    quoted: HappyMessagingQuoted,
): HappyMessagingQuoted {
    const { agent } = quoted.from;
    if (agent === null || agent.name !== null || agent.agentId === null) return quoted;
    // The conversation's own agent, unnamed, is Happy here as on its messages.
    if (agent.agentId === input.sessionId) return quoted;
    const known = input.agentIdentities?.get(agent.agentId);
    return known === undefined
        ? quoted
        : { ...quoted, from: { ...quoted.from, agent: { ...agent, name: known.name } } };
}

/**
 * What another agent said, without the line Happy Agent puts ahead of it for
 * the receiving model: "Message from agent <id>:" names the sender by ID, and
 * the row already names it by its title.
 */
export function inboundAgentText(text: string, agentId: string): string {
    const lead = `Message from agent ${agentId}:`;
    return text.startsWith(lead) ? text.slice(lead.length).trimStart() : text;
}

/**
 * Claude keeps oversized images in the conversation context, so this specific
 * provider failure can often be recovered without abandoning the session.
 */
function happyAgentConversationFailureText(text: string): string {
    const normalized = text.toLowerCase();
    if (
        !normalized.includes("many-image") ||
        !normalized.includes("2000px") ||
        normalized.includes("/compact")
    )
        return text;
    return `${text} ${t().desktop.conversation.compactHint}`;
}

/**
 * A question's row identity, the same whether it waits, has just been answered,
 * or is read back from its call's recorded answer, so answering it updates the
 * card in place.
 */
function userInputRowId(toolCallId: string): string {
    return `request:${toolCallId}`;
}

function userInputRequestProject(
    input: ProjectableUserInput,
    sequence: string,
): ConversationRequestEntry {
    if (input.state === "answered")
        return {
            kind: "request",
            id: userInputRowId(input.request.toolCallId),
            sequence,
            request: {
                kind: "userInput",
                requestId: input.request.requestId,
                ...(input.request.context === undefined ? {} : { context: input.request.context }),
                questions: input.request.questions,
                status: "answered",
                answers: input.request.answers,
                createdAt: input.request.createdAt,
                resolvedAt: input.request.resolvedAt,
            },
        };
    const request = input.request;
    return {
        kind: "request",
        id: userInputRowId(request.toolCallId),
        sequence,
        request: {
            kind: "userInput",
            requestId: request.requestId,
            ...(request.context === undefined ? {} : { context: request.context }),
            questions: request.questions,
            status: "pending",
        },
    };
}

function userInputPresentationProject(
    toolCallId: string,
    presentation: Extract<ToolPresentation, { kind: "user_input" }>,
    sequence: string,
): ConversationRequestEntry {
    return {
        kind: "request",
        id: userInputRowId(toolCallId),
        sequence,
        request: {
            kind: "userInput",
            requestId: toolCallId,
            ...(presentation.context === undefined ? {} : { context: presentation.context }),
            questions: presentation.questions.map((question) => ({
                id: question.id,
                header: question.header,
                question: question.question,
                multiSelect: question.multiSelect,
                required: true,
                options: question.options,
            })),
            status: "answered",
            answers: presentation.answers,
        },
    };
}

/** A pasted image has no filename, so use the extension its media type implies. */
export function messageImageNameOf(mediaType: string): string {
    const subtype = mediaType.slice(mediaType.indexOf("/") + 1).split("+")[0];
    return `image.${subtype === "jpeg" ? "jpg" : subtype || "png"}`;
}

/** The images one user message shows, from the element or this window's own send. */
function userMessageAttachments(
    element: Extract<ChatElement, { kind: "user_message" }>,
    input: Pick<HappyAgentConversationInput, "sentImages">,
): readonly UserMessageImage[] {
    return element.attachments ?? input.sentImages?.get(element.messageId) ?? [];
}

/** What a person's message shows beside its words: its pictures, then its files. */
function userAttachments(
    id: string,
    images: readonly UserMessageImage[],
    files: readonly UserMessageFile[] = [],
    /** This window's own copies of its pictures, which say how large they are. */
    sentImages?: readonly HappyAgentImageInput[],
): readonly ConversationAttachment[] {
    return [
        ...images.map((image, index): ConversationAttachment => {
            const imageId = `${id}:image:${String(index)}`;
            if ("data" in image)
                return {
                    kind: "inlineImage",
                    id: imageId,
                    ...image,
                    ...inlineImageSize(image.data),
                };
            const sent = sentImages?.[index];
            return {
                kind: "linked",
                id: imageId,
                attachmentKind: "image",
                name: messageImageNameOf(image.mediaType),
                source: image.url,
                openUrl: image.url,
                mediaType: image.mediaType,
                ...(sent && inlineImageSize(sent.data)),
            };
        }),
        // A Happy Cloud file shows as its card: name and size;
        // a picture shows as the picture, as an inline image does.
        ...files.map(
            (file, index): ConversationAttachment => ({
                kind: "linked",
                id: `${id}:file:${String(index)}`,
                attachmentKind: file.image === undefined ? "file" : "image",
                name: file.name,
                source: file.attachment,
                ...(file.mimeType === undefined ? {} : { mediaType: file.mimeType }),
                ...(file.size === undefined ? {} : { bytes: file.size }),
                ...(file.image === undefined
                    ? {}
                    : {
                          openUrl: file.image.url,
                          width: file.image.width,
                          height: file.image.height,
                          thumbhash: file.image.thumbhash,
                      }),
                ...(file.sticker === undefined ? {} : { sticker: file.sticker }),
            }),
        ),
    ];
}

/**
 * Whether one user-slot element is collaboration transport rather than dialogue.
 * Both signals are structural: the daemon's own `source` marker, and a shape
 * Happy's composer cannot submit.
 */
function userMessageOmit(
    element: Extract<ChatElement, { kind: "user_message" }>,
    input: Pick<HappyAgentConversationInput, "sentImages">,
): boolean {
    return happyAgentInboundMessageOmit({
        notification: element.source === "notification",
        opaqueAgent:
            element.forwarded === undefined &&
            element.text.trim().length === 0 &&
            userMessageAttachments(element, input).length === 0 &&
            (element.files?.length ?? 0) === 0,
    });
}

/**
 * One pass over the transcript settles both things the turn loop needs to know
 * up front: where each turn begins, and which user rows are collaboration
 * transport rather than dialogue. A run that only agents or transport steered
 * on continues the turn before it: the reader sees one reply under one header,
 * closed by one footer.
 */
function turnStartsOf(
    elements: readonly ChatElement[],
    input: Pick<HappyAgentConversationInput, "sentImages">,
): { readonly starts: readonly number[]; readonly omittedInboundMessageIds: ReadonlySet<string> } {
    const runStarts: number[] = [];
    const omittedInboundMessageIds = new Set<string>();
    let openGroupId: string | undefined;
    for (let index = 0; index < elements.length; index += 1) {
        const element = elements[index]!;
        if (index === 0 || element.groupId !== openGroupId) {
            runStarts.push(index);
            openGroupId = element.groupId;
        }
        if (element.kind === "user_message" && userMessageOmit(element, input))
            omittedInboundMessageIds.add(element.id);
    }
    const starts = runStarts.filter(
        (start, run) =>
            run === 0 ||
            !runContinuesTurn(elements, runStarts[run - 1]!, start, omittedInboundMessageIds),
    );
    return { starts, omittedInboundMessageIds };
}

/**
 * When the turn the running run belongs to began: the run's own start, or the
 * start of the first run it continues, so the live clock counts the whole turn
 * the way its footer will.
 */
export function happyAgentTurnStartedAt(
    elements: readonly ChatElement[],
    run: { readonly runId: string; readonly startedAt: number },
    input: Pick<HappyAgentConversationInput, "sentImages">,
): number {
    const runStartedAt = run.startedAt;
    if (elements[elements.length - 1]?.groupId !== run.runId) return runStartedAt;
    const { starts } = turnStartsOf(elements, input);
    let startedAt = runStartedAt;
    for (
        let index = starts[starts.length - 1] ?? elements.length;
        index < elements.length;
        index += 1
    ) {
        const element = elements[index]!;
        if (element.kind === "group_end") startedAt = Math.min(startedAt, element.startedAt);
    }
    return startedAt;
}

/**
 * Whether the run starting at `start` continues the turn of the run before it.
 * It does when the earlier run was steered (or ended without a footer of its
 * own) and the new run opens with nothing the reader said: only messages from
 * agents and collaboration transport. A run that opens with no message at all,
 * such as a compaction, starts a turn of its own, as does any run after a
 * standalone one, which is over without a footer. The omission set was classified once
 * before grouping, so this never reclassifies a message.
 */
function runContinuesTurn(
    elements: readonly ChatElement[],
    previousStart: number,
    start: number,
    omittedInboundMessageIds: ReadonlySet<string>,
): boolean {
    if (elements[start - 1]?.kind === "run_standalone") return false;
    let previousEnd: Extract<ChatElement, { kind: "group_end" }> | undefined;
    for (let index = start - 1; index >= previousStart; index -= 1) {
        const element = elements[index]!;
        if (element.kind === "group_end") {
            previousEnd = element;
            break;
        }
    }
    if (previousEnd !== undefined) {
        if (previousEnd.turnKind === "compaction") return false;
        const footless = previousEnd.reason === "completed" && !previousEnd.modelTurn;
        if (previousEnd.reason !== "steering" && !footless) return false;
    }
    const groupId = elements[start]!.groupId;
    let opened = false;
    for (let index = start; index < elements.length; index += 1) {
        const element = elements[index]!;
        if (element.groupId !== groupId || element.kind !== "user_message") break;
        if (element.senderAgent === undefined && !omittedInboundMessageIds.has(element.id))
            return false;
        opened = true;
    }
    return opened;
}

/**
 * A reply's rows with its first agent-owned row opening the author's group:
 * the agent's words, a step of its work, a question it asked, or a service
 * line about it. Every later row of the reply continues that group. Once the
 * turn settled, that row also says what it took.
 */
function replyOpened(entries: readonly ConversationEntry[]): readonly ConversationEntry[] {
    const index = entries.findIndex(entryAgentOwned);
    if (index < 0) return entries;
    const opened = [...entries];
    const status = entries.find((entry) => entry.kind === "turnStatus");
    opened[index] = {
        ...entries[index]!,
        opensGroup: true,
        ...(status?.kind !== "turnStatus" || status.durationMs === undefined
            ? {}
            : {
                  turnEnd: {
                      durationMs: status.durationMs,
                      ...(status.usedTokens === undefined ? {} : { usedTokens: status.usedTokens }),
                      ...(status.finalContextTokens === undefined
                          ? {}
                          : { finalContextTokens: status.finalContextTokens }),
                  },
              }),
    };
    return opened;
}

/**
 * A turn whose last run is standalone, since the agent skipped it: what steered
 * it on needed nothing more, so the turn is over as the run before left it. That
 * run's end closes the turn after the standalone run's own messages, where the
 * live status stood.
 */
function turnStandaloneSettled(elements: readonly ChatElement[]): readonly ChatElement[] {
    if (elements.at(-1)?.kind !== "run_standalone") return elements;
    const index = elements.map((element) => element.kind).lastIndexOf("group_end");
    const end = elements[index];
    if (end?.kind !== "group_end") return elements;
    return [...elements.slice(0, index), ...elements.slice(index + 1), end];
}

function happyAgentConnectGroupProject(
    elements: readonly ChatElement[],
    input: HappyAgentConversationInput,
    userInputs: ReadonlyMap<string, ProjectableUserInput>,
    omittedInboundMessageIds: ReadonlySet<string>,
    delegatedChildByRow: ReadonlyMap<string, PlaceableSubagent>,
): readonly ConversationEntry[] {
    const entries: ConversationEntry[] = [];
    /*
     * Children spawned by a call in this group. Each one is the lasting state of
     * its own spawn call, so it replaces that call where it happened rather than
     * collecting under a synthetic container at the end of the run. A child with
     * no `parentToolCallId` cannot be placed and is left to the Activity surface.
     */
    let groupEnd: Extract<ChatElement, { kind: "group_end" }> | undefined;
    /* A turn may span several runs, each steered on from the last by an agent
       or by transport. Only the last run's end closes the turn; while that run
       is still going, the turn is still going. */
    const lastGroupId = elements[elements.length - 1]?.groupId;
    const runEnds = elements.filter(
        (element): element is Extract<ChatElement, { kind: "group_end" }> =>
            element.kind === "group_end",
    );
    const turnStartedAt = Math.min(...runEnds.map((element) => element.startedAt));
    const turnUsedTokens = runEnds.some((element) => element.usedTokens !== undefined)
        ? runEnds.reduce((total, element) => total + (element.usedTokens ?? 0), 0)
        : undefined;
    const groupSteered = elements.some(
        (element) => element.kind === "group_end" && element.reason === "steering",
    );
    const hasTerminalFailure = elements.some(
        (element) => element.kind === "failure" && element.outcome === "failed",
    );
    for (const element of elements) {
        const sequence = sequenceOf(entries.length);
        switch (element.kind) {
            case "user_message": {
                // Happy Agent also uses the user slot for collaboration transport:
                // lifecycle notices and opaque encrypted slots steer the model
                // but are not dialogue, so they leave no row behind.
                if (omittedInboundMessageIds.has(element.id)) break;
                // A message an agent sent — another agent, the managing one
                // included, or this agent to itself — is content, so it keeps a
                // row. It is agent work, not the reader speaking, so it takes the
                // same compact activity row the rest of the turn's work does and
                // never a bubble in the reader's own words.
                const collaborator = element.senderAgent;
                if (collaborator !== undefined) {
                    entries.push({
                        kind: "agentActivity",
                        id: element.id,
                        occurredAt: element.createdAt,
                        sequence,
                        activity: {
                            kind: "agentMessage",
                            agentId: collaborator.agentId,
                            ...senderOf(input, collaborator.agentId),
                            ...(collaborator.textShort === undefined
                                ? {}
                                : { textShort: collaborator.textShort }),
                            ...(collaborator.relation === "self" ? { self: true } : {}),
                            text: element.text,
                        },
                        messageId: element.messageId,
                    });
                    break;
                }
                const sent = {
                    kind: "message",
                    source: "server",
                    pendingSend: element.authority === "local",
                    // The optimistic notification is synchronous, before the
                    // sender receives its message ID. Its explicit authority
                    // marks that first snapshot; the retained ID marks acceptance.
                    ...(element.authority === "local" ||
                    input.sentMessageIds?.has(element.messageId)
                        ? { sentHere: true }
                        : {}),
                    delivery: element.delivery,
                } as const;
                // The first row keeps the message's own ID, which a send is
                // followed by; what its sender added stands under it.
                const { forwarded } = element;
                if (forwarded !== undefined) {
                    const words = t().surfaces.channelReplies;
                    const attachments = userAttachments(
                        `${element.id}:forwarded`,
                        forwarded.attachments,
                        forwarded.files,
                    );
                    entries.push({
                        ...sent,
                        messageId: element.messageId,
                        forwardedFrom: {
                            text: words.forwardedFrom({ name: t().surfaces.messaging.someone }),
                            ...(forwarded.from.viaAgent ? { viaAgent: true as const } : {}),
                            from: forwarded.from,
                            ...(forwarded.from.origin ? { origin: forwarded.from.origin } : {}),
                        },
                        message: {
                            ...messageProject({
                                id: element.messageId,
                                sessionId: input.sessionId,
                                sequence,
                                // An older server keeps no word of what it showed beside words.
                                text:
                                    forwarded.text.trim() === "" &&
                                    attachments.length === 0 &&
                                    forwarded.embeds.length === 0
                                        ? words.card
                                        : forwarded.text,
                                createdAt: element.createdAt,
                                author: profileAuthor(element.profile, element.identity),
                                attachments,
                            }),
                            // Forwarded words are Markdown, whoever sends them on.
                            bodyFormat: "markdown",
                        },
                    });
                    entries.push(
                        ...happyMessagingEmbedEntries(forwarded.embeds, () => undefined, {
                            messageId: element.messageId,
                            occurredAt: element.createdAt,
                            sequence,
                            own: element.identity === null,
                        }),
                    );
                }
                const added = userAttachments(
                    element.id,
                    userMessageAttachments(element, input),
                    element.files,
                    input.sentImages?.get(element.messageId),
                );
                if (forwarded !== undefined && element.text.trim() === "" && added.length === 0)
                    break;
                const { replied } = element;
                entries.push({
                    ...sent,
                    ...(forwarded === undefined ? {} : { messageId: element.messageId }),
                    ...(replied === undefined
                        ? {}
                        : {
                              replyTo: {
                                  messageId: replied.messageId,
                                  authorName: t().surfaces.messaging.someone,
                                  excerpt: "",
                                  original: quotedNamed(input, replied.quoted),
                              },
                          }),
                    message: messageProject({
                        id:
                            forwarded === undefined
                                ? element.messageId
                                : `${element.messageId}:comment`,
                        sessionId: input.sessionId,
                        sequence: sequenceOf(entries.length),
                        // A form's answer is the person's own words, listed by label; only an
                        // answer that came without them says what it was.
                        text:
                            (element.genUiAction &&
                                happyAgentGenUiConfirmationText(element.genUiAction)) ??
                            (element.genUiForm && element.text.trim() === ""
                                ? t().desktop.conversation.formAnswered
                                : element.text),
                        createdAt: element.createdAt,
                        author: profileAuthor(element.profile, element.identity),
                        attachments: added,
                    }),
                });
                break;
            }
            case "inbound_agent_message": {
                // Another agent speaking to this one — the agent that manages
                // it, opening brief included, or a collaborator reporting — is
                // one step of the work, so it takes the compact activity row the
                // rest of the turn's steps take.
                const sender = senderOf(input, element.agentId);
                const text = inboundAgentText(element.text, element.agentId);
                entries.push({
                    kind: "agentActivity",
                    id: element.id,
                    occurredAt: element.createdAt,
                    sequence,
                    activity: {
                        kind: "agentMessage",
                        agentId: element.agentId,
                        ...sender,
                        ...(element.textShort === undefined
                            ? {}
                            : { textShort: element.textShort }),
                        text,
                    },
                    messageId: element.messageId,
                });
                break;
            }
            case "system_notice": {
                // A service line that says what it is gets the row that shows
                // it properly. Happy Agent attributes compute preparation to every
                // session running out of that workspace, so this is the moment
                // a reader waiting on a machine can see why. Anything else, and
                // any notice whose structured kind this build does not know,
                // keeps Happy Agent's complete sentence as an ordinary service line.
                const structured = element.structured;
                entries.push(
                    structured?.kind === "cloud_account"
                        ? {
                              kind: "notice",
                              variant: "cloudAccount",
                              id: element.id,
                              sequence,
                              level: "info",
                              cloudAccount: structured.notice,
                              text: element.text,
                          }
                        : structured?.kind === "compute_preparation"
                          ? {
                                kind: "notice",
                                variant: "compute",
                                id: element.id,
                                sequence,
                                state: structured.state,
                                phase: structured.phase,
                                provider: structured.provider,
                                instanceId: structured.computeInstanceId,
                                message: structured.message,
                                ...(structured.percent === undefined
                                    ? {}
                                    : { percent: structured.percent }),
                                ...(structured.elapsedMs === undefined
                                    ? {}
                                    : { elapsedMs: structured.elapsedMs }),
                                text: element.text,
                            }
                          : {
                                kind: "notice",
                                id: element.id,
                                variant:
                                    structured?.kind === "owner_request"
                                        ? "ownerRequest"
                                        : structured?.kind === "member_left" ||
                                            structured?.kind === "member_joined"
                                          ? "membership"
                                          : "notice",
                                level: "info",
                                text: element.text,
                                sequence,
                            },
                );
                break;
            }
            case "history_gap":
                entries.push({ kind: "historyGap", id: element.id, sequence });
                break;
            case "inference":
                // This is an empty live protocol placeholder, not transcript
                // content. The conversation footer owns the one live status
                // and replaces "Waiting for model" when real output arrives.
                break;
            case "run_standalone":
                // It only closes its run: a standalone run ends no turn to show.
                break;
            case "agent_text": {
                const text = element.complete
                    ? element.text
                    : happyAgentStreamingMarkdownTrim(element.text);
                /* A text block opens before the model has said anything into
                   it. Projecting that empty block reserves a blank message row
                   in the transcript moments before the first words arrive, so
                   the reader watches a gap open and then fill. The live status
                   already reports the turn; the row belongs to the text. */
                if (text.trim().length === 0) break;
                entries.push({
                    kind: "message",
                    source: "server",
                    delivery: "sent",
                    message: messageProject({
                        id: element.id,
                        sessionId: input.sessionId,
                        sequence,
                        text,
                        createdAt: element.createdAt,
                        author: happyAgentConversationAgentAuthor(input.agent),
                        generationStatus: element.complete ? "complete" : "streaming",
                    }),
                    messageId: element.messageId,
                    runId: element.runId,
                    ...(element.greetingStarter ? { greetingStarter: true } : {}),
                });
                break;
            }
            case "agent_attachments": {
                const attachments: ConversationMessageProjection["attachments"] =
                    element.attachments.flatMap((attachment): readonly ConversationAttachment[] => {
                        if (attachment.kind === "url")
                            return [
                                {
                                    kind: "linked",
                                    id: attachment.id,
                                    attachmentKind: "url",
                                    name: attachment.title,
                                    source: attachment.source,
                                    ...(attachment.description
                                        ? { description: attachment.description }
                                        : {}),
                                    openUrl: attachment.source,
                                },
                            ];
                        if (attachment.kind === "applet")
                            return [
                                {
                                    kind: "linked",
                                    id: attachment.id,
                                    attachmentKind: "applet",
                                    name: attachment.name,
                                    source: attachment.applet,
                                    description: attachment.description,
                                    applet: attachment.applet,
                                    thumbhash: attachment.thumbhash,
                                    thumbnailUrl: attachment.image,
                                    ...(attachment.path ? { appletPath: attachment.path } : {}),
                                    ...(attachment.query ? { appletQuery: attachment.query } : {}),
                                },
                            ];
                        return [
                            {
                                kind: "linked",
                                id: attachment.id,
                                attachmentKind: attachment.kind,
                                name: attachment.name,
                                source: attachment.source,
                                mediaType: attachment.mediaType,
                                bytes: attachment.bytes,
                                ...(attachment.kind === "image" || attachment.kind === "video"
                                    ? { width: attachment.width, height: attachment.height }
                                    : {}),
                                ...(attachment.kind === "audio" || attachment.kind === "video"
                                    ? { durationMs: attachment.duration }
                                    : {}),
                                ...(attachment.kind === "image"
                                    ? { thumbhash: attachment.thumbhash }
                                    : attachment.kind === "video"
                                      ? {
                                            thumbhash: attachment.preview.thumbhash,
                                            thumbnailUrl: attachment.preview.path,
                                        }
                                      : {}),
                                ...(attachment.downloadUrl
                                    ? { openUrl: attachment.downloadUrl }
                                    : {}),
                            },
                        ];
                    });
                let targetIndex = entries.length - 1;
                while (targetIndex >= 0) {
                    const candidate = entries[targetIndex];
                    if (candidate?.kind === "message" && candidate.message.sender?.kind === "agent")
                        break;
                    targetIndex -= 1;
                }
                const target = targetIndex < 0 ? undefined : entries[targetIndex];
                if (target?.kind === "message") {
                    entries[targetIndex] = {
                        ...target,
                        message: { ...target.message, attachments },
                    };
                } else
                    entries.push({
                        kind: "message",
                        source: "server",
                        delivery: "sent",
                        message: messageProject({
                            id: element.messageId,
                            sessionId: input.sessionId,
                            sequence,
                            text: "",
                            createdAt: element.createdAt,
                            author: happyAgentConversationAgentAuthor(input.agent),
                            attachments,
                            generationStatus: "complete",
                        }),
                    });
                break;
            }
            case "thinking":
                if (input.showReasoning) {
                    entries.push({
                        kind: "agentActivity",
                        id: element.id,
                        occurredAt: element.createdAt,
                        sequence,
                        activity: {
                            kind: "reasoning",
                            text: element.complete
                                ? element.text
                                : happyAgentStreamingMarkdownTrim(element.text),
                            streaming: !element.complete,
                        },
                    });
                }
                break;
            case "tool_call":
                {
                    const userInput = userInputs.get(element.toolCallId);
                    const child = delegatedChildByRow.get(element.id);
                    if (userInput) {
                        // Pending and answered questions keep the call's own
                        // chronological position instead of moving on resolution.
                        entries.push(userInputRequestProject(userInput, sequence));
                    } else if (element.presentation?.kind === "user_input") {
                        /* The call recorded what was asked and answered, so the
                           question keeps its place however long ago it was. */
                        entries.push(
                            userInputPresentationProject(
                                element.toolCallId,
                                element.presentation,
                                sequence,
                            ),
                        );
                    } else if (child) {
                        // The child is the lasting state of this call, so it
                        // takes the call's place in the transcript.
                        entries.push(
                            happyAgentDelegationEntryProject(child, { id: element.id, sequence }),
                        );
                    } else
                        entries.push({
                            kind: "agentActivity",
                            id: element.id,
                            occurredAt: element.createdAt,
                            sequence,
                            activity: {
                                kind: "tool",
                                tool: toolProject(element, groupSteered, input),
                            },
                            // A call that shows something is part of what its message says.
                            ...(element.messageId !== undefined &&
                            happyAgentToolForwardOf(element) !== undefined
                                ? { messageId: element.messageId }
                                : {}),
                            // A sticker is something the agent says, not a step it took.
                            ...(element.presentation?.kind === "media" &&
                            element.presentation.items.some((item) => item.sticker !== undefined)
                                ? { shownAlone: true as const }
                                : {}),
                        });
                }
                break;
            case "invalid_message":
                entries.push({
                    kind: "invalidMessage",
                    id: element.id,
                    sequence,
                    occurredAt: element.createdAt,
                    messageId: element.messageId,
                    errors: element.errors,
                });
                break;
            case "configuration":
                for (const { field, text } of happyAgentConfigurationChanges(
                    element.configuration,
                    input.models ?? [],
                    input.providers ?? [],
                ))
                    entries.push({
                        kind: "notice",
                        id: `${element.id}:change:${field}`,
                        variant: "configuration",
                        level: "info",
                        text,
                        sequence: sequenceOf(entries.length),
                    });
                break;
            case "failure": {
                const modelName = input.models?.find(
                    (model) => model.id === element.error?.mode?.modelId,
                )?.name;
                entries.push({
                    kind: "notice",
                    id: element.id,
                    variant: "notice",
                    level: element.outcome === "retried" ? "warning" : "error",
                    ...(element.outcome === "retried"
                        ? { retry: { attempt: element.attempt } }
                        : {}),
                    title:
                        element.outcome === "retried"
                            ? t().desktop.activity.retrying
                            : t().desktop.conversation.failure,
                    occurredAt: element.createdAt,
                    ...(element.messageId === undefined
                        ? {}
                        : { source: { messageId: element.messageId, runId: element.runId } }),
                    text:
                        element.error === undefined
                            ? happyAgentConversationFailureText(element.reason)
                            : element.reason,
                    ...(element.error === undefined
                        ? {}
                        : {
                              error: {
                                  ...element.error,
                                  mode:
                                      element.error.mode === null
                                          ? null
                                          : {
                                                ...element.error.mode,
                                                permissionMode: happyAgentPermissionModeRead(
                                                    element.error.mode.permissionMode,
                                                ),
                                            },
                                  ...(modelName === undefined ? {} : { modelName }),
                              },
                          }),
                    ...(element.failure === undefined
                        ? {}
                        : {
                              failure: happyAgentFailureProject(element.failure, {
                                  models: input.models ?? [],
                                  providers: input.providers ?? [],
                              }),
                          }),
                    sequence,
                });
                break;
            }
            case "compaction":
                entries.push({
                    kind: "agentActivity",
                    id: element.id,
                    occurredAt: element.createdAt,
                    sequence,
                    activity: {
                        kind: "labeled",
                        label:
                            element.status === "running"
                                ? t().desktop.conversation.compacting
                                : t().desktop.conversation.compacted,
                        subject: happyAgentCompactionSubject(
                            element.estimatedTokensBefore,
                            element.estimatedTokensAfter,
                        ),
                        status:
                            element.status === "running"
                                ? "running"
                                : element.status === "completed"
                                  ? "success"
                                  : "failed",
                        mono: false,
                    },
                });
                break;
            case "group_end": {
                if (element.errorMessage && !hasTerminalFailure)
                    entries.push({
                        kind: "notice",
                        id: `${element.id}:error`,
                        variant: "notice",
                        level: "error",
                        title: t().desktop.conversation.failure,
                        occurredAt: element.endedAt,
                        text: happyAgentConversationFailureText(element.errorMessage),
                        sequence,
                    });
                /* A run the turn continued past ends nothing the reader sees. */
                if (element.groupId !== lastGroupId) break;
                groupEnd = element;
                // Steered on into a run the agent skipped, the turn ended here after all.
                const reason =
                    element.reason === "steering" &&
                    elements.some((candidate) => candidate.kind === "run_standalone")
                        ? "completed"
                        : element.reason;
                /* A run that finished without a model turn — a note the Happy
                   Agent wrote itself — took no time worth reading, so it ends
                   without "Completed in 0s"; its own row says what happened. */
                if (reason === "completed" && !element.modelTurn) break;
                entries.push({
                    kind: "turnStatus",
                    id: `${element.id}:status`,
                    runId: element.runId,
                    sequence: sequenceOf(entries.length),
                    status:
                        reason === "steering"
                            ? "steered"
                            : reason === "error" || reason === "abort"
                              ? "failed"
                              : "complete",
                    reason,
                    durationMs: Math.max(0, element.endedAt - turnStartedAt),
                    endedAt: element.endedAt,
                    ...(turnUsedTokens === undefined ? {} : { usedTokens: turnUsedTokens }),
                    ...(element.finalContextTokens === undefined
                        ? {}
                        : { finalContextTokens: element.finalContextTokens }),
                    tools: elements.filter((candidate) => candidate.kind === "tool_call").length,
                });
                /* The typed failure that ended the turn is not part of what the
                   turn said: the turn closes on its footer first, and the
                   failure follows it as a card of its own. A failure the turn
                   retried past stays where it happened. */
                for (const ended of entries.filter(
                    (entry) =>
                        entry.kind === "notice" &&
                        entry.variant === "notice" &&
                        entry.failure !== undefined &&
                        entry.retry === undefined,
                )) {
                    entries.splice(entries.indexOf(ended), 1);
                    entries.push(ended);
                }
                break;
            }
        }
    }

    // A standalone manual compaction already has its meaningful activity and
    // completion rows. Generic tool-only collapsing would fabricate an empty
    // agent reply and trace control around them.
    if (!groupEnd) {
        return lastGroupId === undefined
            ? entries
            : entries.map((entry) => ({ ...entry, traceFoldTargetId: lastGroupId }));
    }
    if (groupEnd.turnKind === "compaction") return entries;
    let finalAgentIndex = -1;
    let statusIndex = -1;
    for (let index = entries.length - 1; index >= 0; index -= 1) {
        const entry = entries[index];
        if (!entry) continue;
        if (statusIndex < 0 && entry.kind === "turnStatus") statusIndex = index;
        if (entry.kind === "message" && entry.message.sender?.kind === "agent") {
            finalAgentIndex = index;
            break;
        }
    }
    const finalAgent = finalAgentIndex < 0 ? undefined : entries[finalAgentIndex];
    if (finalAgent?.kind === "message" && finalAgent.message.text.trim().length > 0) {
        const status = entries[statusIndex];
        if (status?.kind === "turnStatus")
            entries[statusIndex] = { ...status, answerId: finalAgent.message.id };
    }

    /*
     * Collapsing hides the turn's work, not the record of it going wrong: a
     * failure or a retry is why the answer reads the way it does, and burying it
     * behind a control the reader has no reason to open would leave a broken run
     * looking like a clean one. Every non-informational notice therefore stays.
     *
     * A delegated child stays for the same reason in a different tense: it is
     * not a step this turn finished but a run still going somewhere else, and
     * the row is how the reader reaches it. A tool-only turn with no child keeps
     * its last real activity row instead of fabricating an empty agent reply.
     *
     * Of what the agent wrote, only the last text stays: it is the answer, and
     * what was said along the way folds with the steps it told about. Files
     * the agent sent are results, and stay wherever they were sent.
     */
    let answerIndex = finalAgentIndex;
    for (; answerIndex >= 0; answerIndex -= 1) {
        const entry = entries[answerIndex];
        if (
            entry?.kind === "message" &&
            entry.message.sender?.kind === "agent" &&
            entry.message.text.trim().length > 0
        )
            break;
    }
    const firstDelegationIndex = entries.findIndex((entry) => entry.kind === "delegation");
    let lastActivityIndex = -1;
    if (finalAgentIndex < 0 && firstDelegationIndex < 0)
        for (let index = entries.length - 1; index >= 0; index -= 1) {
            const entry = entries[index];
            if (entry?.kind === "agentActivity" && entry.forwardedIn !== true) {
                lastActivityIndex = index;
                break;
            }
        }
    const actualAnchorIndex =
        finalAgentIndex >= 0
            ? finalAgentIndex
            : firstDelegationIndex >= 0
              ? firstDelegationIndex
              : lastActivityIndex;
    /* A Space the turn published again and again is one result: folded, only
       its last card stays, and the earlier ones are steps like any other. */
    const spaceLast = new Map<string, number>();
    entries.forEach((entry, index) => {
        if (
            entry.kind === "agentActivity" &&
            entry.forwardedIn !== true &&
            entry.activity.kind === "tool" &&
            entry.activity.tool.presentation?.type === "space"
        )
            spaceLast.set(entry.activity.tool.presentation.space.spaceId, index);
    });
    const visibleCollapsed = entries.filter(
        (entry, index) =>
            entry.kind === "turnStatus" ||
            // Newer messages not read yet are not a step of this turn's work.
            entry.kind === "historyGap" ||
            entry.kind === "delegation" ||
            index === actualAnchorIndex ||
            (entry.kind === "message" && entry.message.sender?.kind !== "agent") ||
            index === answerIndex ||
            (entry.kind === "message" && entry.message.attachments.length > 0) ||
            // An answered question is the reader's own decision, so it stays with
            // their messages rather than folding away with the work it steered.
            entry.kind === "request" ||
            // A message that could not be shown is not a step of the work.
            entry.kind === "invalidMessage" ||
            // What set the turn going stays visible for the same reason the
            // reader's own message does: folding it away would leave the answer
            // standing over nothing.
            (entry.kind === "agentActivity" &&
                (entry.activity.kind === "agentMessage" || entry.forwardedIn === true)) ||
            // Presented media, links, Spaces and artifacts are results the reader
            // can open, even when execution traces are folded. A file edit is a
            // step like any other and folds with the run it belongs to.
            (entry.kind === "agentActivity" &&
                entry.activity.kind === "tool" &&
                (entry.activity.tool.presentation?.type === "media" ||
                    entry.activity.tool.presentation?.type === "gen_ui" ||
                    entry.activity.tool.presentation?.type === "artifact" ||
                    entry.activity.tool.presentation?.type === "link" ||
                    (entry.activity.tool.presentation?.type === "space" &&
                        spaceLast.get(entry.activity.tool.presentation.space.spaceId) === index) ||
                    entry.activity.tool.presentation?.type === "page")) ||
            (entry.kind === "notice" && !noticeInformational(entry)),
    );
    const hiddenCount = entries.length - visibleCollapsed.length;
    if (hiddenCount === 0) return entries;

    const turnTrace: AgentTurnTraceSummary = {
        turnId: groupEnd.groupId,
        agentUserId: agentAuthor.id,
        status: groupEnd.reason === "error" || groupEnd.reason === "abort" ? "failed" : "complete",
        startedAt: new Date(turnStartedAt).toISOString(),
        completedAt: new Date(groupEnd.endedAt).toISOString(),
        entryCount: hiddenCount,
        toolCallCount: elements.filter((element) => element.kind === "tool_call").length,
        subagents: [],
        backgroundTerminals: [],
    };

    /*
     * The control rides the row that opens the turn's author header — its first
     * agent-owned row on screen — so it never lands mid-turn under a second
     * header, and folding never takes away rows above it. Collapsed that is the
     * first row the fold keeps: usually the answer, else a delegation, a
     * collaborator's message, a failure, or a file the turn presents before it.
     * Expanded it is the turn's first row, usually a tool call. The collapsed
     * lead also names the turn as the row that survives folding.
     */
    const kept = new Set(visibleCollapsed);
    const collapsedLeadIndex =
        actualAnchorIndex < 0
            ? -1
            : entries.findIndex((entry) => kept.has(entry) && entryAgentOwned(entry));
    const anchored = (entry: ConversationEntry): ConversationEntry => ({
        ...entry,
        traceFoldAnchorId: groupEnd.groupId,
    });

    if (input.expandedGroupIds.has(groupEnd.groupId)) {
        const leadIndex = entries.findIndex(entryAgentOwned);
        const leadFolds = leadIndex >= 0 && !kept.has(entries[leadIndex]!);
        if (collapsedLeadIndex >= 0) {
            for (let index = 0; index < entries.length; index += 1)
                if (!kept.has(entries[index]!))
                    entries[index] = { ...entries[index]!, traceFoldTargetId: groupEnd.groupId };
            entries[collapsedLeadIndex] = anchored(entries[collapsedLeadIndex]!);
        }
        /* Watched to the end, the turn keeps the rows it ran with: its control
           shows only where its first row already has a header, and the footer
           that arrived with the end offers to hide the steps too. */
        const quiet = input.settlingGroupIds?.has(groupEnd.groupId) === true;
        if (leadIndex >= 0)
            entries[leadIndex] = entryTraceWith(entries[leadIndex]!, {
                ...turnTrace,
                ...(leadFolds ? { foldsAway: true as const } : {}),
                ...(quiet ? { quiet: true as const } : {}),
            });
        const status = entries[statusIndex];
        if (quiet && status?.kind === "turnStatus")
            entries[statusIndex] = { ...status, agentTrace: { ...turnTrace, quiet: true } };
        return entries;
    }
    /* Folded, a Space, artifact or link stays as the turn's result: its card
       alone, while the call that made it is one of the steps folded away. */
    const result = (entry: ConversationEntry): ConversationEntry =>
        entry.kind === "agentActivity" &&
        entry.activity.kind === "tool" &&
        (entry.activity.tool.presentation?.type === "artifact" ||
            entry.activity.tool.presentation?.type === "link" ||
            entry.activity.tool.presentation?.type === "space")
            ? { ...entry, shownAlone: true }
            : entry;
    const lead = entries[collapsedLeadIndex];
    if (!lead) return visibleCollapsed.map(result);
    const tracedLead = anchored(entryTraceWith(lead, turnTrace));
    return visibleCollapsed.map((entry) => result(entry === lead ? tracedLead : entry));
}

function messageProject(input: {
    readonly id: string;
    readonly sessionId: string;
    readonly sequence: string;
    readonly text: string;
    readonly createdAt: number;
    readonly author: ConversationAuthor;
    readonly attachments?: ConversationMessageProjection["attachments"];
    readonly generationStatus?: ConversationMessageProjection["generationStatus"];
}): ConversationMessageProjection {
    return {
        id: input.id,
        chatId: input.sessionId,
        sessionId: input.sessionId,
        sequence: input.sequence,
        changePts: input.sequence,
        sender: input.author,
        text: input.text,
        attachments: input.attachments ?? [],
        reactions: [],
        createdAt: new Date(input.createdAt).toISOString(),
        ...(input.generationStatus ? { generationStatus: input.generationStatus } : {}),
    };
}

function toolProject(
    element: Extract<ChatElement, { kind: "tool_call" }>,
    groupSteered: boolean,
    input: Pick<HappyAgentConversationInput, "agentIdentities" | "links">,
): ConversationToolCall {
    const waitWokeFromInput =
        groupSteered && element.name === "wait_agent" && element.status === "interrupted";
    // A plugin call's few words come from its label: a plugin's own
    // `description` argument is the tool's data, such as a new repository's.
    const summary =
        element.commandStatus?.title !== undefined
            ? { text: element.commandStatus.title, kind: "description" as const }
            : element.plugin === undefined
              ? toolSummary(element.name, element.arguments)
              : element.plugin.description === undefined
                ? undefined
                : { text: element.plugin.description, kind: "description" as const };
    const brief = toolBrief(element.name, element.arguments);
    return {
        toolCallId: element.toolCallId,
        toolName: element.name,
        ...(element.commandStatus === undefined
            ? {}
            : { commandStatus: element.commandStatus.status }),
        ...(element.details
            ? {
                  details: {
                      messageId: element.details.messageId,
                      ...(element.details.error === undefined
                          ? {}
                          : { error: element.details.error }),
                      ...(element.details.preview
                          ? { preview: toolProject(element.details.preview, groupSteered, input) }
                          : {}),
                  },
              }
            : {}),
        arguments: jsonProject(element.arguments),
        status:
            waitWokeFromInput || element.status === "succeeded"
                ? "success"
                : element.status === "failed"
                  ? "failed"
                  : element.status === "interrupted"
                    ? "stopped"
                    : "running",
        ...(!waitWokeFromInput && (element.result ?? element.progress)
            ? { display: element.result ?? element.progress }
            : {}),
        ...(waitWokeFromInput || element.resultValue === undefined
            ? {}
            : { result: jsonProject(element.resultValue) }),
        failed: element.status === "failed",
        ...(element.presentation?.kind === "link" && input.links !== true
            ? {}
            : presentationEntry(element.presentation, input.agentIdentities)),
        ...(element.checkoutFailures === undefined
            ? {}
            : { checkoutFailures: element.checkoutFailures }),
        ...(element.elevated === true ? { elevated: true } : {}),
        ...(summary === undefined ? {} : { summary: summary.text, summaryKind: summary.kind }),
        ...(element.plugin === undefined
            ? {}
            : {
                  plugin: {
                      name: element.plugin.name,
                      ...(element.plugin.title === undefined
                          ? {}
                          : { title: element.plugin.title }),
                  },
              }),
        ...(brief === undefined ? {} : { brief }),
        // A review still running has only the action it is weighing: no
        // verdict, no reason, no risk. The row states a decision, so it waits
        // for one rather than painting a blank verdict beside the call.
        ...(element.permissionReview?.status === "completed"
            ? {
                  review: {
                      action: element.permissionReview.action,
                      reason: element.permissionReview.reason,
                      decision: element.permissionReview.decision,
                      risk: element.permissionReview.risk,
                      userAuthorization: element.permissionReview.userAuthorization,
                  },
              }
            : {}),
    };
}

/**
 * The argument in which a tool states, in a few words, what one call does.
 * A nonblank description wins. These explicit subject fields keep older calls
 * readable without exposing arbitrary identifiers such as a secret's name.
 */
const TOOL_SUMMARY_ARGUMENT: Readonly<Record<string, string>> = {
    create_agent: "title",
    create_subtask: "title",
    create_task: "name",
    create_bot: "name",
    create_artifact: "title",
    create_calendar_event: "title",
    update_calendar_event: "title",
    update_artifact: "title",
    codex_imagegen: "title",
    create_calendar_surface: "name",
    create_chat_surface: "name",
    create_document_surface: "name",
    create_todo_surface: "name",
    create_vault_surface: "name",
    create_vault: "name",
    set_bot_name: "name",
    set_node_name: "name",
    set_title: "name",
    remove_mcp_server: "name",
    update_surface: "name",
    update_vault: "name",
    create_vault_folder: "path",
    delete_vault_file: "path",
    delete_vault_folder: "path",
    edit_artifact_file: "path",
    edit_vault_file: "path",
    list_vault_versions: "path",
    read_artifact_file: "path",
    read_vault_file: "path",
    view_image: "path",
    write_artifact_file: "path",
    write_vault_artifact: "path",
    write_vault_file: "path",
    copy_vault_file: "path",
    move_vault_file: "path",
    move_vault_folder: "path",
    list_vault: "path",
    glob_vault: "pattern",
    grep_vault: "pattern",
    tool_search: "query",
    web_search: "query",
    read_agent_history: "query",
    add_repository: "url",
    web_fetch: "url",
    create_todo: "text",
    update_todo: "text",
    update_plan: "explanation",
    send_agent_message: "textShort",
    send_bot_message: "explanation",
    send_task_message: "explanation",
};
/**
 * The arguments in which a call that starts or messages another agent says, in
 * far fewer words, what it handed that agent: its `textShort`, or a message's
 * `explanation` from before `textShort`. Its `text` is the whole of it.
 */
const TOOL_BRIEF_ARGUMENTS: Readonly<Record<string, readonly string[]>> = {
    create_agent: ["textShort"],
    create_subtask: ["textShort"],
    send_agent_message: ["textShort", "explanation"],
    send_bot_message: ["explanation"],
    send_task_message: ["explanation"],
};

/** What a call handed another agent, when it said it in short. */
function toolBrief(name: string, input: unknown): ConversationToolBrief | undefined {
    const keys = TOOL_BRIEF_ARGUMENTS[name];
    if (keys === undefined || typeof input !== "object" || input === null) return undefined;
    const args = input as Record<string, unknown>;
    const short = keys
        .map((key) => args[key])
        .find((value): value is string => typeof value === "string" && value.trim().length > 0);
    const text = args.text;
    if (short === undefined) return undefined;
    if (typeof text !== "string" || text.trim().length === 0) return undefined;
    return {
        summary: short.trim(),
        text,
        ...(typeof args.toAgentId === "string" ? { toAgentId: args.toAgentId } : {}),
    };
}

/** Keep the row summary compact; the original text remains in the tool arguments. */
const TOOL_SUMMARY_LIMIT = 120;

/** What a call said it does, as the row can show it; nothing when it said nothing usable. */
function toolSummary(
    name: string,
    input: unknown,
): { readonly text: string; readonly kind: "description" | "subject" } | undefined {
    // Native MCP arguments are semantic input, not Happy's display contract.
    if (name.startsWith("mcp__")) return undefined;
    if (typeof input !== "object" || input === null) return undefined;
    const args = input as Record<string, unknown>;
    const description = toolSummaryText(args.description);
    if (description !== undefined) return { text: description, kind: "description" };
    if (name === "request_user_input" && Array.isArray(args.questions)) {
        const questions = args.questions.flatMap((question: unknown) => {
            if (typeof question !== "object" || question === null) return [];
            const text = toolSummaryText((question as Record<string, unknown>).question);
            return text === undefined ? [] : [text];
        });
        const text = toolSummaryText(questions.join(" · "));
        if (text !== undefined) return { text, kind: "subject" };
    }
    if (name === "copy_vault_file" || name === "move_vault_file" || name === "move_vault_folder") {
        const path = toolSummaryText(args.path);
        const toPath = toolSummaryText(args.toPath);
        const text = toolSummaryText(
            [path, toPath].filter((value) => value !== undefined).join(" → "),
        );
        if (text !== undefined) return { text, kind: "subject" };
    }
    const field = TOOL_SUMMARY_ARGUMENT[name];
    const subject = field === undefined ? undefined : toolSummaryText(args[field]);
    return subject === undefined ? undefined : { text: subject, kind: "subject" };
}

function toolSummaryText(value: unknown): string | undefined {
    if (typeof value !== "string") return undefined;
    const summary = value.replace(/\p{White_Space}+/gu, " ").trim();
    if (summary.length === 0) return undefined;
    const characters = Array.from(summary);
    return characters.length <= TOOL_SUMMARY_LIMIT
        ? summary
        : `${characters
              .slice(0, TOOL_SUMMARY_LIMIT - 1)
              .join("")
              .trimEnd()}…`;
}

/**
 * The presentation key, present only when this surface can draw the kind.
 *
 * A kind it cannot draw is left off entirely rather than carried as an empty
 * value, so the row falls back to the tool's own result text — which is what
 * `display` already holds — instead of showing a shape with nothing in it.
 */
function presentationEntry(
    presentation: ToolPresentation | undefined,
    agents: HappyAgentConversationInput["agentIdentities"],
): {
    presentation?: ConversationActivityPresentation;
} {
    if (presentation === undefined) return {};
    const projected = presentationProject(presentation, agents);
    return projected === undefined ? {} : { presentation: projected };
}

function presentationProject(
    presentation: ToolPresentation,
    agents: HappyAgentConversationInput["agentIdentities"],
): ConversationActivityPresentation | undefined {
    switch (presentation.kind) {
        case "space":
            return { type: "space", space: presentation.space };
        case "checkout":
            return {
                type: "checkout",
                repository: presentation.repository,
                branch: presentation.branch,
                folder: presentation.folder,
                status: presentation.status,
                ...(presentation.error === undefined ? {} : { error: presentation.error }),
            };
        case "agent_spawn": {
            // The agent it made, as the window knows it now.
            const agent =
                presentation.agentId === undefined ? undefined : agents?.get(presentation.agentId);
            return {
                type: "agentSpawn",
                ...(presentation.model === undefined
                    ? {}
                    : {
                          model: {
                              modelId: presentation.model.modelId,
                              providerId: presentation.model.providerId,
                              name: presentation.model.name,
                          },
                      }),
                ...(presentation.agentId === undefined ? {} : { agentId: presentation.agentId }),
                ...(agent === undefined ? {} : { agent }),
            };
        }
        case "compaction":
            return {
                type: "compaction",
                trigger: presentation.trigger,
                ...(presentation.tokensBefore === undefined
                    ? {}
                    : { tokensBefore: presentation.tokensBefore }),
                ...(presentation.tokensAfter === undefined
                    ? {}
                    : { tokensAfter: presentation.tokensAfter }),
                ...(presentation.failureReason === undefined
                    ? {}
                    : { failureReason: presentation.failureReason }),
            };
        case "command":
            return {
                type: "execCommand",
                command: presentation.command,
                output: presentation.output ?? "",
                ...(presentation.terminalId === undefined
                    ? {}
                    : { backgroundProcessId: presentation.terminalId }),
            };
        case "exploration":
            return { type: "exploration", operations: presentation.steps };
        case "file_edit":
            return {
                type: "fileDiff",
                files: presentation.files,
                ...(presentation.omittedFiles === undefined
                    ? {}
                    : { omittedFiles: presentation.omittedFiles }),
            };
        case "terminal_input":
            return {
                type: "backgroundTerminalInteraction",
                command: presentation.command,
                input: presentation.input,
                backgroundProcessId: presentation.terminalId,
            };
        case "search":
            return {
                type: "search",
                target: presentation.target,
                query: presentation.query,
                ...(presentation.sources === undefined ? {} : { sources: presentation.sources }),
            };
        case "media":
            return {
                type: "media",
                items: presentation.items,
                ...(presentation.layout === undefined ? {} : { layout: presentation.layout }),
            };
        case "gen_ui":
            return {
                type: "gen_ui",
                document: presentation.document,
                ...(presentation.images === undefined ? {} : { images: presentation.images }),
                ...(presentation.card === undefined ? {} : { card: presentation.card }),
                ...(presentation.form === undefined ? {} : { form: presentation.form }),
                ...(presentation.formRef === undefined ? {} : { formRef: presentation.formRef }),
                ...(presentation.widget === undefined ? {} : { widget: presentation.widget }),
            };
        case "artifact":
            return {
                type: "artifact",
                artifactId: presentation.artifactId as HappyAgentArtifactId,
                version: presentation.version,
                artifactType: happyAgentArtifactTypeProject(presentation.artifactType),
                title: presentation.title,
                shows: presentation.shows,
            };
        case "link":
            return {
                type: "link",
                link: presentation.link,
                title: presentation.title,
                ...(presentation.computerName === undefined
                    ? {}
                    : { computerName: presentation.computerName }),
            };
        case "page":
            return {
                type: "page",
                url: presentation.url,
                title: presentation.title,
                display: presentation.display,
            };
    }
}

function jsonProject(value: unknown): ConversationJson {
    if (
        value === null ||
        typeof value === "boolean" ||
        typeof value === "number" ||
        typeof value === "string"
    ) {
        return value;
    }
    if (Array.isArray(value)) return value.map(jsonProject);
    if (typeof value === "object") {
        const projected: Record<string, ConversationJson> = {};
        for (const [key, child] of Object.entries(value)) projected[key] = jsonProject(child);
        return projected;
    }
    return null;
}

function resequence(entry: ConversationEntry, index?: number): ConversationEntry {
    const sequence = sequenceOf(index ?? 0);
    return entry.kind === "message"
        ? { ...entry, message: { ...entry.message, sequence, changePts: sequence } }
        : { ...entry, sequence };
}

function sequenceOf(index: number): string {
    return String(index + 1).padStart(8, "0");
}
