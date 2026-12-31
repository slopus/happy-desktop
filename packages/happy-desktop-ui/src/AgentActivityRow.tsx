import { Fragment, useState, type CSSProperties } from "react";
import { happyAgentArtifactTypeLabel } from "happy-desktop-state";
import type {
    ConversationActivity,
    ConversationActivityPresentation,
    ConversationAgentFace,
    ConversationActivityReview,
    ConversationActivityStatus,
    ConversationFileDiff,
    ConversationJson,
    ConversationMediaItem,
    ConversationToolCall,
    HappyReference,
} from "happy-desktop-state";
import { compactCount, changeCountLabel } from "./countText";
import { ArrivingText } from "./ArrivingText";
import { Avatar } from "./Avatar";
import { ConversationMedia } from "./ConversationMedia";
import { CopyButton } from "./CopyButton";
import { codeBlockLanguage } from "./codeBlockLanguage";
import { DiffSnippet, type DiffLine, type DiffSnippetSource } from "./DiffSnippet";
import { filePreviewKind } from "./FilePreview";
import { Icon, type IconName } from "./Icon";
import { InlinePage, type InlinePageProps } from "./InlinePage";
import type { InlinePageGeometry } from "./inlinePageFit";
import { useMessageListDisclosureAnchor } from "./messageListDisclosureAnchor";
import { renderMessageMarkdown } from "./MessageMarkdown";
import { conversationMediaVisible } from "./conversationInlineLayouts";
import { messageReferencesPlainText, type MessageReferences } from "./messageReferences";
import { ArtifactTypeGlyph } from "./pages/artifacts/artifactPresentation";
import { ScrollingText } from "./ScrollingText";
import { Spinner } from "./Spinner";
import { toolCallStillGlyph } from "./toolCallStillGlyph";
import { useFileRevealMenu } from "./FileRevealMenu";
import { toolCheckoutFailureLines } from "./toolCheckoutFailures";
import { agentBriefLines } from "./agentBrief";
import { agentIdSegments, agentIdsNamed } from "./agentIdNames";
import { TypedText } from "./TypedText";
import { StickerCallBody, stickersOnly } from "./Sticker";
import { Ionicon, Octicon } from "./vectorIcons/VectorIcon";
import { usePeekLink } from "./peekLinks";
import { modelFormatOf } from "./modelViewer/modelFormat";
import { formatList, formatNumber, t } from "happy-desktop-i18n";

/**
 * Which live labels type when their value changes. This affects animation
 * only: wording, timestamps, controls, and every other piece of row content
 * stay identical across profiles.
 *
 * `arriving` types nothing: the row's verb, its subject, and what an edit
 * changed come in a character at a time whenever the row appears, the way a
 * reply arrives in the mobile app. It is for a line drawn while the reader
 * watches, never for settled history.
 */
export type ActivityMotion = "typewriter" | "verb-typed" | "calm-typed" | "calm" | "arriving";

/**
 * Content treatment independent of animation. `focused` keeps one action word
 * for the call's life, leaves copy metadata to the detail surface, and reveals
 * the tool's start time over the row's trailing edge.
 */
export type ActivityTreatment = "detailed" | "focused";

/** How a call in a run of picture-showing calls draws its pictures. */
export type AgentActivityMediaRun =
    | { readonly type: "deferred" }
    | {
          readonly type: "end";
          readonly columns: 1 | 2;
          /** Every picture of the run, in order. */
          readonly items: readonly ConversationMediaItem[];
          /** Opens one picture by its position in `items`. */
          readonly onItemOpen?: (position: number) => void;
      };

export type AgentActivityRowProps = {
    activity: ConversationActivity;
    /** Motion profile for live updates. Defaults to the historical `typewriter`. */
    motion?: ActivityMotion;
    /** Row content/chrome policy, independent of which labels animate. */
    treatment?: ActivityTreatment;
    /** Opens a tool's complete body in an owner-provided detail surface. */
    onToolSelect?: (tool: ConversationToolCall) => void;
    /**
     * Opens the workspace file a tool call worked on, in the product's file
     * viewer. A row whose tool names no single showable file offers nothing,
     * and a surface with no workspace behind it passes nothing.
     */
    onFileOpen?: (path: string) => void;
    /**
     * Opens one file a tool call presented, by its position in the call's
     * media: a picture full size, a document or file in its preview.
     */
    onMediaOpen?: (tool: ConversationToolCall, index: number) => void;
    /**
     * This call's part in a run of calls whose pictures form one grid: its
     * own pictures are drawn under a later call, or it is the last call and
     * draws the whole run's. Absent, the call draws its own.
     */
    mediaRun?: AgentActivityMediaRun;
    /**
     * This call's pictures, by index, that a reply placed in its own layout.
     * They are drawn there instead, so the call does not draw them again.
     */
    mediaPlaced?: ReadonlySet<number>;
    /** Start expanded (blueprint/tests). Otherwise rich bodies collapse by default. */
    defaultExpanded?: boolean;
    /** Controlled disclosure state for a virtualized transcript row. */
    expanded?: boolean;
    /** Reports disclosure changes so an owner can rebuild modeled row geometry. */
    onExpandedChange?: (expanded: boolean) => void;
    /**
     * Local conversation tool rows: one neutral line aligned with agent text, with
     * no inline result or expand affordance.
     */
    singleLine?: boolean;
    /** Durable event time, revealed with the row's trailing hover metadata. */
    time?: string;
    /**
     * What the Happy references in a reasoning or agent-message body read as,
     * and what a published artifact is called now and how it opens.
     */
    references?: MessageReferences;
    /**
     * The page a tool call shows inline — an artifact it follows, or a web
     * page — drawn under the call's line in place of a card. The owner decides
     * whether a call shows one and keeps its height and collapse.
     */
    inlinePage?: InlinePageProps;
    /** Shows the pack a sticker the call sent is from. */
    onStickerPackOpen?: (packId: string) => void;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

/** Max file diffs rendered per tool before an overflow note replaces the rest. */
const MAX_DIFF_FILES = 5;
/** Head/tail line budget for exec-command output before the middle is elided. */
const EXEC_HEAD_TAIL = 5;
/** Bounded JSON budget for generic tool-call arguments (chars). */
const JSON_BUDGET = 4096;
/** MCP result-row budget: dim child rows shown before an overflow note (A3). */
const MCP_RESULT_ROWS = 5;

function useExpansion(
    defaultExpanded: boolean,
    expanded: boolean | undefined,
    onExpandedChange: ((expanded: boolean) => void) | undefined,
) {
    const [ownExpanded, setOwnExpanded] = useState(defaultExpanded);
    const disclosureAnchor = useMessageListDisclosureAnchor();
    const value = expanded ?? ownExpanded;
    return [
        value,
        (next: boolean, disclosure: HTMLElement) => {
            disclosureAnchor?.(disclosure);
            if (expanded === undefined) setOwnExpanded(next);
            onExpandedChange?.(next);
        },
    ] as const;
}

export function AgentActivityTime(props: { time?: string }) {
    return props.time ? (
        <span className="happy-agent-activity__time" data-happy-desktop-ui="agent-activity-time">
            {props.time}
        </span>
    ) : null;
}

/**
 * Parses an MCP tool name (`mcp__server__tool`) into its server and tool parts.
 * Returns undefined for any name that is not an MCP invocation, so the caller
 * falls back to the generic tool rendering path.
 */
function parseMcpToolName(name: string): { server: string; tool: string } | undefined {
    if (!name.startsWith("mcp__")) return undefined;
    const parts = name.split("__");
    if (parts.length < 3) return undefined;
    return { server: parts[1]!, tool: parts.slice(2).join("__") };
}

/** Splits an MCP result into ≤`budget` dim rows, returning the overflow count. */
function mcpResultRows(display: string, budget: number): { rows: string[]; omitted: number } {
    const all = display.replace(/\n+$/, "").split("\n");
    if (all.length <= budget) return { rows: all, omitted: 0 };
    return { rows: all.slice(0, budget), omitted: all.length - budget };
}

/** Friendly tool label — mirrors the TUI `humanizeToolName` mapping (A3). */
function humanizeToolName(name: string): string {
    const words = t().conversation.activityRow.toolName;
    const explicit: Record<string, string> = {
        Agent: words.subagent,
        compact: words.contextCompaction,
        create_artifact: words.artifact,
        edit_artifact_files: words.artifactFiles,
        update_artifact: words.artifact,
        show_page: words.page,
        TaskInput: words.terminalInput,
        TaskList: words.taskList,
        TaskOutput: words.backgroundOutput,
        spawn_agent: words.startSubagent,
        wait_agent: words.waitForSubagents,
        workflow: words.workflow,
        write_stdin: words.terminalInput,
    };
    if (explicit[name]) return explicit[name]!;
    if (name.startsWith("mcp__")) {
        const parts = name.split("__");
        if (parts.length >= 3) return `${parts[1]} · ${parts.slice(2).join("__")}`;
    }
    return name
        .replace(/[_-]+/g, " ")
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .replace(/\s+/g, " ")
        .trim()
        .replace(/^./, (character) => character.toUpperCase());
}

/**
 * Tools that type into a terminal that is already running, rather than starting
 * one. Matched by name for the window before the result arrives, when the row
 * has no presentation to classify it by.
 */
const TERMINAL_INPUT_TOOL = /stdin|terminal_?input|taskinput/;
/** Happy Agent's own artifact and page tools, which name what they did themselves. */
const ARTIFACT_TOOL = /^(create_artifact|edit_artifact_files|update_artifact|show_page)$/;

/** Tools that start or message another agent, by the noun their row leads with. */
const DELEGATION_TOOL_NOUN: Readonly<Record<string, "agent" | "subtask" | "task" | "message">> = {
    create_agent: "agent",
    create_subtask: "subtask",
    create_task: "task",
    send_agent_message: "message",
    send_bot_message: "message",
    send_task_message: "message",
};

/** The word a delegation tool's row leads with. */
function delegationNoun(noun: "agent" | "subtask" | "task" | "message"): string {
    const words = t().conversation.activityRow;
    return noun === "message" ? words.verb.message : words.noun[noun];
}

/** Active/done verb for a tool by name + status (A2/A3). */
function toolVerb(
    name: string,
    status: ConversationActivityStatus,
    presentation?: ConversationActivityPresentation,
): string {
    const words = t().conversation.activityRow.verb;
    if (presentation?.type === "agentSpawn") {
        if (status === "awaitingApproval") return words.awaitingApprovalToSpawn;
        if (status === "failed") return words.failedToSpawn;
        if (status === "stopped") return words.stoppedSpawning;
        return status === "running" ? words.spawning : words.spawned;
    }
    if (status === "awaitingApproval") return words.awaitingApproval;
    if (status === "stopped") return words.stopped;
    const active = status === "running";
    const lower = name.toLowerCase();
    // A checkout says how it went, in the server's terms: one queued for the
    // next command has not been checked out yet.
    if (presentation?.type === "checkout") {
        if (status === "failed" || presentation.status === "failed") return words.failedToCheckOut;
        if (active) return words.checkingOut;
        return presentation.status === "ready" ? words.checkedOut : words.willCheckOut;
    }
    if (presentation?.type === "compaction") {
        return status === "failed" ? words.failed : active ? words.compacting : words.compacted;
    }
    if (presentation?.type === "search") return active ? words.searching : words.searched;
    if (presentation?.type === "gen_ui" || presentation?.type === "link")
        return active ? words.showing : words.showed;
    /* A read that turned out to be a picture still says it read it; every
       other call that presents files is named by what it presented. */
    if (presentation?.type === "media")
        return /(read|view)/.test(lower) ? words.read : mediaNoun(presentation.items);
    // An artifact's tools say what they did to it in their own words: the
    // generic family below would read `edit_artifact_files` as an edit of a
    // file called "Edit artifact files".
    if (
        presentation?.type === "artifact" ||
        presentation?.type === "page" ||
        ARTIFACT_TOOL.test(lower)
    ) {
        if (status === "failed") return words.failed;
        if (presentation?.type === "page" || lower === "show_page")
            return active ? words.showing : words.showed;
        if (lower === "edit_artifact_files") return active ? words.opening : words.opened;
        if (lower === "create_artifact") return active ? words.creating : words.created;
        return active ? words.updating : words.updated;
    }
    if (presentation?.type === "exploration") return active ? words.exploring : words.explored;
    // Typing into a terminal that is already running is not the same act as
    // starting one, and it is certainly not editing a file: `write_stdin` would
    // otherwise fall through to the write/edit family below and claim to have
    // edited something called "Write stdin".
    if (presentation?.type === "backgroundTerminalInteraction" || TERMINAL_INPUT_TOOL.test(lower))
        return active ? words.typing : words.typed;
    // Waiting ends when a child sends input. That expected wake-up is projected
    // as success; the verb describes the wait rather than a generic tool use.
    const still = toolCallStillGlyph(name);
    if (lower === "wait_agent" || still === "clock") return active ? words.waiting : words.waited;
    if (still === "question") return active ? words.asking : words.asked;
    if (presentation?.type === "execCommand" || /(bash|exec|shell|command|run)/.test(lower))
        return lower === "powershell" ? "PowerShell" : lower === "bash" ? "Bash" : words.shell;
    // Starting or messaging another agent is named like a command is: by what
    // it is, with the call's own words on it beside.
    const delegation = DELEGATION_TOOL_NOUN[lower];
    if (delegation) return status === "failed" ? words.failed : delegationNoun(delegation);
    if (/(grep|find|glob|^ls$|list|search)/.test(lower))
        return active ? words.exploring : words.explored;
    if (/(read|view|cat|open)/.test(lower)) return active ? words.reading : words.read;
    if (/(write|edit|patch|update|apply)/.test(lower)) return active ? words.editing : words.edited;
    return active ? words.tool : words.used;
}

/** Whether `toolVerb` gave the word for a tool it has no word for. */
function genericVerb(verb: string): boolean {
    const words = t().conversation.activityRow.verb;
    return verb === words.tool || verb === words.used;
}

/**
 * The kind of step an activity was, in the word its focused row leads with
 * once it is done: "Read", "Edit", "Bash". A tool with no such word is named
 * by its own name, and a step the producer labeled by that label. How the step
 * ended is left out, so a failed read is still a read. It is what a summary of
 * several steps counts them by.
 */
export function agentActivityKindName(activity: ConversationActivity): string | undefined {
    if (activity.kind === "labeled") return activity.label;
    if (activity.kind !== "tool") return undefined;
    const tool = activity.tool;
    if (tool.plugin !== undefined) return tool.plugin.name;
    const verb = toolVerbFocused(toolVerb(tool.toolName, "success", tool.presentation));
    return genericVerb(verb) ? humanizeToolName(tool.toolName) : verb;
}

/** Turns the lifecycle word into the stable action label used by focused rows. */
function toolVerbFocused(verb: string): string {
    const words = t().conversation.activityRow.verb;
    if (verb === words.exploring || verb === words.explored) return words.explore;
    if (verb === words.typing || verb === words.typed) return words.type;
    if (verb === words.reading) return words.read;
    if (verb === words.editing || verb === words.edited) return words.edit;
    if (verb === words.waiting || verb === words.waited) return words.wait;
    if (verb === words.asking || verb === words.asked) return words.ask;
    if (verb === words.used) return words.tool;
    if (verb === words.created) return words.create;
    if (verb === words.updated) return words.update;
    return verb;
}

/**
 * Tool → the glyph saying what kind of work it was, whether or not it
 * succeeded. Commands use Octicons `code`, and file edits use Ionicons
 * `document-outline`; the remaining tool families use the curated vocabulary.
 */
type ToolGlyph =
    | { set: "house"; name: IconName }
    | {
          set: "ionicons";
          name: "document-outline" | "film-outline" | "terminal-outline" | "layers-outline";
      }
    | { set: "octicons"; name: "code" };

function toolGlyph(
    name: string,
    presentation: ConversationActivityPresentation | undefined,
): ToolGlyph {
    const still = toolCallStillGlyph(name);
    if (still !== undefined) return { set: "house", name: still };
    if (presentation?.type === "agentSpawn") return { set: "house", name: "agents" };
    if (presentation?.type === "compaction") return { set: "house", name: "filter" };
    if (presentation?.type === "search") return { set: "house", name: "globe" };
    if (presentation?.type === "exploration") return { set: "house", name: "search" };
    if (presentation?.type === "fileDiff") return { set: "ionicons", name: "document-outline" };
    if (presentation?.type === "artifact") return { set: "house", name: "package" };
    if (presentation?.type === "space") return { set: "ionicons", name: "layers-outline" };
    if (presentation?.type === "link") return { set: "house", name: "link" };
    if (presentation?.type === "gen_ui") return { set: "house", name: "image" };
    if (presentation?.type === "page") return { set: "house", name: "globe" };
    if (presentation?.type === "checkout") return { set: "house", name: "repository" };
    if (presentation?.type === "media")
        return presentation.items.some((item) => item.kind === "image")
            ? { set: "house", name: "image" }
            : presentation.items.some((item) => item.kind === "video")
              ? { set: "ionicons", name: "film-outline" }
              : presentation.items.some((item) => mediaItemKind(item) === "model")
                ? { set: "house", name: "model" }
                : { set: "ionicons", name: "document-outline" };
    const lower = name.toLowerCase();
    // Typing into a running terminal gets the terminal itself, so it is not
    // mistaken for the command that started one or for a file edit.
    if (presentation?.type === "backgroundTerminalInteraction" || TERMINAL_INPUT_TOOL.test(lower))
        return { set: "ionicons", name: "terminal-outline" };
    if (presentation?.type === "execCommand") return { set: "octicons", name: "code" };
    if (/(bash|exec|shell|command|run)/.test(lower)) return { set: "octicons", name: "code" };
    if (DELEGATION_TOOL_NOUN[lower]) return { set: "house", name: "agents" };
    if (/(grep|find|glob|^ls$|list|search)/.test(lower)) return { set: "house", name: "search" };
    if (/(read|view|cat|open)/.test(lower)) return { set: "house", name: "doc" };
    if (/(write|edit|patch|update|apply)/.test(lower))
        return { set: "ionicons", name: "document-outline" };
    if (/(fetch|http|web|url|browser)/.test(lower)) return { set: "house", name: "globe" };
    if (/(task|todo|plan)/.test(lower)) return { set: "house", name: "tasks" };
    if (/(agent|spawn|subagent|workflow)/.test(lower)) return { set: "house", name: "agents" };
    return { set: "house", name: "zap" };
}

function ToolIcon(props: { glyph: ToolGlyph }) {
    if (props.glyph.set === "ionicons") return <Ionicon name={props.glyph.name} size={12} />;
    if (props.glyph.set === "octicons") return <Octicon name={props.glyph.name} size={12} />;
    return <Icon name={props.glyph.name} size={12} />;
}

/**
 * Retypes a tool label whenever this row's projected text changes.
 *
 * `typeFirst` also types the text the label opens with. A subject only retypes
 * when it changes, and whether a command ever changes is decided by the wire —
 * arguments that streamed in arrive as several values and type, the same
 * command delivered whole arrives once and does not. Rows that are live when
 * they appear ask for the first value to type too, so the same act looks the
 * same either way.
 */
function AgentActivityChangingText(props: {
    value: string;
    typed?: boolean;
    typeFirst?: boolean;
    /** The label arrives a character at a time, `lead` characters into its line. */
    arriving?: { readonly lead: number };
}) {
    return props.arriving ? (
        <ArrivingText
            data-happy-desktop-ui="agent-activity-changing-text"
            lead={props.arriving.lead}
            value={props.value}
        />
    ) : (props.typed ?? true) ? (
        <TypedText
            data-happy-desktop-ui="agent-activity-changing-text"
            {...(props.typeFirst ? { typeInitial: true } : {})}
            value={props.value}
        />
    ) : (
        <span
            className="happy-agent-activity__still-text"
            data-happy-desktop-ui="agent-activity-changing-text"
        >
            {props.value}
        </span>
    );
}

function explorationSummary(
    presentation: Extract<ConversationActivityPresentation, { type: "exploration" }>,
): string {
    const operations = presentation.operations;
    if (operations.every((operation) => operation.kind === "read")) {
        return formatList(
            [
                ...new Set(
                    operations.flatMap((operation) =>
                        operation.kind === "read" ? [operation.name] : [],
                    ),
                ),
            ],
            { type: "unit", style: "short" },
        );
    }
    const words = t().conversation.activityRow.exploration;
    return operations
        .map((operation) => {
            if (operation.kind === "list") return words.list({ target: operation.target });
            if (operation.kind === "read") return words.read({ name: operation.name });
            const detail =
                operation.query !== undefined && operation.path !== undefined
                    ? words.queryIn({ query: operation.query, path: operation.path })
                    : (operation.query ?? operation.path ?? operation.command);
            return words.search({ detail });
        })
        .join(" · ");
}

function compactionSummary(
    presentation: Extract<ConversationActivityPresentation, { type: "compaction" }>,
): string {
    const before = presentation.tokensBefore;
    const after = presentation.tokensAfter;
    const words = t().conversation.activityRow.compaction;
    if (before === undefined) {
        return after === undefined
            ? words.context
            : words.contextTo({ after: contextTokenCount(after) });
    }
    return after === undefined
        ? words.contextFrom({ before: contextTokenCount(before) })
        : words.contextChange({
              before: contextTokenCount(before),
              after: contextTokenCount(after),
          });
}

/** Context occupancy keeps one useful decimal deeper into the thousands than a file count. */
function contextTokenCount(tokens: number): string {
    if (tokens < 1_000) return String(Math.max(0, Math.round(tokens)));
    const thousands = tokens / 1_000;
    return t().conversation.count.thousands({
        value: formatNumber(thousands < 100 ? thousands : Math.round(thousands), {
            maximumFractionDigits: 1,
            useGrouping: false,
        }),
    });
}

/**
 * What a call presented, as the row's leading word: the kind its files share,
 * counted, or "Files" for a mix.
 */
function mediaNoun(
    items: Extract<ConversationActivityPresentation, { type: "media" }>["items"],
): string {
    const kinds = new Set(items.map(mediaItemKind));
    const plural = items.length > 1;
    const words = t().conversation.activityRow.noun;
    if (kinds.size !== 1) return words.files;
    switch (kinds.values().next().value) {
        case "model":
            return plural ? words.models : words.model;
        case "image":
            return plural ? words.images : words.image;
        case "video":
            return plural ? words.videos : words.video;
        case "document":
            return plural ? words.documents : words.document;
        default:
            return plural ? words.files : words.file;
    }
}

/** What one presented item is: its declared kind, or a 3D model, which arrives as a file. */
function mediaItemKind(
    item: Extract<ConversationActivityPresentation, { type: "media" }>["items"][number],
): Extract<ConversationActivityPresentation, { type: "media" }>["items"][number]["kind"] | "model" {
    return item.kind === "file" && modelFormatOf(item) !== undefined ? "model" : item.kind;
}

/** Status → semantic dot tone: warning while active/awaiting, error on stop/fail. */
function statusTone(status: ConversationActivityStatus): "success" | "warning" | "error" {
    if (status === "success") return "success";
    if (status === "failed" || status === "stopped") return "error";
    return "warning";
}

function diffVerb(kind: ConversationFileDiff["kind"]): string {
    const words = t().conversation.activityRow.verb;
    if (kind === "add") return words.added;
    if (kind === "delete") return words.deleted;
    return words.edited;
}

/**
 * What was typed into a terminal, on one line. Terminal input is mostly control
 * characters and newlines, which paint as nothing at all: an interrupt would
 * otherwise be an empty row. Control codes are shown the way a terminal echoes
 * them, and a multi-line paste keeps its first line with the rest counted.
 */
function terminalInputSummary(input: string): string {
    const visible = input
        .replaceAll("\r\n", "\n")
        .replace(/\n+$/, "")
        // eslint-disable-next-line no-control-regex -- Terminal input is exactly where control codes arrive, and they must be made visible rather than filtered out.
        .replaceAll(/[\u0000-\u001F\u007F]/g, (character) =>
            character === "\n"
                ? "\n"
                : `^${String.fromCharCode(character.charCodeAt(0) ^ 0x40).toUpperCase()}`,
        );
    if (visible.length === 0) return "";
    const lines = visible.split("\n");
    return lines.length > 1
        ? t().conversation.activityRow.terminalInputMore({
              first: lines[0]!,
              count: lines.length - 1,
          })
        : lines[0]!;
}

function fileName(path: string): string {
    const normalized = path.replaceAll("\\", "/");
    return normalized.slice(normalized.lastIndexOf("/") + 1) || path;
}

/** One string argument of a call, when it has one by that name. */
function argumentString(
    argumentsValue: ConversationToolCall["arguments"],
    key: string,
): string | undefined {
    if (typeof argumentsValue !== "object" || argumentsValue === null) return undefined;
    if (Array.isArray(argumentsValue)) return undefined;
    const value = (argumentsValue as Record<string, ConversationJson>)[key];
    return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;
}

/** A tool's done and active verbs, by their names in the catalog. */
type VerbPair = readonly [ActivityVerb, ActivityVerb];
type ActivityVerb = keyof ReturnType<typeof t>["conversation"]["activityRow"]["verb"];

/** The tools that write into an artifact, and what each did. Their `path` is a file of the artifact. */
const ARTIFACT_FILE_VERBS: Readonly<Record<string, VerbPair>> = {
    write_artifact_file: ["wrote", "writing"],
    edit_artifact_file: ["edited", "editing"],
    edit_artifact_files: ["edited", "editing"],
    update_artifact: ["updated", "updating"],
};

const SPACE_VERBS: Readonly<Record<string, VerbPair>> = {
    create_space: ["created", "creating"],
    save_space_draft: ["savedDraftOf", "savingDraftOf"],
    publish_space: ["published", "publishing"],
    share_space: ["shared", "sharing"],
    discard_space_draft: ["discardedDraftOf", "discardingDraftOf"],
    fork_space: ["forked", "forking"],
    read_space: ["read", "reading"],
    join_space: ["joined", "joining"],
    leave_space: ["left", "leaving"],
};

/** File tools whose result arrives as a diff; until it does, their own path says what they touch. */
const FILE_WRITE_VERBS: Readonly<Record<string, VerbPair>> = {
    edit: ["edited", "editing"],
    multiedit: ["edited", "editing"],
    edit_file: ["edited", "editing"],
    notebookedit: ["edited", "editing"],
    write: ["wrote", "writing"],
    write_file: ["wrote", "writing"],
};

/** What an artifact type is called in a sentence about it; nothing for one with no common name. */
const ARTIFACT_NOUN: Readonly<
    Record<string, "preview" | "document" | "image" | "video" | "model">
> = {
    html: "preview",
    markdown: "document",
    image: "image",
    video: "video",
    model: "model",
};

/**
 * What a call did, said the way a person would say it: a verb and its object
 * in plain words, such as "Read VoiceBar.tsx" or "Told Steve". Read from the
 * tool and its own arguments; the raw call stays in the row's body. Only a
 * call that is running or done is told this way: one that failed, stopped, or
 * waits for approval keeps its status word, which is the louder fact.
 */
function toolAction(
    tool: ConversationToolCall,
    presentation: ConversationActivityPresentation | undefined,
    summary: string | undefined,
    references: MessageReferences | undefined,
): { verb: string; subject: string } | undefined {
    if (tool.failed || (tool.status !== "running" && tool.status !== "success")) return undefined;
    // A checkout names its repository and branch, whatever the call called itself.
    if (presentation?.type === "checkout") return undefined;
    const running = tool.status === "running";
    const words = t().conversation.activityRow;
    const said = (done: ActivityVerb, active: ActivityVerb, subject: string) => ({
        verb: words.verb[running ? active : done],
        subject,
    });
    const lower = tool.toolName.toLowerCase();
    // A description already says the action; do not prepend another verb.
    if (
        summary !== undefined &&
        (tool.summaryKind === "description" ||
            presentation?.type === "execCommand" ||
            /^(bash|exec_command|shell)$/.test(lower))
    )
        return { verb: "", subject: summary };
    if (
        presentation?.type === "exploration" &&
        presentation.operations.every((operation) => operation.kind === "read")
    ) {
        const names = [
            ...new Set(
                presentation.operations.flatMap((operation) =>
                    operation.kind === "read" ? [fileName(operation.name)] : [],
                ),
            ),
        ];
        if (names.length > 0)
            return said("read", "reading", formatList(names, { type: "unit", style: "short" }));
    }
    if (presentation === undefined && /^(read|read_file|view)$/.test(lower)) {
        const file = argumentFilePath(tool.arguments);
        return said("read", "reading", file === undefined ? words.subject.aFile : fileName(file));
    }
    // Files being shown, before what they presented arrives, are named by
    // their paths: the first, and how many more.
    const presentedKey = presentation === undefined ? PRESENTED_FILES_ARGUMENT[lower] : undefined;
    if (presentedKey !== undefined) {
        const files = argumentStrings(tool.arguments, presentedKey);
        const first = files[0] ?? argumentFilePath(tool.arguments);
        return said(
            "showed",
            "showing",
            first === undefined
                ? words.subject.aFile
                : files.length > 1
                  ? words.subject.fileAndMore({
                        name: fileName(first),
                        count: String(files.length - 1),
                    })
                  : fileName(first),
        );
    }
    if (presentation === undefined && lower === "create_artifact") {
        const title = argumentString(tool.arguments, "title");
        return said("created", "creating", title ?? words.subject.anArtifact);
    }
    const spaceVerb = SPACE_VERBS[lower];
    if (spaceVerb) {
        const title =
            presentation?.type === "space" && "title" in presentation.space
                ? presentation.space.title.trim()
                : argumentString(tool.arguments, "title");
        return said(spaceVerb[0], spaceVerb[1], title || words.subject.aSpace);
    }
    // An edit or a command still being written, before its diff or output
    // arrives, says what it is about from what its arguments hold so far.
    const fileVerb = presentation === undefined ? FILE_WRITE_VERBS[lower] : undefined;
    if (fileVerb !== undefined) {
        const file = argumentFilePath(tool.arguments);
        return said(
            fileVerb[0],
            fileVerb[1],
            file === undefined ? words.subject.aFile : fileName(file),
        );
    }
    if (presentation === undefined && /^(bash|exec_command|shell)$/.test(lower)) {
        const description = argumentString(tool.arguments, "description");
        if (description !== undefined) return { verb: "", subject: description };
        const command = argumentString(tool.arguments, "command");
        return said("ran", "running", command === undefined ? words.subject.aCommand : command);
    }
    if (presentation?.type === "artifact" && lower === "create_artifact") {
        const noun = ARTIFACT_NOUN[presentation.artifactType];
        // The live title once it has been read, else the one it was published with.
        const view = references?.view({ kind: "artifact", id: presentation.artifactId });
        const title =
            view?.type === "link" && !view.reading && view.label.trim()
                ? view.label.trim()
                : presentation.title.trim();
        return said(
            "created",
            "creating",
            !title
                ? words.subject.anArtifact
                : noun === undefined
                  ? title
                  : words.subject.artifactNamed({ noun, title }),
        );
    }
    const artifactVerb = presentation === undefined ? ARTIFACT_FILE_VERBS[lower] : undefined;
    if (artifactVerb !== undefined) {
        const id = argumentString(tool.arguments, "artifactId");
        const view = id === undefined ? undefined : references?.view({ kind: "artifact", id });
        return said(
            artifactVerb[0],
            artifactVerb[1],
            view?.type === "link" && view.label.trim()
                ? view.label.trim()
                : words.subject.anArtifact,
        );
    }
    if (lower === "list_client_tools")
        return {
            verb: "",
            subject: running ? words.clientTool.listing : words.clientTool.listed,
        };
    if (lower === "call_client_tool") {
        const called = clientToolCalled(tool);
        return {
            verb: "",
            subject: running
                ? words.clientTool.using({ tool: called })
                : words.clientTool.used({ tool: called }),
        };
    }
    if (lower === "list_teammates")
        return said("checked", "checking", words.subject.whoIsOnTheTeam);
    if (lower === "notify_teammate") {
        const id = argumentString(tool.arguments, "userId");
        const label =
            id === undefined ? undefined : references?.view({ kind: "user", id }).label.trim();
        const name = label?.replace(/^@/, "");
        return said(
            "told",
            "telling",
            name === undefined || name.length === 0 || name === "…"
                ? words.subject.aTeammate
                : name,
        );
    }
    return undefined;
}

/**
 * What an agent called in one of the reader's apps, such as "Open web page",
 * with the site for a web address. The app names its own tools, so this is the
 * tool's name in plain words. It says the tool was used and not that the act
 * was done, since the reader may have refused it.
 */
function clientToolCalled(tool: ConversationToolCall): string {
    const name = humanizeToolName(argumentString(tool.arguments, "tool") ?? tool.toolName);
    const given =
        typeof tool.arguments === "object" &&
        tool.arguments !== null &&
        !Array.isArray(tool.arguments)
            ? (tool.arguments as Record<string, ConversationJson>).arguments
            : undefined;
    const url = given === undefined ? undefined : argumentString(given, "url");
    if (url === undefined || !/^https:\/\//i.test(url) || !URL.canParse(url)) return name;
    return `${name} · ${new URL(url).host}`;
}

/** The tools that show files, by the argument their list of paths arrives under. */
const PRESENTED_FILES_ARGUMENT: Readonly<Record<string, string>> = {
    show_file: "paths",
    present_files: "filepaths",
};

/** The nonblank strings of one list argument of a call, in order; none when it has no such list. */
function argumentStrings(argumentsValue: ConversationToolCall["arguments"], key: string): string[] {
    if (typeof argumentsValue !== "object" || argumentsValue === null) return [];
    if (Array.isArray(argumentsValue)) return [];
    const value = (argumentsValue as Record<string, ConversationJson>)[key];
    if (!Array.isArray(value)) return [];
    return value.flatMap((entry) =>
        typeof entry === "string" && entry.trim().length > 0 ? [entry.trim()] : [],
    );
}

/** Argument names the file-reading and file-writing tools carry a path under. */
const FILE_PATH_ARGUMENTS = ["file_path", "filePath", "path", "notebook_path"] as const;

/**
 * The one workspace file a tool call is about, when it is about exactly one and
 * Happy can show it. A multi-file edit has no single answer, and a tool whose
 * subject is an archive or a binary would only open on "no preview", so both
 * report nothing rather than offering a click that goes nowhere.
 */
function toolFilePath(tool: ConversationToolCall): string | undefined {
    const candidate = toolSubjectPath(tool);
    if (candidate === undefined) return undefined;
    return filePreviewKind(candidate) === "binary" ? undefined : candidate;
}

/** The one workspace file a tool call is about, whatever kind of file it is. */
function toolSubjectPath(tool: ConversationToolCall): string | undefined {
    // An artifact's own files are not the workspace's; the artifact opens them.
    if (ARTIFACT_FILE_VERBS[tool.toolName.toLowerCase()] !== undefined) return undefined;
    const presentation = tool.presentation;
    const candidate =
        presentation?.type === "fileDiff"
            ? presentation.files.length === 1
                ? presentation.files[0]!.path
                : undefined
            : argumentFilePath(tool.arguments);
    return candidate === undefined || candidate.trim().length === 0 ? undefined : candidate;
}

/**
 * What a scheduled wait is waiting for, in the words its own arguments use:
 * `wait_until`'s date, or `wait`'s duration as text or as one count per unit.
 */
function waitSubject(tool: ConversationToolCall): string | undefined {
    const args = tool.arguments;
    if (typeof args !== "object" || args === null || Array.isArray(args)) return undefined;
    const fields = args as Record<string, ConversationJson>;
    const words = t().conversation.activityRow.subject;
    if (tool.toolName === "wait_until") {
        const at = fields.at;
        return typeof at === "string" || typeof at === "number"
            ? words.until({ at: String(at) })
            : undefined;
    }
    if (typeof fields.duration === "string" && fields.duration.trim().length > 0)
        return words.forDuration({ duration: fields.duration.trim() });
    const parts = (["days", "hours", "minutes", "seconds"] as const).flatMap((unit) => {
        const count = fields[unit];
        return typeof count === "number" && count > 0 ? [words[unit]({ count })] : [];
    });
    return parts.length > 0
        ? words.forDuration({ duration: formatList(parts, { type: "unit", style: "narrow" }) })
        : undefined;
}

function argumentFilePath(argumentsValue: ConversationToolCall["arguments"]): string | undefined {
    if (typeof argumentsValue !== "object" || argumentsValue === null) return undefined;
    if (Array.isArray(argumentsValue)) return undefined;
    for (const key of FILE_PATH_ARGUMENTS) {
        const value = (argumentsValue as Record<string, ConversationJson>)[key];
        if (typeof value === "string" && value.trim().length > 0) return value;
    }
    return undefined;
}

function diffCounts(file: ConversationFileDiff): { added: number; deleted: number } {
    if (file.added !== undefined || file.deleted !== undefined)
        return { added: file.added ?? 0, deleted: file.deleted ?? 0 };
    let added = 0;
    let deleted = 0;
    for (const hunk of file.hunks)
        for (const line of hunk.lines) {
            if (line.kind === "add") added += 1;
            else if (line.kind === "delete") deleted += 1;
        }
    return { added, deleted };
}

/**
 * A created file as the file it is: its lines as one text, highlighted in the
 * language the producer named or the one its path implies.
 */
function createdFileSource(file: ConversationFileDiff): DiffSnippetSource {
    const lang = codeBlockLanguage(file.language);
    return {
        name: file.path,
        text: file.hunks.flatMap((hunk) => hunk.lines.map((line) => line.text)).join("\n"),
        ...(lang === undefined ? {} : { lang }),
    };
}

/** Flattens a file's hunks into numbered DiffSnippet lines with `@@` meta rows. */
function diffLines(file: ConversationFileDiff): DiffLine[] {
    const lines: DiffLine[] = [];
    file.hunks.forEach((hunk, index) => {
        if (file.hunks.length > 1 || index > 0)
            lines.push({
                kind: "meta",
                text: `@@ -${hunk.oldStart} +${hunk.newStart} @@`,
            });
        let oldLine = hunk.oldStart;
        let newLine = hunk.newStart;
        for (const line of hunk.lines) {
            if (line.kind === "add") {
                lines.push({ kind: "add", number: newLine, text: line.text });
                newLine += 1;
            } else if (line.kind === "delete") {
                lines.push({ kind: "del", number: oldLine, text: line.text });
                oldLine += 1;
            } else {
                lines.push({ kind: "context", number: newLine, text: line.text });
                oldLine += 1;
                newLine += 1;
            }
        }
    });
    return lines;
}

/** Keep the first and last `budget` lines, eliding the middle with a count note. */
function headTail(text: string, budget: number): { lines: string[]; omitted: number } {
    const all = text.replace(/\n+$/, "").split("\n");
    if (all.length <= budget * 2) return { lines: all, omitted: 0 };
    return {
        lines: [...all.slice(0, budget), ...all.slice(all.length - budget)],
        omitted: all.length - budget * 2,
    };
}

/**
 * Whether a tool's arguments have anything to show, answered without
 * serializing them. A call still being generated grows its arguments with every
 * frame of the stream, and the row only asks this to decide whether it can be
 * opened at all — so the question is settled from the shape rather than from a
 * string the row is about to throw away.
 */
function jsonPresent(value: ConversationJson): boolean {
    if (value === null) return false;
    if (Array.isArray(value)) return value.length > 0;
    if (typeof value === "object") return Object.keys(value).length > 0;
    return true;
}

function boundedJson(value: ConversationJson): string | undefined {
    if (!jsonPresent(value)) return undefined;
    const text = JSON.stringify(value, null, 2);
    return text.length > JSON_BUDGET
        ? `${text.slice(0, JSON_BUDGET)}\n${t().conversation.activityRow.truncated}`
        : text;
}

function ChildRow(props: {
    tone?: "muted" | "error";
    /** A tool's output rather than its description: find passes over it. */
    output?: boolean;
    /** Cut to one line, with the whole text on hover. */
    oneLine?: string;
    children: React.ReactNode;
}) {
    return (
        <div
            className="happy-agent-activity__child"
            data-find-skip={props.output ? "" : undefined}
            data-one-line={props.oneLine ? "" : undefined}
            data-tone={props.tone ?? "muted"}
            title={props.oneLine}
            data-happy-desktop-ui="agent-activity-child"
        >
            <span aria-hidden="true" className="happy-agent-activity__child-marker">
                └
            </span>
            <span
                className="happy-agent-activity__child-text"
                data-happy-desktop-ui="agent-activity-child-text"
            >
                {props.children}
            </span>
        </div>
    );
}

function PermissionReviewRow(props: { review: ConversationActivityReview }) {
    const { review } = props;
    const words = t().conversation.activityRow;
    const title =
        review.decision === "allow"
            ? words.review.approved
            : review.decision === "deny"
              ? words.review.denied
              : words.verb.awaitingApproval;
    return (
        <div className="happy-agent-activity__review" data-happy-desktop-ui="agent-activity-review">
            <span aria-hidden="true" className="happy-agent-activity__child-marker">
                └
            </span>
            <span className="happy-agent-activity__review-body">
                <span
                    className="happy-agent-activity__review-title"
                    data-happy-desktop-ui="agent-activity-review-title"
                >
                    {title} · {review.action}
                </span>
                <span className="happy-agent-activity__review-reason">{review.reason}</span>
                <span
                    className="happy-agent-activity__review-risk"
                    data-risk={review.risk}
                    data-happy-desktop-ui="agent-activity-review-risk"
                >
                    {words.review.risk({
                        risk: t().conversation.risk.level({ risk: review.risk }),
                    })}
                </span>
            </span>
        </div>
    );
}

/**
 * One tool invocation: a rich body chosen by `presentation` (file diff, exec
 * command, background-terminal interaction) with a generic header + result/args
 * fallback. A colored status dot and verb encode running/awaiting-approval/
 * success/failed/stopped, and a pending `review` renders an inline "Awaiting
 * approval" child line. Collapse/expand of the rich body is the only local UI
 * state; every value comes from props.
 */
function AgentToolActivity(props: {
    tool: ConversationToolCall;
    defaultExpanded?: boolean;
    expanded?: boolean;
    onExpandedChange?: (expanded: boolean) => void;
    motion?: ActivityMotion;
    treatment?: ActivityTreatment;
    onSelect?: (tool: ConversationToolCall) => void;
    onFileOpen?: (path: string) => void;
    onMediaOpen?: (tool: ConversationToolCall, index: number) => void;
    mediaRun?: AgentActivityMediaRun;
    mediaPlaced?: ReadonlySet<number>;
    references?: MessageReferences;
    inlinePage?: InlinePageProps;
    /** Shows the pack a sticker the call sent is from. */
    onStickerPackOpen?: (packId: string) => void;
    singleLine?: boolean;
    time?: string;
}) {
    const { tool } = props;
    // Older Cloud summaries still carry the command or the files. Keep these
    // in Preview, even when the server has not learned to send just the label.
    const compact =
        props.singleLine &&
        tool.details !== undefined &&
        (tool.presentation === undefined ||
            tool.presentation.type === "execCommand" ||
            tool.presentation.type === "fileDiff" ||
            tool.presentation.type === "search" ||
            tool.presentation.type === "exploration" ||
            tool.presentation.type === "backgroundTerminalInteraction");
    const presentation = compact ? undefined : tool.presentation;
    /* What this call draws under its line: its files, less any a reply placed. */
    const mediaVisible =
        presentation?.type === "media"
            ? conversationMediaVisible(presentation.items, presentation.layout, props.mediaPlaced)
            : undefined;
    const [expanded, setExpanded] = useExpansion(
        props.defaultExpanded ?? false,
        props.expanded,
        props.onExpandedChange,
    );
    const singleLine = props.singleLine ?? false;
    /* A card the agent showed is the reply's own content, not a step of the
       work: drawn alone, with no line naming the call above it. */
    const contentOnly =
        (presentation?.type === "gen_ui" && props.inlinePage !== undefined) ||
        props.inlinePage?.geometry.alone === true ||
        (presentation?.type === "media" && stickersOnly(presentation.items));
    const running = tool.status === "running";
    /* A call that holds the turn open without working — a scheduled wait, a
       question for the reader — keeps its still glyph while it runs. */
    const stillGlyph = toolCallStillGlyph(tool.toolName);
    const spinning = running && stillGlyph === undefined;
    const motion = props.motion ?? "typewriter";
    const focused = props.treatment === "focused";
    const verbTyped = motion === "typewriter" || motion === "verb-typed";
    /** The subject types only in the profiles that type it. */
    const subjectTyped = motion === "typewriter" || motion === "calm-typed";

    const tone = singleLine ? "neutral" : statusTone(tool.status);

    // MCP tool calls (`mcp__server__tool`) have no protocol presentation; the TUI
    // derives their block at render time from the name, arguments, and result. We
    // do the same, but only when no richer presentation (diff/exec) applies.
    const mcp = presentation ? undefined : parseMcpToolName(tool.toolName);
    /* The agent a spawn made, once the window knows it, which a click opens
       where this reader may. */
    const spawned =
        presentation?.type === "agentSpawn" && !tool.failed && tool.status !== "failed"
            ? presentation.agent
            : undefined;
    const spawnedId = presentation?.type === "agentSpawn" ? presentation.agentId : undefined;
    const references = props.references;
    const spawnedOpen =
        spawned !== undefined &&
        spawnedId !== undefined &&
        references !== undefined &&
        references.view({ kind: "agent", id: spawnedId }).type === "link"
            ? () => references.open({ kind: "agent", id: spawnedId })
            : undefined;

    /* The call's own few words, with any agent it names by ID read as that
       agent's name. */
    const summary =
        tool.summary === undefined ? undefined : agentIdsNamed(tool.summary, props.references);
    let primaryText: string;
    let stats: { added: number; deleted: number } | undefined;
    let verb: string;
    const words = t().conversation.activityRow;
    /** The row's one word is the tool's own name, said as plain words rather than typed out. */
    let named = false;
    if (compact && summary === undefined && !mcp && !stillGlyph && !tool.plugin && !tool.brief) {
        verb = humanizeToolName(tool.toolName);
        named = true;
        primaryText = "";
    } else if (mcp) {
        verb = toolVerb(tool.toolName, tool.status, presentation);
        primaryText = `${mcp.server} · ${mcp.tool}`;
    } else if (presentation?.type === "agentSpawn" && spawned !== undefined) {
        /* The agent it made, by its own name, then what it was asked and the
           model it runs on. */
        verb = spawned.name;
        named = true;
        primaryText = [summary === spawned.name ? undefined : summary, presentation.model?.name]
            .filter(Boolean)
            .join(" · ");
    } else if (presentation?.type === "agentSpawn") {
        verb = toolVerb(tool.toolName, tool.failed ? "failed" : tool.status, presentation);
        primaryText =
            summary ??
            (presentation.model
                ? words.subject.modelSubAgent({ model: presentation.model.name })
                : words.subject.subAgent);
    } else if (presentation?.type === "compaction") {
        verb = toolVerb(tool.toolName, tool.status, presentation);
        primaryText = compactionSummary(presentation);
    } else if (presentation?.type === "search") {
        verb = toolVerb(tool.toolName, tool.status, presentation);
        primaryText = presentation.query;
    } else if (presentation?.type === "media") {
        verb = toolVerb(tool.toolName, tool.status, presentation);
        primaryText = formatList(
            presentation.items.map((item) => item.name),
            { type: "unit", style: "short" },
        );
    } else if (presentation?.type === "artifact") {
        verb = toolVerb(tool.toolName, tool.status, presentation);
        primaryText = presentation.shows === "latest" ? presentation.title : words.subject.artifact;
    } else if (presentation?.type === "gen_ui") {
        verb = toolVerb(tool.toolName, tool.status, presentation);
        primaryText = words.subject.ui;
    } else if (presentation?.type === "link") {
        verb = toolVerb(tool.toolName, tool.status, presentation);
        primaryText = presentation.title;
    } else if (presentation?.type === "checkout") {
        verb = toolVerb(tool.toolName, tool.failed ? "failed" : tool.status, presentation);
        primaryText = `${presentation.repository} · ${presentation.branch}`;
    } else if (presentation?.type === "page") {
        verb = toolVerb(tool.toolName, tool.status, presentation);
        primaryText = presentation.url;
    } else if (presentation?.type === "exploration") {
        verb = toolVerb(tool.toolName, tool.status, presentation);
        primaryText = explorationSummary(presentation);
    } else if (presentation?.type === "fileDiff") {
        const first = presentation.files[0];
        // The counts are the whole operation's, so a row that names one file
        // must be about one file; more than one reads as how many.
        const fileCount =
            new Set(presentation.files.map((file) => file.path)).size +
            (presentation.omittedFiles ?? 0);
        verb =
            fileCount > 1
                ? words.verb.edited
                : first
                  ? diffVerb(first.kind)
                  : toolVerb(tool.toolName, tool.status, presentation);
        primaryText =
            fileCount > 1
                ? words.subject.files({ count: fileCount })
                : first
                  ? fileName(first.path)
                  : humanizeToolName(tool.toolName);
        stats = presentation.files.reduce(
            (total, file) => {
                const counts = diffCounts(file);
                return {
                    added: total.added + counts.added,
                    deleted: total.deleted + counts.deleted,
                };
            },
            { added: 0, deleted: 0 },
        );
    } else if (presentation?.type === "execCommand") {
        verb = toolVerb(tool.toolName, tool.status, presentation);
        primaryText = summary ?? presentation.command;
    } else if (presentation?.type === "backgroundTerminalInteraction") {
        verb = toolVerb(tool.toolName, tool.status, presentation);
        // What was typed, not the command that started the terminal: several
        // interactions with one background task all carry the same command, so
        // showing that made a run of rows read as the same thing happening over
        // and over. The command is context, and it moves into the body below.
        primaryText = terminalInputSummary(presentation.input) || presentation.command;
    } else if (
        summary === undefined &&
        stillGlyph === undefined &&
        genericVerb(toolVerb(tool.toolName, tool.status, presentation))
    ) {
        /* A tool the row knows nothing about is named by what it is, in the
           row's own words: "Discover work", not "Tool" over its name in code. */
        verb =
            tool.toolName === "call_client_tool"
                ? clientToolCalled(tool)
                : humanizeToolName(tool.toolName);
        named = true;
        primaryText = "";
    } else {
        verb = toolVerb(tool.toolName, tool.status, presentation);
        primaryText =
            tool.toolName.toLowerCase() === "wait_agent"
                ? words.subject.forSubagents
                : stillGlyph === "question"
                  ? words.subject.aQuestion
                  : ((stillGlyph === "clock" ? waitSubject(tool) : undefined) ??
                    summary ??
                    humanizeToolName(tool.toolName));
    }
    // Rich bodies retain their data, links, and diff counts; their label still
    // comes from the call's explicit description, including on a failed call.
    if (
        !mcp &&
        summary !== undefined &&
        tool.summaryKind === "description" &&
        presentation?.type !== "checkout"
    ) {
        primaryText = summary;
        verb =
            tool.status === "stopped"
                ? words.verb.stopped
                : tool.failed || tool.status === "failed"
                  ? words.verb.failed
                  : tool.status === "awaitingApproval"
                    ? words.verb.awaitingApproval
                    : "";
    }
    // A plugin's call leads with the plugin, then what the call did:
    // "GitHub  List failing CI runs", or the tool's title without its words.
    if (tool.plugin !== undefined && !mcp) {
        primaryText = summary ?? tool.plugin.title ?? "";
        verb =
            tool.status === "stopped"
                ? words.verb.stopped
                : tool.failed || tool.status === "failed"
                  ? words.verb.failed
                  : tool.status === "awaitingApproval"
                    ? words.verb.awaitingApproval
                    : tool.plugin.name;
    }
    /* Said in the call's own words rather than its raw input. */
    const described = summary !== undefined && primaryText === summary;
    /* Said as what it did, in plain words, rather than as the tool it was. */
    const action =
        compact || mcp || tool.plugin !== undefined
            ? undefined
            : toolAction(tool, presentation, summary, props.references);
    if (action) {
        verb = action.verb;
        primaryText = action.subject;
    } else if (focused && presentation?.type !== "fileDiff") verb = toolVerbFocused(verb);
    /* A message whose summary is shown beneath it says on its line whom it
       went to, rather than the summary's first words. */
    const brief = tool.brief;
    if (brief !== undefined && presentation === undefined && !tool.failed) {
        verb = words.verb.message;
        primaryText =
            brief.toAgentId === undefined
                ? ""
                : words.subject.toAgent({
                      name: agentIdsNamed(brief.toAgentId, props.references),
                  });
    }
    /* A line that arrives brings its verb, its subject, and what an edit
       changed in as one run: each starts where the one before it ends. */
    const verbArriving = motion === "arriving" ? { lead: 0 } : undefined;
    const subjectArriving = motion === "arriving" ? { lead: Array.from(verb).length } : undefined;
    const statsLead = Array.from(verb).length + Array.from(primaryText).length;
    /* Ran outside the sandbox. Said in colour alone — the whole line turns
       amber — because a word in the verb would push the command itself out of
       a row that is already short. A call that stopped or failed never got
       that far, and its own status is the louder fact. */
    const elevated =
        tool.elevated === true &&
        tool.status !== "stopped" &&
        tool.status !== "failed" &&
        !tool.failed;
    const filePath = props.onFileOpen ? toolFilePath(tool) : undefined;
    // The file the call is about peeks, where the transcript's host peeks.
    const filePeek = usePeekLink(
        filePath === undefined ? undefined : { kind: "file", path: filePath },
    );
    // Any file the call is about can be shown in Finder, including one Happy
    // has no preview for.
    const revealMenu = useFileRevealMenu(toolSubjectPath(tool));

    /* Only a row that is open, and open on its arguments, ever prints them.
       Serializing them anyway cost the whole argument tree on every frame of a
       call still being generated — for a transcript row that never shows a body
       at all, and for a closed row nobody has asked to see. */
    const argsPresent = presentation === undefined && jsonPresent(tool.arguments);
    const execOutput =
        presentation?.type === "execCommand"
            ? headTail(presentation.output, EXEC_HEAD_TAIL)
            : undefined;
    const terminalInput =
        presentation?.type === "backgroundTerminalInteraction"
            ? presentation.input.replace(/\n+$/, "").split("\n")
            : undefined;
    const compactionFailure =
        presentation?.type === "compaction" ? presentation.failureReason : undefined;
    const checkoutFailures = toolCheckoutFailureLines(tool);

    /* What a reader reaches for the clipboard to get: the subject that scrolled
       out of the row, followed by the output or result the row only shows in
       part. Both are elided on screen, so the copy is the unabridged text. */
    /* The raw call a row told in words stands for: its command, or the tool
       and its arguments. A single-line row never opens, so it is the row's
       hover title there and part of what it copies. */
    const rawCall =
        action === undefined
            ? undefined
            : presentation?.type === "execCommand"
              ? `$ ${presentation.command}`
              : `${tool.toolName} ${JSON.stringify(tool.arguments)}`;
    const copyText = [
        primaryText || verb,
        // A described command copies with the command itself, which the row no longer shows.
        described && presentation?.type === "execCommand" ? presentation.command : undefined,
        action !== undefined && presentation?.type !== "execCommand" ? rawCall : undefined,
        presentation?.type === "execCommand"
            ? presentation.output
            : presentation?.type === "search"
              ? presentation.sources?.map((source) => `${source.title}\n${source.url}`).join("\n")
              : presentation?.type === "compaction"
                ? presentation.failureReason
                : presentation?.type === "artifact"
                  ? presentation.title
                  : presentation === undefined
                    ? tool.display
                    : undefined,
        ...checkoutFailures,
    ]
        .map((part) => part?.replace(/\n+$/, ""))
        .filter((part): part is string => part !== undefined && part.length > 0)
        .join("\n");

    const hasBody = singleLine
        ? false
        : tool.details !== undefined
          ? true
          : presentation?.type === "fileDiff"
            ? presentation.files.length > 0
            : presentation?.type === "search"
              ? (presentation.sources?.length ?? 0) > 0
              : presentation?.type === "execCommand"
                ? // A described command keeps the command itself one click away.
                  described || presentation.output.trim().length > 0
                : presentation?.type === "backgroundTerminalInteraction"
                  ? presentation.input.trim().length > 0
                  : argsPresent;

    // MCP results render as capped dim rows (≤5, then "… N more"); an interrupted
    // call collapses to a single "Interrupted." row, matching the TUI.
    const mcpResult = mcp
        ? tool.failure?.kind === "interrupted"
            ? { rows: [words.interrupted], omitted: 0 }
            : tool.display && tool.display.trim().length > 0
              ? mcpResultRows(tool.display, MCP_RESULT_ROWS)
              : { rows: [words.emptyResult], omitted: 0 }
        : undefined;

    const genericResult =
        mcp || presentation
            ? undefined
            : tool.display !== undefined && tool.display.length > 0
              ? tool.display
              : words.emptyResult;

    const header = (
        <>
            {singleLine ? null : (
                <span
                    aria-hidden="true"
                    className="happy-agent-activity__dot"
                    data-tone={tone}
                    data-happy-desktop-ui="agent-activity-dot"
                />
            )}
            {/* What kind of work this was, told at a glance. It is decoration
                over the verb beside it, which already says the same thing in
                words, so it stays out of the accessibility tree. */}
            <span
                aria-hidden="true"
                className="happy-agent-activity__glyph"
                data-happy-desktop-ui="agent-activity-glyph"
                data-still={stillGlyph}
                data-waiting={running && stillGlyph !== undefined ? "" : undefined}
            >
                {spinning ? (
                    <Spinner
                        label={words.isRunning({
                            name: tool.plugin?.name ?? humanizeToolName(tool.toolName),
                        })}
                        size={12}
                        tone="muted"
                        variant="circle"
                    />
                ) : spawned !== undefined ? (
                    <AgentMessageFace face={spawned.face} />
                ) : (
                    <ToolIcon
                        glyph={
                            tool.plugin !== undefined
                                ? { set: "house", name: "plugin" }
                                : toolGlyph(tool.toolName, presentation)
                        }
                    />
                )}
            </span>
            <span
                className="happy-agent-activity__verb"
                data-empty={verb === "" ? "" : undefined}
                data-happy-desktop-ui="agent-activity-verb"
            >
                <AgentActivityChangingText
                    {...(verbArriving ? { arriving: verbArriving } : {})}
                    typed={verbTyped && !named}
                    value={verb}
                />
            </span>
            {stats ? (
                <span
                    className="happy-agent-activity__file-summary"
                    data-happy-desktop-ui="agent-activity-file-summary"
                >
                    <ScrollingText
                        className="happy-agent-activity__text"
                        data-happy-desktop-ui="agent-activity-text"
                    >
                        <AgentActivityChangingText
                            {...(subjectArriving ? { arriving: subjectArriving } : {})}
                            typeFirst={running}
                            typed={subjectTyped}
                            value={primaryText}
                        />
                    </ScrollingText>
                    {/* A side that changed nothing is left unsaid: "+0" is a
                        number the reader has to read before learning there was
                        nothing to learn. */}
                    {stats.added || stats.deleted ? (
                        <span
                            className="happy-agent-activity__stats"
                            data-happy-desktop-ui="agent-activity-stats"
                        >
                            {stats.added ? (
                                <span aria-hidden="true" className="happy-agent-activity__added">
                                    {subjectArriving ? (
                                        <ArrivingText
                                            lead={statsLead}
                                            silent
                                            value={`+${compactCount(stats.added)}`}
                                        />
                                    ) : (
                                        <>+{compactCount(stats.added)}</>
                                    )}
                                </span>
                            ) : null}
                            {stats.deleted ? (
                                <span aria-hidden="true" className="happy-agent-activity__deleted">
                                    {subjectArriving ? (
                                        <ArrivingText
                                            lead={
                                                statsLead +
                                                (stats.added
                                                    ? compactCount(stats.added).length + 1
                                                    : 0)
                                            }
                                            silent
                                            value={`\u2212${compactCount(stats.deleted)}`}
                                        />
                                    ) : (
                                        <>&minus;{compactCount(stats.deleted)}</>
                                    )}
                                </span>
                            ) : null}
                            <span className="happy-visually-hidden">
                                {changeCountLabel(stats.added ?? 0, stats.deleted ?? 0)}
                            </span>
                        </span>
                    ) : null}
                </span>
            ) : primaryText ? (
                <ScrollingText
                    className="happy-agent-activity__text"
                    data-happy-desktop-ui="agent-activity-text"
                >
                    <AgentActivityChangingText
                        {...(subjectArriving ? { arriving: subjectArriving } : {})}
                        typeFirst={running}
                        typed={subjectTyped}
                        value={primaryText}
                    />
                </ScrollingText>
            ) : null}
            {tool.commandStatus !== undefined ? (
                <span
                    className="happy-agent-activity__command-status"
                    data-happy-desktop-ui="agent-activity-command-status"
                    title={tool.commandStatus}
                >
                    {"· "}
                    <bdi>{tool.commandStatus}</bdi>
                </span>
            ) : null}
            {hasBody ? (
                <span aria-hidden="true" className="happy-agent-activity__chevron">
                    <Icon name={expanded ? "chevron-down" : "chevron-right"} size={14} />
                </span>
            ) : null}
            {brief === undefined || tool.failed ? <AgentActivityTime time={props.time} /> : null}
        </>
    );

    // `data-review` marks a call that went through a permission review, and
    // `data-elevated` the reviewed call that then ran with temporary Full
    // access. Both sit on the row rather than on the review line so the mark
    // survives the single-line variant, where that line is cut.
    return (
        <div
            className="happy-agent-activity"
            data-status={tool.status}
            data-failed={tool.failed || tool.status === "failed" ? "" : undefined}
            data-tone={tone}
            data-presentation={presentation?.type ?? "generic"}
            data-described={described ? "" : undefined}
            data-spawned={spawned !== undefined ? "" : undefined}
            data-review={tool.review ? "" : undefined}
            data-command-status={tool.commandStatus === undefined ? undefined : ""}
            data-elevated={elevated ? "" : undefined}
            data-single-line={singleLine ? "" : undefined}
            data-expanded={expanded ? "" : undefined}
            data-happy-desktop-ui="agent-activity-call"
        >
            {/* The copy action is a sibling of the header rather than part of
                it: the header is itself a button in most variants, and a
                nested button would be neither valid nor clickable. */}
            {contentOnly ? null : (
                <div
                    className="happy-agent-activity__line"
                    data-happy-desktop-ui="agent-activity-line"
                    onContextMenu={revealMenu.onContextMenu}
                >
                    {revealMenu.menu}
                    {singleLine && (spawnedOpen || props.onSelect) ? (
                        // A spawned agent opens itself, wherever its row is drawn.
                        <button
                            aria-label={
                                spawnedOpen && spawned
                                    ? words.openNamed({ name: spawned.name })
                                    : undefined
                            }
                            className="happy-agent-activity__header"
                            data-happy-desktop-ui="agent-activity-header"
                            data-opens={spawnedOpen ? "agent" : undefined}
                            onClick={() => (spawnedOpen ? spawnedOpen() : props.onSelect?.(tool))}
                            title={rawCall}
                            type="button"
                        >
                            {header}
                        </button>
                    ) : singleLine ? (
                        <div
                            className="happy-agent-activity__header"
                            data-happy-desktop-ui="agent-activity-header"
                            title={rawCall}
                        >
                            {header}
                        </div>
                    ) : (
                        <button
                            aria-expanded={hasBody ? (expanded ? "true" : "false") : undefined}
                            aria-label={
                                spawnedOpen && spawned
                                    ? words.openNamed({ name: spawned.name })
                                    : undefined
                            }
                            className="happy-agent-activity__header"
                            data-happy-desktop-ui="agent-activity-header"
                            data-opens={spawnedOpen ? "agent" : undefined}
                            disabled={!hasBody && !spawnedOpen}
                            onClick={(event) => {
                                if (spawnedOpen) spawnedOpen();
                                else if (hasBody) setExpanded(!expanded, event.currentTarget);
                            }}
                            type="button"
                        >
                            {header}
                        </button>
                    )}
                    {filePath !== undefined && props.onFileOpen ? (
                        /* A sibling of the header for the same reason the copy
                       action is one: the header is itself a button in every
                       variant that opens something. */
                        <button
                            aria-label={words.openNamed({ name: fileName(filePath) })}
                            className="happy-agent-activity__open"
                            data-happy-desktop-ui="agent-activity-open"
                            data-path={filePath}
                            onClick={(event) => {
                                event.stopPropagation();
                                if (filePeek) filePeek.onClick(event);
                                else props.onFileOpen?.(filePath);
                            }}
                            onContextMenu={filePeek?.onContextMenu}
                            type="button"
                        >
                            <Icon name="eye" size={14} />
                        </button>
                    ) : null}
                    {filePeek?.menu}
                    {focused ? null : (
                        <CopyButton
                            data-happy-desktop-ui="agent-activity-copy"
                            label={words.copyToolDetail}
                            text={copyText}
                        />
                    )}
                </div>
            )}

            {brief === undefined || tool.failed ? null : (
                <AgentBrief
                    expanded={expanded}
                    onExpandedChange={setExpanded}
                    references={props.references}
                    summary={brief.summary}
                    text={brief.text}
                    time={props.time}
                />
            )}

            {/* Each on one line, so the transcript can size the row from its count. */}
            {checkoutFailures.map((failure, index) => (
                <ChildRow key={index} oneLine={failure} tone="error">
                    {failure}
                </ChildRow>
            ))}

            {presentation?.type === "media" && stickersOnly(presentation.items) ? (
                <StickerCallBody
                    items={presentation.items}
                    {...(props.onStickerPackOpen ? { onPackOpen: props.onStickerPackOpen } : {})}
                    toolCallId={tool.toolCallId}
                />
            ) : mediaVisible === undefined ||
              mediaVisible.items.length === 0 ||
              props.mediaRun?.type === "deferred" ? null : props.mediaRun?.type === "end" ? (
                <ConversationMedia
                    items={props.mediaRun.items}
                    layout={{ type: "columns", columns: props.mediaRun.columns }}
                    {...(props.mediaRun.onItemOpen
                        ? { onItemOpen: props.mediaRun.onItemOpen }
                        : {})}
                />
            ) : (
                <ConversationMedia
                    items={mediaVisible.items}
                    {...(mediaVisible.layout ? { layout: mediaVisible.layout } : {})}
                    {...(props.onMediaOpen
                        ? {
                              onItemOpen: (position: number) =>
                                  props.onMediaOpen?.(tool, mediaVisible.indexes[position]!),
                          }
                        : {})}
                />
            )}

            {props.inlinePage ? (
                <InlinePage {...props.inlinePage} />
            ) : presentation?.type === "artifact" ? (
                <ArtifactTitleRow presentation={presentation} references={props.references} />
            ) : presentation?.type === "page" ? (
                <InlinePage
                    geometry={TITLE_ONLY}
                    glyph={<Icon name="globe" size={16} />}
                    onHeightChange={ignoreHeight}
                    title={presentation.title}
                />
            ) : null}

            {!singleLine && tool.review ? <PermissionReviewRow review={tool.review} /> : null}

            {!singleLine && genericResult !== undefined ? (
                <ChildRow output tone={tool.failed ? "error" : "muted"}>
                    {genericResult}
                </ChildRow>
            ) : null}

            {!singleLine && compactionFailure !== undefined ? (
                <ChildRow tone="error">{compactionFailure}</ChildRow>
            ) : null}

            {!singleLine && mcpResult ? (
                <div data-find-skip="" data-happy-desktop-ui="agent-activity-mcp-result">
                    {mcpResult.rows.map((row, index) => (
                        <ChildRow key={index} tone={tool.failed ? "error" : "muted"}>
                            {row || "\u00a0"}
                        </ChildRow>
                    ))}
                    {mcpResult.omitted > 0 ? (
                        <ChildRow>{words.moreRows({ count: mcpResult.omitted })}</ChildRow>
                    ) : null}
                </div>
            ) : null}

            {expanded && tool.details ? (
                <ChildRow tone={tool.details.error ? "error" : "muted"}>
                    {tool.details.error ?? t().common.state.loading}
                </ChildRow>
            ) : expanded && hasBody ? (
                <div
                    className="happy-agent-activity__body"
                    data-find-skip=""
                    data-happy-desktop-ui="agent-activity-body"
                >
                    {presentation?.type === "fileDiff"
                        ? (() => {
                              const shown = presentation.files.slice(0, MAX_DIFF_FILES);
                              const omittedFiles =
                                  (presentation.omittedFiles ?? 0) +
                                  Math.max(0, presentation.files.length - MAX_DIFF_FILES);
                              return (
                                  <>
                                      {shown.map((file, index) => (
                                          <div
                                              className="happy-agent-activity__diff"
                                              key={`${file.path}-${index}`}
                                          >
                                              <DiffSnippet
                                                  file={file.path}
                                                  {...(file.kind === "add"
                                                      ? {
                                                            created: true,
                                                            source: createdFileSource(file),
                                                        }
                                                      : { lines: diffLines(file) })}
                                                  stats={{
                                                      added: diffCounts(file).added,
                                                      removed: diffCounts(file).deleted,
                                                  }}
                                              />
                                              {file.omittedLines ? (
                                                  <ChildRow>
                                                      {words.moreLines({
                                                          count: file.omittedLines,
                                                      })}
                                                  </ChildRow>
                                              ) : null}
                                          </div>
                                      ))}
                                      {omittedFiles > 0 ? (
                                          <ChildRow>
                                              {words.moreFiles({ count: omittedFiles })}
                                          </ChildRow>
                                      ) : null}
                                  </>
                              );
                          })()
                        : null}

                    {described && presentation?.type === "execCommand" ? (
                        <pre
                            className="happy-agent-activity__output"
                            data-happy-desktop-ui="agent-activity-command"
                        >
                            <div className="happy-agent-activity__output-line">
                                $ {presentation.command}
                            </div>
                        </pre>
                    ) : null}

                    {presentation?.type === "execCommand" &&
                    execOutput &&
                    presentation.output.trim().length > 0
                        ? (() => {
                              const headCount =
                                  execOutput.omitted > 0 ? EXEC_HEAD_TAIL : execOutput.lines.length;
                              return (
                                  <pre
                                      className="happy-agent-activity__output"
                                      data-happy-desktop-ui="agent-activity-output"
                                  >
                                      {execOutput.lines.map((line, index) => (
                                          <div
                                              className="happy-agent-activity__output-line"
                                              key={index}
                                          >
                                              {line || "\u00a0"}
                                              {execOutput.omitted > 0 && index === headCount - 1 ? (
                                                  <div className="happy-agent-activity__output-elide">
                                                      {words.omittedLines({
                                                          count: execOutput.omitted,
                                                      })}
                                                  </div>
                                              ) : null}
                                          </div>
                                      ))}
                                  </pre>
                              );
                          })()
                        : null}

                    {terminalInput ? (
                        <div className="happy-agent-activity__terminal">
                            {terminalInput.map((line, index) => (
                                <ChildRow key={index}>{line || "\u00a0"}</ChildRow>
                            ))}
                        </div>
                    ) : null}

                    {presentation?.type === "search"
                        ? presentation.sources?.map((source) => (
                              <ChildRow key={source.url}>
                                  <a
                                      className="happy-agent-activity__source"
                                      href={source.url}
                                      rel="noreferrer"
                                      target="_blank"
                                  >
                                      {source.title || source.url}
                                  </a>
                              </ChildRow>
                          ))
                        : null}

                    {argsPresent ? (
                        <pre
                            className="happy-agent-activity__args"
                            data-happy-desktop-ui="agent-activity-args"
                        >
                            {boundedJson(tool.arguments)}
                        </pre>
                    ) : null}
                </div>
            ) : null}
        </div>
    );
}

/** A row that is only its title: nothing under it to expand or measure. */
const TITLE_ONLY: InlinePageGeometry = { placement: "title" };
const ignoreHeight = (): void => undefined;

/** An artifact's card with no picture: the transcript has none to show for it. */
const CARD_PLAIN: InlinePageGeometry = { placement: "card", preview: false };

/**
 * The artifact a call published, where the transcript has no artifacts of its
 * own to show: the same card as every other artifact in a reply, without a
 * picture, which opens it the way a reference to it in a message does. It reads
 * the live title through the same references, keeping the title the call
 * published while that is still being read; an artifact the reader cannot open
 * stays a plain title.
 */
function ArtifactTitleRow(props: {
    presentation: Extract<ConversationActivityPresentation, { type: "artifact" }>;
    references?: MessageReferences;
}) {
    const { presentation, references } = props;
    // Only a creation makes version 1, and an agent writes a new artifact's
    // files after the call that created it, so that row follows the artifact
    // instead of opening the entry it started from.
    const reference: HappyReference =
        presentation.version === 1 || presentation.shows === "latest"
            ? { kind: "artifact", id: presentation.artifactId }
            : { kind: "artifact", id: presentation.artifactId, version: presentation.version };
    const view = references?.view(reference);
    const title =
        view === undefined || (view.type === "link" && view.reading === true)
            ? presentation.title || t().conversation.activityRow.untitledArtifact
            : view.label;
    const glyph = <ArtifactTypeGlyph size={18} type={presentation.artifactType} />;
    return (
        <InlinePage
            card={{
                title,
                glyph,
                meta: [happyAgentArtifactTypeLabel(presentation.artifactType)],
                ...(references !== undefined && view?.type === "link"
                    ? {
                          onOpen: () => references.open(reference),
                          peekLink: { kind: "reference", reference } as const,
                      }
                    : {}),
            }}
            geometry={CARD_PLAIN}
            glyph={glyph}
            onHeightChange={ignoreHeight}
            title={title}
        />
    );
}

/** Model reasoning: one compact line that expands into the full thinking text. */
function AgentReasoningActivity(props: {
    references?: MessageReferences;
    text: string;
    streaming: boolean;
    defaultExpanded?: boolean;
    expanded?: boolean;
    onExpandedChange?: (expanded: boolean) => void;
    time?: string;
}) {
    const [expanded, setExpanded] = useExpansion(
        props.defaultExpanded ?? false,
        props.expanded,
        props.onExpandedChange,
    );
    const summary = messageReferencesPlainText(
        props.text.split("\n").find((line) => line.trim().length > 0) ?? "",
        props.references,
    );
    return (
        <div
            className="happy-agent-activity"
            data-expanded={expanded ? "" : undefined}
            data-presentation="reasoning"
            data-tone="warning"
            data-happy-desktop-ui="agent-activity-reasoning"
        >
            <button
                aria-expanded={expanded ? "true" : "false"}
                className="happy-agent-activity__header"
                data-happy-desktop-ui="agent-activity-header"
                onClick={(event) => setExpanded(!expanded, event.currentTarget)}
                type="button"
            >
                <span
                    aria-hidden="true"
                    className="happy-agent-activity__dot"
                    data-tone={props.streaming ? "warning" : "success"}
                    data-happy-desktop-ui="agent-activity-dot"
                />
                <span
                    className="happy-agent-activity__verb"
                    data-happy-desktop-ui="agent-activity-verb"
                >
                    {props.streaming
                        ? t().conversation.activityRow.verb.thinking
                        : t().conversation.activityRow.verb.thought}
                </span>
                <ScrollingText
                    className="happy-agent-activity__text"
                    data-happy-desktop-ui="agent-activity-text"
                >
                    {summary}
                </ScrollingText>
                <span aria-hidden="true" className="happy-agent-activity__chevron">
                    <Icon name={expanded ? "chevron-down" : "chevron-right"} size={14} />
                </span>
                <AgentActivityTime time={props.time} />
            </button>
            {expanded ? (
                <div
                    className="happy-agent-activity__body happy-agent-activity__reasoning happy-message__body--markdown"
                    data-happy-desktop-ui="agent-activity-reasoning-body"
                >
                    {renderMessageMarkdown(
                        props.text,
                        undefined,
                        undefined,
                        undefined,
                        undefined,
                        undefined,
                        props.references,
                    )}
                </div>
            ) : null}
        </div>
    );
}

/**
 * What one agent handed another, for people following the work: its short
 * text, line by line, on the column the row's verb starts on. Over the end of
 * its last line, on hover, sit when it was sent and "Show full message", which
 * opens the whole message beneath; they stay while it is open. They overlay
 * the line rather than take one of their own, so revealing them moves nothing.
 * `conversationRowHeight` lays out the same lines.
 */
function AgentBrief(props: {
    summary: string;
    text: string;
    expanded: boolean;
    onExpandedChange: (expanded: boolean, disclosure: HTMLElement) => void;
    references: MessageReferences | undefined;
    time: string | undefined;
}) {
    return (
        <div
            className="happy-agent-activity__brief"
            data-expanded={props.expanded ? "" : undefined}
            data-happy-desktop-ui="agent-activity-brief"
        >
            <div className="happy-agent-activity__brief-lines">
                {agentBriefLines(props.summary, props.references).map((line, index) => (
                    // The lines of one summary never move, so their order is their identity.
                    <span
                        className="happy-agent-activity__brief-line"
                        data-happy-desktop-ui="agent-activity-brief-line"
                        key={index}
                    >
                        {line}
                    </span>
                ))}
                <span
                    className="happy-agent-activity__brief-actions"
                    data-happy-desktop-ui="agent-activity-brief-actions"
                >
                    <AgentActivityTime time={props.time} />
                    <button
                        aria-expanded={props.expanded ? "true" : "false"}
                        className="happy-agent-activity__brief-toggle"
                        data-happy-desktop-ui="agent-activity-brief-toggle"
                        onClick={(event) =>
                            props.onExpandedChange(!props.expanded, event.currentTarget)
                        }
                        type="button"
                    >
                        {props.expanded
                            ? t().conversation.activityRow.hideFullMessage
                            : t().conversation.activityRow.showFullMessage}
                        <Icon name={props.expanded ? "chevron-down" : "chevron-right"} size={12} />
                    </button>
                </span>
            </div>
            {props.expanded ? (
                <div
                    className="happy-agent-activity__brief-body happy-agent-activity__message happy-message__body--markdown"
                    data-happy-desktop-ui="agent-activity-brief-body"
                >
                    {renderMessageMarkdown(
                        props.text,
                        undefined,
                        undefined,
                        undefined,
                        undefined,
                        undefined,
                        props.references,
                    )}
                </div>
            ) : null}
        </div>
    );
}

/**
 * A message one agent sent another: who it came from on the row, and the
 * message itself behind it. The addressing envelope Happy Agent wrote for the
 * receiving model is part of the text and is shown with it rather than trimmed.
 */
function AgentMessageActivity(props: {
    agentId: string;
    agentName?: string;
    agentFace?: ConversationAgentFace;
    /** The sender's few lines on what the message is; without them the row names the sender. */
    textShort?: string;
    /** The agent sent it to itself, so the row names no sender and no reply. */
    self?: true;
    references?: MessageReferences;
    text: string;
    defaultExpanded?: boolean;
    expanded?: boolean;
    onExpandedChange?: (expanded: boolean) => void;
    time?: string;
}) {
    const [expanded, setExpanded] = useExpansion(
        props.defaultExpanded ?? false,
        props.expanded,
        props.onExpandedChange,
    );
    const hasBody = props.text.trim().length > 0;
    /* A summed-up message names its sender on its line and shows the summary
       beneath it, with the whole message one click away there. */
    const brief = props.textShort !== undefined && hasBody ? props.textShort : undefined;
    const words = t().conversation.activityRow;
    const verb =
        props.textShort === undefined || brief !== undefined
            ? words.verb.message
            : // A line that names its sender already says who it is from, and an
              // agent's note to itself has no one else to name.
              props.self || props.textShort.includes(props.agentId)
              ? null
              : words.replied({ name: props.agentName ?? agentIdShort(props.agentId) });
    const opens = hasBody && brief === undefined;
    return (
        <div
            className="happy-agent-activity"
            data-expanded={expanded ? "" : undefined}
            data-presentation="agent-message"
            data-tone="neutral"
            data-happy-desktop-ui="agent-activity-message"
        >
            <button
                aria-expanded={opens ? (expanded ? "true" : "false") : undefined}
                className="happy-agent-activity__header"
                data-happy-desktop-ui="agent-activity-header"
                disabled={!opens}
                onClick={(event) => {
                    if (!opens) return;
                    setExpanded(!expanded, event.currentTarget);
                }}
                title={props.agentName ?? props.agentId}
                type="button"
            >
                <span
                    aria-hidden="true"
                    className="happy-agent-activity__glyph"
                    data-happy-desktop-ui="agent-activity-glyph"
                >
                    {props.agentFace === undefined ? (
                        <Icon name="agents" size={12} />
                    ) : (
                        <AgentMessageFace face={props.agentFace} />
                    )}
                </span>
                <span
                    className="happy-agent-activity__verb"
                    data-empty={verb === null ? "" : undefined}
                    data-happy-desktop-ui="agent-activity-verb"
                >
                    {verb}
                </span>
                <ScrollingText
                    className="happy-agent-activity__text"
                    data-happy-desktop-ui="agent-activity-text"
                >
                    {props.textShort === undefined || brief !== undefined ? (
                        props.self ? (
                            words.toItself
                        ) : (
                            words.fromAgent({
                                name: props.agentName ?? agentIdShort(props.agentId),
                            })
                        )
                    ) : (
                        <AgentMessageExplanation
                            references={props.references}
                            // A message with no body has no brief beneath it, so its lines share the row.
                            text={props.textShort
                                .split("\n")
                                .map((line) => line.trim().replace(/^- /, ""))
                                .join(" · ")}
                        />
                    )}
                </ScrollingText>
                {opens ? (
                    <span aria-hidden="true" className="happy-agent-activity__chevron">
                        <Icon name={expanded ? "chevron-down" : "chevron-right"} size={14} />
                    </span>
                ) : null}
                {brief === undefined ? <AgentActivityTime time={props.time} /> : null}
            </button>
            {brief === undefined ? null : (
                <AgentBrief
                    expanded={expanded}
                    onExpandedChange={setExpanded}
                    references={props.references}
                    summary={brief}
                    text={props.text}
                    time={props.time}
                />
            )}
            {expanded && opens ? (
                <div
                    className="happy-agent-activity__body happy-agent-activity__message happy-message__body--markdown"
                    data-happy-desktop-ui="agent-activity-message-body"
                >
                    {renderMessageMarkdown(
                        props.text,
                        undefined,
                        undefined,
                        undefined,
                        undefined,
                        undefined,
                        props.references,
                    )}
                </div>
            ) : null}
        </div>
    );
}

/** The edge of a sender's face: the glyph lane's own, so a face never moves the verb. */
const AGENT_MESSAGE_FACE_SIZE = 14;

/**
 * The sender's face, as its own row elsewhere pictures it, shrunk to the glyph
 * lane: a picture, or the live placeholder its seed picks.
 */
function AgentMessageFace(props: { face: ConversationAgentFace }) {
    const face = props.face;
    return (
        <Avatar
            {...(face.kind === "image"
                ? {
                      imageUrl: face.url,
                      ...(face.tile === undefined ? {} : { imageTile: face.tile }),
                  }
                : { placeholderSeed: face.seed })}
            grayscale={face.grayscale}
            initials=""
            size="xs"
            style={{
                borderRadius: 4,
                height: AGENT_MESSAGE_FACE_SIZE,
                width: AGENT_MESSAGE_FACE_SIZE,
            }}
            type="agent"
        />
    );
}

/**
 * An agent nobody here can name — deleted, or not visible to this reader — by
 * the start of its id: enough to tell two apart, short enough for one row. The
 * whole id stays in the message, where the receiving model replies to it, and
 * on the row's tooltip.
 */
/**
 * The sender's few words on a message, each agent it names by ID shown as
 * that agent — underlined only under the pointer, because a column of these
 * rows would otherwise be a column of links — and opened on click.
 */
function AgentMessageExplanation(props: {
    text: string;
    references: MessageReferences | undefined;
}) {
    const references = props.references;
    const segments = agentIdSegments(props.text, references);
    if (references === undefined || (segments.length === 1 && typeof segments[0] === "string"))
        return <>{props.text}</>;
    return (
        <>
            {segments.map((segment, index) =>
                typeof segment === "string" || !segment.link ? (
                    // The runs of one line never move, so their order is their identity.
                    <Fragment key={index}>
                        {typeof segment === "string" ? segment : segment.label}
                    </Fragment>
                ) : (
                    // eslint-disable-next-line jsx-a11y/click-events-have-key-events -- a pointer shortcut inside the row's own button, which keyboard users open instead
                    <span
                        className="happy-agent-activity__agent-reference"
                        data-happy-desktop-ui="agent-activity-agent-reference"
                        key={index}
                        onClick={(event) => {
                            // The row's own click opens the message; this one opens the agent.
                            event.stopPropagation();
                            references.open({ kind: "agent", id: segment.id });
                        }}
                    >
                        {segment.label}
                    </span>
                ),
            )}
        </>
    );
}

function agentIdShort(agentId: string): string {
    return agentId.length > 10 ? `${agentId.slice(0, 8)}…` : agentId;
}

/** A shell-mode run: the command line, its exit state, and its captured output. */
function AgentShellActivity(props: {
    command: string;
    output: string;
    exitCode: number | null;
    running: boolean;
    timedOut: boolean;
    defaultExpanded?: boolean;
    expanded?: boolean;
    onExpandedChange?: (expanded: boolean) => void;
    time?: string;
}) {
    const [expanded, setExpanded] = useExpansion(
        props.defaultExpanded ?? true,
        props.expanded,
        props.onExpandedChange,
    );
    const failed = !props.running && (props.timedOut || (props.exitCode ?? 0) !== 0);
    const words = t().conversation.activityRow;
    const status = props.running
        ? words.shellRunning
        : props.timedOut
          ? words.shellTimedOut
          : words.shellExit({ code: String(props.exitCode ?? "?") });
    const hasBody = props.output.trim().length > 0;
    return (
        <div
            className="happy-agent-activity"
            data-expanded={expanded ? "" : undefined}
            data-presentation="shell"
            data-tone={props.running ? "warning" : failed ? "error" : "success"}
            data-happy-desktop-ui="agent-activity-shell"
        >
            <button
                aria-expanded={hasBody ? (expanded ? "true" : "false") : undefined}
                className="happy-agent-activity__header"
                data-happy-desktop-ui="agent-activity-header"
                disabled={!hasBody}
                onClick={(event) => hasBody && setExpanded(!expanded, event.currentTarget)}
                type="button"
            >
                <span
                    aria-hidden="true"
                    className="happy-agent-activity__dot"
                    data-tone={props.running ? "warning" : failed ? "error" : "success"}
                    data-happy-desktop-ui="agent-activity-dot"
                />
                <span
                    aria-hidden="true"
                    className="happy-agent-activity__glyph"
                    data-happy-desktop-ui="agent-activity-glyph"
                >
                    <Octicon name="code" size={12} />
                </span>
                <span
                    className="happy-agent-activity__verb"
                    data-happy-desktop-ui="agent-activity-verb"
                >
                    {words.bash}
                </span>
                <ScrollingText
                    className="happy-agent-activity__text"
                    data-happy-desktop-ui="agent-activity-text"
                >
                    {props.command}
                </ScrollingText>
                <span
                    className="happy-agent-activity__status"
                    data-failed={failed ? "true" : undefined}
                    data-happy-desktop-ui="agent-activity-status"
                >
                    {status}
                </span>
                {hasBody ? (
                    <span aria-hidden="true" className="happy-agent-activity__chevron">
                        <Icon name={expanded ? "chevron-down" : "chevron-right"} size={14} />
                    </span>
                ) : null}
                <AgentActivityTime time={props.time} />
            </button>
            {expanded && hasBody ? (
                <div
                    className="happy-agent-activity__body"
                    data-find-skip=""
                    data-happy-desktop-ui="agent-activity-body"
                >
                    <pre
                        className="happy-agent-activity__output"
                        data-happy-desktop-ui="agent-activity-output"
                    >
                        {props.output}
                    </pre>
                </div>
            ) : null}
        </div>
    );
}

/**
 * A step the producer already described: its label and subject go straight to
 * the same single line a live tool call renders, so summarized and streamed
 * activity read identically.
 */
function AgentLabeledActivity(props: {
    label: string;
    subject?: string;
    status: ConversationActivityStatus;
    mono: boolean;
    /** The label and subject come in a character at a time, as one run. */
    arriving?: boolean;
    time?: string;
}) {
    const lead = Array.from(props.label).length;
    return (
        <div
            className="happy-agent-activity"
            data-happy-desktop-ui="agent-activity-call"
            data-mono={props.mono ? "" : undefined}
            data-single-line=""
            data-status={props.status}
            data-tone="neutral"
        >
            <div
                className="happy-agent-activity__header"
                data-happy-desktop-ui="agent-activity-header"
            >
                <span
                    className="happy-agent-activity__verb"
                    data-happy-desktop-ui="agent-activity-verb"
                >
                    <AgentActivityChangingText
                        {...(props.arriving ? { arriving: { lead: 0 } } : {})}
                        value={props.label}
                    />
                </span>
                {props.subject !== undefined && props.subject.length > 0 ? (
                    <ScrollingText
                        className="happy-agent-activity__text"
                        data-happy-desktop-ui="agent-activity-text"
                    >
                        <AgentActivityChangingText
                            {...(props.arriving ? { arriving: { lead } } : {})}
                            value={props.subject}
                        />
                    </ScrollingText>
                ) : null}
                <AgentActivityTime time={props.time} />
            </div>
        </div>
    );
}

/**
 * AgentActivityRow — the one glanceable row for everything an agent does inside
 * a conversation: a tool call, a reasoning block, a shell run, or a message
 * another agent sent it. Each variant shows its mark, a verb, and its subject on
 * a single line and expands to the detail on demand, so a long working turn
 * stays readable without hiding what happened. Presentational only: the caller
 * supplies the projected activity and the surface decides which rows to show at
 * all.
 */
export function AgentActivityRow(props: AgentActivityRowProps) {
    const activity = props.activity;
    return (
        <div
            className={["happy-agent-activity-row", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="agent-activity-row"
            data-kind={activity.kind}
            data-treatment={props.treatment ?? "detailed"}
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {activity.kind === "tool" ? (
                <AgentToolActivity
                    defaultExpanded={props.defaultExpanded}
                    expanded={props.expanded}
                    motion={props.motion}
                    onExpandedChange={props.onExpandedChange}
                    treatment={props.treatment}
                    onSelect={props.onToolSelect}
                    {...(props.onFileOpen ? { onFileOpen: props.onFileOpen } : {})}
                    {...(props.onMediaOpen ? { onMediaOpen: props.onMediaOpen } : {})}
                    {...(props.mediaRun ? { mediaRun: props.mediaRun } : {})}
                    {...(props.mediaPlaced ? { mediaPlaced: props.mediaPlaced } : {})}
                    {...(props.references ? { references: props.references } : {})}
                    {...(props.inlinePage ? { inlinePage: props.inlinePage } : {})}
                    {...(props.onStickerPackOpen
                        ? { onStickerPackOpen: props.onStickerPackOpen }
                        : {})}
                    singleLine={props.singleLine}
                    time={props.time}
                    tool={activity.tool}
                />
            ) : activity.kind === "labeled" ? (
                <AgentLabeledActivity
                    arriving={props.motion === "arriving"}
                    label={activity.label}
                    mono={activity.mono}
                    status={activity.status}
                    subject={activity.subject}
                    time={props.time}
                />
            ) : activity.kind === "agentMessage" ? (
                <AgentMessageActivity
                    agentId={activity.agentId}
                    {...(activity.agentName === undefined ? {} : { agentName: activity.agentName })}
                    {...(activity.agentFace === undefined ? {} : { agentFace: activity.agentFace })}
                    {...(activity.textShort === undefined ? {} : { textShort: activity.textShort })}
                    {...(activity.self ? { self: true } : {})}
                    defaultExpanded={props.defaultExpanded}
                    expanded={props.expanded}
                    onExpandedChange={props.onExpandedChange}
                    {...(props.references ? { references: props.references } : {})}
                    text={activity.text}
                    time={props.time}
                />
            ) : activity.kind === "reasoning" ? (
                <AgentReasoningActivity
                    defaultExpanded={props.defaultExpanded}
                    expanded={props.expanded}
                    onExpandedChange={props.onExpandedChange}
                    {...(props.references ? { references: props.references } : {})}
                    streaming={activity.streaming}
                    text={activity.text}
                    time={props.time}
                />
            ) : (
                <AgentShellActivity
                    command={activity.command}
                    defaultExpanded={props.defaultExpanded}
                    expanded={props.expanded}
                    exitCode={activity.exitCode}
                    onExpandedChange={props.onExpandedChange}
                    output={activity.output}
                    running={activity.running}
                    timedOut={activity.timedOut}
                    time={props.time}
                />
            )}
        </div>
    );
}
