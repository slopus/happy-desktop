import { createStore, type StoreApi } from "zustand/vanilla";
import type { HappyAgentArtifactType } from "../../artifacts/artifactTypes.js";
import type { HappyAgentSurfaceType } from "../../surfaces/surfaceTypes.js";
import type {
    HappyMessagingForwarding,
    HappyMessagingReplying,
} from "../../messaging/messagingTypes.js";
import { type MessageAudience, type UserError } from "../../types.js";
import { t } from "happy-desktop-i18n";

/** One slash command a composer may offer while the draft begins with `/`. */
export interface ComposerCommand {
    readonly id: string;
    readonly label: string;
    readonly description?: string;
    /** Whether opaque text may follow the command name when it is submitted. */
    readonly hasArguments?: boolean;
    /** Presentation category supplied by the command owner, such as `skill`. */
    readonly kind?: string;
}

/**
 * What opens a mention token: `@` names people, Surfaces, chats, and files;
 * `#` names channels.
 */
export type ComposerMentionTrigger = "@" | "#";

/** What one mention candidate names. */
export type ComposerMentionSubject =
    | { readonly kind: "file" }
    /** A Surface: a document, todo list, calendar, chat among people, and so on. */
    | { readonly kind: "surface"; readonly type: HappyAgentSurfaceType }
    /** A vault of a Happy Cloud server, which has no Surfaces. */
    | { readonly kind: "vault" }
    /**
     * A chat with an agent: a bot's, a task's, or a project's conversation;
     * or, in a channel, the reader's own @happy agent there, which choosing
     * summons.
     */
    | { readonly kind: "agent"; readonly owner: "bot" | "task" | "conversation" | "channel" }
    /** Someone on the team; mentioning them in a task's chat brings them into it. */
    | { readonly kind: "person"; readonly userId: string; readonly imageUrl?: string }
    /** A published artifact, of its type. */
    | { readonly kind: "artifact"; readonly type: HappyAgentArtifactType }
    /** A Space, an HTML app on the server. */
    | { readonly kind: "space" }
    /** Everyone in a channel at once, as `@channel` notifies them. */
    | { readonly kind: "everyone" }
    /** A channel among people, offered by `#`. */
    | { readonly kind: "channel" }
    /** A computer of a Happy Cloud server that agents join. */
    | { readonly kind: "computer" }
    /** A repository of a Happy Cloud server that agents check out. */
    | { readonly kind: "repository" };

/** One candidate offered for the active `@` or `#` mention token. */
export interface ComposerMention {
    /** Unique among the candidates of one token, whatever they name. */
    readonly id: string;
    readonly label: string;
    readonly detail?: string;
    readonly subject: ComposerMentionSubject;
    /** What choosing it writes into the draft in place of the `@` or `#` token. */
    readonly insertion: string;
}

/**
 * What this composer can do beyond sending a message, as a closed capability
 * set rather than optional escape hatches. A capability that is off contributes
 * no derived state and no output: a `!` draft in a composer without shell mode
 * is just text.
 */
export interface ComposerCapabilities {
    /** A `!`-prefixed draft runs a workspace command instead of sending a message. */
    readonly shellMode: boolean;
    /** Commands offered while the draft begins with `/`; empty disables the palette. */
    readonly commands: readonly ComposerCommand[];
    /** A trailing `@token` or `#token` opens mention candidates supplied by the owner. */
    readonly mentions: boolean;
}

export const composerCapabilitiesNone: ComposerCapabilities = {
    shellMode: false,
    commands: [],
    mentions: false,
};

/**
 * One review note carried by a draft, flattened out of wherever it was written.
 *
 * The address travels with the words because it is what makes the note worth
 * more than a sentence: "this is wrong" about a named line is actionable, and
 * the same words about a file are a guess.
 */
export interface ComposerReviewComment {
    readonly path: string;
    /** 0 when the note is about the file rather than one of its lines. */
    readonly lineNumber: number;
    readonly side: "deletions" | "additions";
    readonly text: string;
    /** The file changed after the note was written, so its line moved. */
    readonly stale: boolean;
}

/**
 * How long one quoted passage may be. A quote points at what the reader means;
 * past this it is a paste, and it is cut at a word or line with an ellipsis.
 */
export const COMPOSER_QUOTE_MAX_LENGTH = 4000;

/** How many passages one message may quote. */
export const COMPOSER_QUOTE_MAX_COUNT = 10;

/**
 * Where a quoted passage sits: its message, and the character range of the
 * message body's text it covers. It lets a window find the passage again when
 * the message is drawn anew, once that range still reads as the quote.
 */
export interface ComposerQuoteSource {
    readonly messageId: string;
    readonly start: number;
    readonly end: number;
}

/**
 * A passage the reader picked out of a message in the transcript, and what
 * they want to say about that passage in particular.
 */
export interface ComposerMessageQuote {
    /** Client-minted; unique within this draft only. */
    readonly id: string;
    /** Trimmed, normalized plain-text snapshot captured at selection time. */
    readonly text: string;
    /** Optional reply paired directly with this quote. */
    readonly comment?: string;
    /** True when the entire selection came from inside one fenced code block. */
    readonly codeBlock?: boolean;
    /** The code block's language hint, such as `ts`, when it named one. */
    readonly language?: string;
    readonly source?: ComposerQuoteSource;
}

/**
 * A passage as a quote carries it: line endings normalized, outer whitespace
 * dropped, and anything past `COMPOSER_QUOTE_MAX_LENGTH` cut at the last word
 * or line break near the limit, ending in an ellipsis. Code keeps the
 * indentation of its first line; only the blank lines around it go.
 */
export function composerQuoteTextClip(text: string, codeBlock = false): string {
    const unified = text.replace(/\r\n?/gu, "\n");
    const normalized = codeBlock
        ? unified.replace(/^(?:[ \t]*\n)+/u, "").trimEnd()
        : unified.trim();
    if (normalized.length <= COMPOSER_QUOTE_MAX_LENGTH) return normalized;
    const head = normalized.slice(0, COMPOSER_QUOTE_MAX_LENGTH - 1);
    const boundary = Math.max(head.lastIndexOf("\n"), head.lastIndexOf(" "));
    // A boundary far back would throw away more than it tidies.
    const cut = boundary >= COMPOSER_QUOTE_MAX_LENGTH * 0.8 ? head.slice(0, boundary) : head;
    return `${cut.trimEnd()}…`;
}

/** The quote waiting in a draft for the same passage of the same message, if any. */
export function composerQuoteOf(
    attachments: readonly ComposerAttachment[],
    source: ComposerQuoteSource | undefined,
): ComposerMessageQuote | undefined {
    if (source === undefined) return undefined;
    return attachments.find(
        (item): item is ComposerAttachment & { readonly kind: "messageQuote" } =>
            item.kind === "messageQuote" &&
            item.source?.messageId === source.messageId &&
            item.source.start === source.start &&
            item.source.end === source.end,
    );
}

/**
 * Why the draft takes no more quotes right now, in the words to show beside
 * the Quote control, or nothing when it takes them.
 */
export function composerQuoteRefusal(snapshot: ComposerSnapshot): string | undefined {
    if (snapshot.submission.status === "pending") return t().desktop.composer.quoteWaitSent;
    if (snapshot.voiceDraft) return t().desktop.composer.quoteVoiceDraft;
    return snapshot.attachments.filter((attachment) => attachment.kind === "messageQuote").length >=
        COMPOSER_QUOTE_MAX_COUNT
        ? t().desktop.composer.quoteMax({ count: String(COMPOSER_QUOTE_MAX_COUNT) })
        : undefined;
}

/**
 * A large video being re-encoded smaller before it is sent, from the moment it
 * was attached. The draft holds the work rather than how far it has got: that
 * changes many times a minute and has a store of its own, while a send needs
 * only what the work settles on.
 */
export interface ComposerAttachmentCompression {
    /** The file to send in its place; rejects with a `UserError` when nothing fits. */
    readonly result: Promise<File>;
    /** Stops the work, for an attachment let go of before it was sent. */
    cancel(): void;
}

/** One local file, image, set of review notes, or quote waiting with its draft. */
export type ComposerAttachment =
    | {
          readonly kind: "inlineImage";
          /** Client-minted; unique within this draft only. */
          readonly id: string;
          readonly name: string;
          readonly size: number;
          readonly mediaType: string;
          /** Browser-owned source bytes, encoded only when the draft is submitted. */
          readonly file: File;
          /** Object URL for the thumbnail; owned by the workspace store. */
          readonly previewUrl?: string;
      }
    | {
          /**
           * A file the agent should read rather than look at. Only an image can be
           * handed to a model inline, so anything else travels as a copy written
           * into the session's working directory, and the turn names that copy by
           * path. The original browser file waits in the draft because a group
           * composer has no session to write into until its own send creates one.
           * Keeping the file instead of eager base64 avoids multiplying a video's
           * bytes through the state tree before anyone has asked to send it.
           */
          readonly kind: "workspaceFile";
          /** Client-minted; unique within this draft only. */
          readonly id: string;
          readonly name: string;
          readonly size: number;
          readonly mediaType: string;
          /** Browser-owned source bytes, encoded only when the draft is submitted. */
          readonly file: File;
          /**
           * Where this file already sits on the reader's machine, when the host
           * could say. It lets the send copy the file where it is going instead
           * of carrying it through here, which is what makes a video's size stop
           * mattering. A pasted screenshot has no path and travels by value.
           */
          readonly sourcePath?: string;
          /** Object URL for image/video thumbnails; owned by the workspace store. */
          readonly previewUrl?: string;
          /** Present on a large video that is sent re-encoded smaller. */
          readonly compression?: ComposerAttachmentCompression;
      }
    | {
          /**
           * Notes left while reading a change, waiting to go with the sentence
           * the reader is writing about them. They ride as an attachment rather
           * than as text in the draft so the request stays one chip the reader
           * can drop whole, instead of a wall of quoted lines they have to edit
           * around to say anything of their own.
           */
          readonly kind: "reviewComments";
          /** Client-minted; unique within this draft only. */
          readonly id: string;
          readonly comments: readonly ComposerReviewComment[];
      }
    /** A passage quoted from the transcript, with the reader's reply to it. */
    | (ComposerMessageQuote & { readonly kind: "messageQuote" })
    /** A channel's message going with the draft, whose words are its comment; one at a time. */
    | {
          readonly kind: "messageForward";
          /** Client-minted; unique within this draft only. */
          readonly id: string;
          readonly forwarding: HappyMessagingForwarding;
      }
    /** The message of this agent's chat the draft answers, never beside a forwarded one. */
    | {
          readonly kind: "messageReply";
          /** Client-minted; unique within this draft only. */
          readonly id: string;
          readonly replying: HappyMessagingReplying;
      };

/** The one message a draft carries: what it forwards, or what it answers. */
export type ComposerCarriedMessage = Extract<
    ComposerAttachment,
    { readonly kind: "messageForward" | "messageReply" }
>;

export function composerCarriedMessageIs(
    attachment: ComposerAttachment,
): attachment is ComposerCarriedMessage {
    return attachment.kind === "messageForward" || attachment.kind === "messageReply";
}

/** Whether a draft has something of its own to send: answering a message is nothing by itself. */
export function composerHasContent(draft: Pick<ComposerSnapshot, "text" | "attachments">): boolean {
    return (
        draft.text.trim().length > 0 ||
        draft.attachments.some((attachment) => attachment.kind !== "messageReply")
    );
}

/** The part of a draft that is being sent while the draft stays where it is. */
export interface ComposerHeldDraft {
    readonly text: string;
    readonly attachmentIds: readonly string[];
}

export type ComposerSubmission =
    | { readonly status: "idle" }
    | {
          readonly status: "pending";
          readonly revision: number;
          /**
           * What is on its way, where the draft stays in the composer until
           * the message was taken. The draft can still be written in then:
           * its confirmation takes out only this.
           */
          readonly held?: ComposerHeldDraft;
      }
    | { readonly status: "failed"; readonly revision: number; readonly error: UserError };

export interface ComposerSnapshot {
    /** Locally staged generated text; never eligible for draft autosave or question answering. */
    readonly voiceDraft?: true;
    readonly scopeId: string;
    readonly text: string;
    readonly attachments: readonly ComposerAttachment[];
    readonly revision: number;
    readonly submission: ComposerSubmission;
    /** Whether the editable text control currently owns browser focus. */
    readonly focused: boolean;
    /** Client time of the most recent local text edit. */
    readonly textUpdatedAt?: number;
    /**
     * Who the next send addresses. New composers address agents by default;
     * callers may explicitly select people for a human-directed message.
     */
    readonly audience?: MessageAudience;
    /** Additional agents explicitly selected beyond the chat's default agent. */
    readonly agentUserIds: readonly string[];
    readonly capabilities: ComposerCapabilities;
    /**
     * The active slash-command query (the text after `/`), derived from the
     * draft. Present only while the whole draft is one leading `/` and a command
     * word that some offered command still matches, so a pasted path is ordinary
     * text. While it is present the draft sends nothing, which is what keeps an
     * accidental Enter from posting `/model`.
     */
    readonly commandQuery?: string;
    /** The active mention token (the text after `@` or `#`), derived from the draft. */
    readonly mentionQuery?: string;
    /** What opened `mentionQuery`; present exactly while it is. */
    readonly mentionTrigger?: ComposerMentionTrigger;
    /** Candidates for the active mention query, reconciled by the owner. */
    readonly mentionCandidates: readonly ComposerMention[];
    /** The command a `!`-prefixed draft would run, when shell mode applies. */
    readonly shellCommand?: string;
}

export type ComposerOutput =
    | { readonly type: "textUpdated"; readonly scopeId: string; readonly text: string }
    | { readonly type: "focusUpdated"; readonly scopeId: string; readonly focused: boolean }
    | {
          readonly type: "attachmentAdded";
          readonly scopeId: string;
          readonly attachment: ComposerAttachment;
      }
    | {
          readonly type: "attachmentRemoved";
          readonly scopeId: string;
          readonly attachmentId: string;
      }
    | {
          readonly type: "quoteCommentUpdated";
          readonly scopeId: string;
          readonly quoteId: string;
          readonly comment: string;
      }
    | {
          readonly type: "audienceUpdated";
          readonly scopeId: string;
          readonly audience: MessageAudience;
      }
    | { readonly type: "agentUserAdded"; readonly scopeId: string; readonly agentUserId: string }
    | { readonly type: "agentUserRemoved"; readonly scopeId: string; readonly agentUserId: string }
    | {
          readonly type: "mentionQueryUpdated";
          readonly scopeId: string;
          readonly query?: string;
          /** What opened `query`; present exactly while it is. */
          readonly trigger?: ComposerMentionTrigger;
      }
    | {
          readonly type: "commandInvoked";
          readonly scopeId: string;
          readonly commandId: string;
          readonly arguments?: string;
          readonly revision?: number;
      }
    | {
          readonly type: "shellCommandSubmitted";
          readonly scopeId: string;
          readonly command: string;
          readonly revision: number;
      }
    | {
          readonly type: "textSubmitted";
          readonly scopeId: string;
          readonly text: string;
          readonly attachments: readonly ComposerAttachment[];
          readonly revision: number;
          readonly audience?: MessageAudience;
          readonly agentUserIds: readonly string[];
      };

export type ComposerInput =
    | { readonly type: "voiceTextAppended"; readonly text: string }
    | { readonly type: "textReconciled"; readonly text: string }
    | { readonly type: "commandsReconciled"; readonly commands: readonly ComposerCommand[] }
    | {
          readonly type: "mentionCandidatesReconciled";
          readonly query: string;
          readonly trigger: ComposerMentionTrigger;
          readonly candidates: readonly ComposerMention[];
      }
    | { readonly type: "agentUsersReconciled"; readonly agentUserIds: readonly string[] }
    | { readonly type: "submissionConfirmed"; readonly revision: number }
    /**
     * The draft being sent stays until the message was taken: writing on
     * neither cancels that send nor lets a second one start.
     */
    | { readonly type: "submissionHeld"; readonly revision: number }
    /**
     * A send carrying these quotes was handed over after the draft changed
     * under it, so its confirmation cleared nothing: the quotes leave anyway.
     */
    | { readonly type: "quotesSent"; readonly quoteIds: readonly string[] }
    | { readonly type: "submissionFailed"; readonly revision: number; readonly error: UserError }
    /**
     * A send that had already left the composer was refused, so its words and
     * attachments come back. Only into an empty composer, as a draft written
     * since is newer and is never replaced, unless an `error` says why they
     * did: they then stand before what was written since.
     */
    | {
          readonly type: "submissionReturned";
          readonly text: string;
          readonly attachments: readonly ComposerAttachment[];
          /** Why it was refused, where the composer is the one to say so. */
          readonly error?: UserError;
      };

export interface ComposerState extends ComposerSnapshot {
    textUpdate(text: string): void;
    focusUpdate(focused: boolean): void;
    attachmentAdd(attachment: ComposerAttachment): void;
    attachmentRemove(attachmentId: string): void;
    /**
     * Quotes one more passage, as one more attachment. Ignored when it is
     * empty, already held, or `composerQuoteRefusal` refuses it.
     */
    quoteAdd(quote: ComposerMessageQuote): void;
    /** Replaces the reply to one quote; empty text leaves the quote standing on its own. */
    quoteCommentUpdate(quoteId: string, comment: string): void;
    audienceUpdate(audience: MessageAudience): void;
    audienceToggle(): void;
    agentUserAdd(agentUserId: string): void;
    agentUserRemove(agentUserId: string): void;
    /** Runs one offered slash command and clears the draft that opened it. */
    commandInvoke(commandId: string): void;
    textSubmit(): void;
    composerInput(event: ComposerInput): void;
}

export type ComposerStore = StoreApi<ComposerState>;

/**
 * One composer's draft as a surface reads it: the current snapshot and a
 * notification when it changes, without the actions that change it.
 *
 * A draft changes a keystroke at a time and nothing else does, so a surface
 * holds this rather than the snapshot. The snapshot that carries it keeps its
 * identity while the reader types, and only the subscriber reading the draft
 * renders for each key.
 */
export interface ComposerSource {
    get(): ComposerSnapshot;
    subscribe(listener: () => void): () => void;
}

const composerSources = new WeakMap<ComposerStore, ComposerSource>();

/** The one read-only source for a composer store, the same object for its whole life. */
export function composerSourceOf(store: ComposerStore): ComposerSource {
    const cached = composerSources.get(store);
    if (cached) return cached;
    const source: ComposerSource = {
        get: store.getState,
        subscribe: (listener) => store.subscribe(() => listener()),
    };
    composerSources.set(store, source);
    return source;
}

export interface ComposerStoreOptions {
    readonly capabilities?: ComposerCapabilities;
    readonly text?: string;
    readonly attachments?: readonly ComposerAttachment[];
    readonly audience?: MessageAudience;
    readonly agentUserIds?: readonly string[];
    readonly now?: () => number;
    readonly output?: (event: ComposerOutput) => void;
}

/**
 * Finds the active mention token at the end of a draft: the run of
 * non-whitespace after the last `@` or `#` that starts a token (at string
 * start or after whitespace). A trailing space closes the mention, so
 * `@src/a.ts ` and `# Heading` have no active token.
 */
export function composerMentionTokenOf(
    text: string,
): { readonly trigger: ComposerMentionTrigger; readonly query: string } | undefined {
    const match = /(?:^|\s)([@#])(\S*)$/.exec(text);
    return match ? { trigger: match[1] === "#" ? "#" : "@", query: match[2]! } : undefined;
}

/**
 * The active slash-command query, if this draft is one.
 *
 * A draft is a command only while it is nothing but a leading `/` and a single
 * command word, and only while some offered command still matches it. Anything
 * else — `/Users/steve/project`, `/ two words`, `/nonsense` — is ordinary text
 * that must send normally. Treating every leading slash as a command is what
 * left a pasted path stuck behind a palette that would not close and would not
 * let the message go.
 */
function commandQueryOf(text: string, commands: readonly ComposerCommand[]): string | undefined {
    if (commands.length === 0) return undefined;
    const match = /^\/([A-Za-z0-9._:-]*)$/.exec(text);
    if (!match) return undefined;
    const query = match[1]!;
    const needle = query.toLowerCase();
    return commands.some((command) => commandMatches(command, needle)) ? query : undefined;
}

/** Whether one offered command answers a typed query, by id or by label. */
function commandMatches(command: ComposerCommand, needle: string): boolean {
    if (needle.length === 0) return true;
    return (
        command.id.toLowerCase().startsWith(needle) ||
        command.label.replace(/^\//, "").toLowerCase().startsWith(needle)
    );
}

/** An exact offered command at the start of a submitted draft, plus its opaque arguments. */
function commandInvocationOf(
    text: string,
    commands: readonly ComposerCommand[],
): { readonly command: ComposerCommand; readonly arguments?: string } | undefined {
    const match = /^\/([A-Za-z0-9][A-Za-z0-9._:-]*)(?:\s([\s\S]*))?$/.exec(text);
    if (!match) return undefined;
    const name = match[1]!;
    const command = commands.find(
        (candidate) => candidate.id === name || candidate.label.replace(/^\//, "") === name,
    );
    if (!command) return undefined;
    const argumentsValue = match[2];
    return {
        command,
        ...(argumentsValue === undefined ? {} : { arguments: argumentsValue }),
    };
}

/** Whether two complete command catalogs say the same thing in the same order. */
function commandsEqual(
    left: readonly ComposerCommand[],
    right: readonly ComposerCommand[],
): boolean {
    return (
        left.length === right.length &&
        left.every((command, index) => {
            const candidate = right[index];
            return (
                candidate !== undefined &&
                command.id === candidate.id &&
                command.label === candidate.label &&
                command.description === candidate.description &&
                command.hasArguments === candidate.hasArguments &&
                command.kind === candidate.kind
            );
        })
    );
}

/**
 * The derived command/mention/shell reading of one draft under its capability
 * set. Generated voice text, and text sent with quotes or a forwarded message,
 * is a message: it opens no command picker and runs no shell command, whatever
 * it starts with.
 */
function draftDerive(
    text: string,
    draft: Pick<ComposerSnapshot, "capabilities" | "voiceDraft" | "attachments">,
): {
    commandQuery?: string;
    mentionQuery?: string;
    mentionTrigger?: ComposerMentionTrigger;
    shellCommand?: string;
} {
    const { capabilities } = draft;
    const message =
        draft.voiceDraft === true ||
        draft.attachments.some(
            (attachment) =>
                attachment.kind === "messageQuote" || composerCarriedMessageIs(attachment),
        );
    const commandQuery = message ? undefined : commandQueryOf(text, capabilities.commands);
    const shellCommand =
        !message && capabilities.shellMode && text.trimStart().startsWith("!")
            ? text.trim().slice(1).trim()
            : undefined;
    const mention =
        capabilities.mentions && commandQuery === undefined
            ? composerMentionTokenOf(text)
            : undefined;
    return {
        commandQuery,
        mentionQuery: mention?.query,
        mentionTrigger: mention?.trigger,
        shellCommand,
    };
}

/** What the draft is sending and still shows, when it waits for the message to be taken. */
export function composerHeldDraft(submission: ComposerSubmission): ComposerHeldDraft | undefined {
    return submission.status === "pending" ? submission.held : undefined;
}

/** An edit makes a draft unsent again, except one that stays put while it is being sent. */
function submissionEdited(submission: ComposerSubmission): ComposerSubmission {
    return composerHeldDraft(submission) === undefined ? { status: "idle" } : submission;
}

/** What is left of a draft once what it sent is out: everything written since. */
function heldDraftRemainder(
    snapshot: ComposerSnapshot,
    held: ComposerHeldDraft,
): Pick<ComposerSnapshot, "text" | "attachments"> {
    return {
        text: snapshot.text.startsWith(held.text)
            ? snapshot.text.slice(held.text.length).trimStart()
            : snapshot.text,
        attachments: snapshot.attachments.filter((item) => !held.attachmentIds.includes(item.id)),
    };
}

/** Creates one self-contained composer store; every local mutation updates first and then emits. */
export function composerStoreCreate(
    scopeId: string,
    options: ComposerStoreOptions = {},
): ComposerStore {
    const output = options.output ?? (() => undefined);
    const now = options.now ?? Date.now;
    return createStore<ComposerState>()((set, get) => ({
        scopeId,
        text: options.text ?? "",
        attachments: options.attachments?.map((attachment) => ({ ...attachment })) ?? [],
        revision: 0,
        submission: { status: "idle" },
        focused: false,
        audience: options.audience ?? "agents",
        agentUserIds: [...(options.agentUserIds ?? [])],
        capabilities: options.capabilities ?? composerCapabilitiesNone,
        mentionCandidates: [],
        ...draftDerive(options.text ?? "", {
            capabilities: options.capabilities ?? composerCapabilitiesNone,
            attachments: options.attachments ?? [],
        }),

        textUpdate(text): void {
            const previous = get();
            if (previous.text === text) return;
            const derived = draftDerive(text, previous);
            const mentionQueryChanged =
                derived.mentionQuery !== previous.mentionQuery ||
                derived.mentionTrigger !== previous.mentionTrigger;
            // A narrowed token keeps the candidates it already has until the
            // owner answers the new one. Emptying the list on every keystroke
            // makes the picker blink out and back for as long as the reader is
            // typing; the standing list is refined in place instead.
            const mentionEnded =
                derived.mentionQuery === undefined ||
                derived.mentionTrigger !== previous.mentionTrigger;
            set({
                text,
                ...(text.length === 0 ? { voiceDraft: undefined } : {}),
                revision: previous.revision + 1,
                submission: submissionEdited(previous.submission),
                textUpdatedAt: now(),
                ...derived,
                ...(mentionEnded ? { mentionCandidates: [] } : {}),
            });
            output({ type: "textUpdated", scopeId, text });
            if (mentionQueryChanged)
                output({
                    type: "mentionQueryUpdated",
                    scopeId,
                    query: derived.mentionQuery,
                    trigger: derived.mentionTrigger,
                });
        },

        focusUpdate(focused): void {
            if (get().focused === focused) return;
            set({ focused });
            output({ type: "focusUpdated", scopeId, focused });
        },

        attachmentAdd(attachment): void {
            const previous = get();
            if (previous.attachments.some((item) => item.id === attachment.id)) return;
            const storedAttachment = { ...attachment };
            // A draft carries one message, forwarded or answered: the newer takes the older's place.
            const kept = composerCarriedMessageIs(attachment)
                ? previous.attachments.filter((item) => !composerCarriedMessageIs(item))
                : previous.attachments;
            const attachments = [...kept, storedAttachment];
            set({
                attachments,
                revision: previous.revision + 1,
                submission: submissionEdited(previous.submission),
                ...draftDerive(previous.text, { ...previous, attachments }),
            });
            output({ type: "attachmentAdded", scopeId, attachment: storedAttachment });
        },

        attachmentRemove(attachmentId): void {
            const previous = get();
            if (!previous.attachments.some((item) => item.id === attachmentId)) return;
            // It is on its way with the message already.
            if (composerHeldDraft(previous.submission)?.attachmentIds.includes(attachmentId))
                return;
            const attachments = previous.attachments.filter((item) => item.id !== attachmentId);
            set({
                attachments,
                revision: previous.revision + 1,
                submission: submissionEdited(previous.submission),
                ...draftDerive(previous.text, { ...previous, attachments }),
            });
            output({ type: "attachmentRemoved", scopeId, attachmentId });
        },

        quoteAdd(quote): void {
            const previous = get();
            // A draft on its way out is not edited under it: its confirmation
            // clears exactly what was sent, and a quote added now would go too.
            if (composerQuoteRefusal(previous) !== undefined) return;
            const text = composerQuoteTextClip(quote.text, quote.codeBlock);
            const comment = quote.comment?.trim() ?? "";
            if (
                text.length === 0 ||
                previous.attachments.some((item) => item.id === quote.id) ||
                composerQuoteOf(previous.attachments, quote.source) !== undefined
            )
                return;
            previous.attachmentAdd({
                kind: "messageQuote",
                id: quote.id,
                text,
                ...(comment.length > 0 ? { comment } : {}),
                ...(quote.codeBlock ? { codeBlock: true } : {}),
                ...(quote.codeBlock && quote.language ? { language: quote.language } : {}),
                ...(quote.source ? { source: quote.source } : {}),
            });
        },

        quoteCommentUpdate(quoteId, comment): void {
            const previous = get();
            const quote = previous.attachments.find((item) => item.id === quoteId);
            const next = comment.trim();
            if (
                previous.submission.status === "pending" ||
                quote?.kind !== "messageQuote" ||
                (quote.comment ?? "") === next
            )
                return;
            const { comment: _replaced, ...rest } = quote;
            set({
                attachments: previous.attachments.map((item) =>
                    item === quote ? (next.length > 0 ? { ...rest, comment: next } : rest) : item,
                ),
                revision: previous.revision + 1,
                submission: submissionEdited(previous.submission),
            });
            output({ type: "quoteCommentUpdated", scopeId, quoteId, comment: next });
        },

        audienceUpdate(audience): void {
            const previous = get();
            if (previous.audience === audience) return;
            set({
                audience,
                revision: previous.revision + 1,
                submission: submissionEdited(previous.submission),
            });
            output({ type: "audienceUpdated", scopeId, audience });
        },

        audienceToggle(): void {
            get().audienceUpdate(get().audience === "agents" ? "people" : "agents");
        },

        agentUserAdd(agentUserId): void {
            const previous = get();
            if (previous.agentUserIds.includes(agentUserId)) return;
            set({
                agentUserIds: [...previous.agentUserIds, agentUserId],
                revision: previous.revision + 1,
                submission: submissionEdited(previous.submission),
            });
            output({ type: "agentUserAdded", scopeId, agentUserId });
        },

        agentUserRemove(agentUserId): void {
            const previous = get();
            if (!previous.agentUserIds.includes(agentUserId)) return;
            set({
                agentUserIds: previous.agentUserIds.filter((id) => id !== agentUserId),
                revision: previous.revision + 1,
                submission: submissionEdited(previous.submission),
            });
            output({ type: "agentUserRemoved", scopeId, agentUserId });
        },

        commandInvoke(commandId): void {
            const previous = get();
            if (previous.voiceDraft || composerHeldDraft(previous.submission)) return;
            if (!previous.capabilities.commands.some((command) => command.id === commandId)) return;
            const textUpdatedAt = now();
            set({
                text: "",
                revision: previous.revision + 1,
                submission: { status: "idle" },
                textUpdatedAt,
                commandQuery: undefined,
                mentionQuery: undefined,
                mentionTrigger: undefined,
                shellCommand: undefined,
                mentionCandidates: [],
            });
            // The command draft is persisted by the same output as ordinary
            // text. Clearing only this in-memory store lets a later durable
            // draft reconciliation restore it and reopen its picker.
            output({ type: "textUpdated", scopeId, text: "" });
            output({ type: "commandInvoked", scopeId, commandId });
        },

        textSubmit(): void {
            const previous = get();
            if (
                previous.submission.status === "pending" ||
                (previous.attachments.length === 0
                    ? previous.text.length === 0
                    : !composerHasContent(previous))
            )
                return;
            const commandInvocation =
                !previous.voiceDraft && previous.attachments.length === 0
                    ? commandInvocationOf(previous.text, previous.capabilities.commands)
                    : undefined;
            if (commandInvocation !== undefined) {
                set({ submission: { status: "pending", revision: previous.revision } });
                output({
                    type: "commandInvoked",
                    scopeId,
                    commandId: commandInvocation.command.id,
                    ...(commandInvocation.arguments === undefined
                        ? {}
                        : { arguments: commandInvocation.arguments }),
                    revision: previous.revision,
                });
                return;
            }
            // An open command palette is an affordance, not a message: Enter picks
            // nothing and sends nothing until the caller invokes a command.
            if (!previous.voiceDraft && previous.commandQuery !== undefined) return;
            if (!previous.voiceDraft && previous.shellCommand !== undefined) {
                if (previous.shellCommand.length === 0) return;
                set({ submission: { status: "pending", revision: previous.revision } });
                output({
                    type: "shellCommandSubmitted",
                    scopeId,
                    command: previous.shellCommand,
                    revision: previous.revision,
                });
                return;
            }
            set({ submission: { status: "pending", revision: previous.revision } });
            output({
                type: "textSubmitted",
                scopeId,
                text: previous.text,
                attachments: previous.attachments,
                revision: previous.revision,
                audience: previous.audience,
                agentUserIds: previous.audience === "agents" ? previous.agentUserIds : [],
            });
        },

        composerInput(event): void {
            const snapshot = get();
            switch (event.type) {
                case "voiceTextAppended": {
                    if (snapshot.submission.status === "pending") return;
                    if (snapshot.text.length > 0 && !snapshot.voiceDraft) return;
                    // Quotes are a reply typed by hand, and a forwarded or answered message
                    // waits for words of the reader's own; a voice draft goes without either.
                    if (
                        snapshot.attachments.some(
                            (item) =>
                                item.kind === "messageQuote" || composerCarriedMessageIs(item),
                        )
                    )
                        return;
                    const text = snapshot.text ? `${snapshot.text}\n\n${event.text}` : event.text;
                    set({
                        text,
                        voiceDraft: true,
                        revision: snapshot.revision + 1,
                        submission: { status: "idle" },
                        textUpdatedAt: now(),
                        ...draftDerive(text, { ...snapshot, voiceDraft: true }),
                    });
                    return;
                }
                case "textReconciled":
                    if (snapshot.voiceDraft || composerHeldDraft(snapshot.submission)) return;
                    if (snapshot.text !== event.text)
                        set({
                            text: event.text,
                            revision: snapshot.revision + 1,
                            submission: { status: "idle" },
                            ...draftDerive(event.text, snapshot),
                        });
                    return;
                case "commandsReconciled": {
                    if (commandsEqual(snapshot.capabilities.commands, event.commands)) return;
                    const commands = event.commands.map((command) => ({ ...command }));
                    const capabilities = { ...snapshot.capabilities, commands };
                    set({
                        capabilities,
                        ...draftDerive(snapshot.text, { ...snapshot, capabilities }),
                    });
                    return;
                }
                case "mentionCandidatesReconciled":
                    // A response for a token the reader has already left is stale.
                    if (
                        snapshot.mentionQuery === event.query &&
                        snapshot.mentionTrigger === event.trigger
                    )
                        set({ mentionCandidates: event.candidates });
                    return;
                case "agentUsersReconciled": {
                    const allowed = new Set(event.agentUserIds);
                    const agentUserIds = snapshot.agentUserIds.filter((id) => allowed.has(id));
                    if (
                        agentUserIds.length === snapshot.agentUserIds.length &&
                        agentUserIds.every((id, index) => id === snapshot.agentUserIds[index])
                    )
                        return;
                    if (snapshot.submission.status === "pending") set({ agentUserIds });
                    else
                        set({
                            agentUserIds,
                            revision: snapshot.revision + 1,
                            submission: { status: "idle" },
                        });
                    return;
                }
                case "submissionHeld":
                    if (
                        snapshot.submission.status === "pending" &&
                        snapshot.submission.revision === event.revision &&
                        snapshot.revision === event.revision
                    )
                        set({
                            submission: {
                                ...snapshot.submission,
                                held: {
                                    text: snapshot.text,
                                    attachmentIds: snapshot.attachments.map((item) => item.id),
                                },
                            },
                        });
                    return;
                case "submissionConfirmed": {
                    const held = composerHeldDraft(snapshot.submission);
                    if (held !== undefined && snapshot.revision !== event.revision) {
                        if (
                            snapshot.submission.status !== "pending" ||
                            snapshot.submission.revision !== event.revision
                        )
                            return;
                        const rest = heldDraftRemainder(snapshot, held);
                        set({
                            ...rest,
                            ...(rest.text.length === 0 ? { voiceDraft: undefined } : {}),
                            revision: snapshot.revision + 1,
                            submission: { status: "idle" },
                            mentionCandidates: [],
                            ...draftDerive(rest.text, { ...snapshot, ...rest }),
                        });
                        return;
                    }
                    if (
                        snapshot.submission.status === "pending" &&
                        snapshot.submission.revision === event.revision &&
                        snapshot.revision === event.revision
                    )
                        set({
                            text: "",
                            voiceDraft: undefined,
                            attachments: [],
                            submission: { status: "idle" },
                            commandQuery: undefined,
                            mentionQuery: undefined,
                            mentionTrigger: undefined,
                            shellCommand: undefined,
                            mentionCandidates: [],
                        });
                    return;
                }
                case "quotesSent": {
                    const sent = new Set(event.quoteIds);
                    const attachments = snapshot.attachments.filter(
                        (item) => item.kind !== "messageQuote" || !sent.has(item.id),
                    );
                    if (attachments.length === snapshot.attachments.length) return;
                    // A later send of this draft, pending or failed, keeps its
                    // standing: a pending one still clears on its confirmation.
                    set({
                        attachments,
                        ...(snapshot.submission.status === "pending"
                            ? {}
                            : { revision: snapshot.revision + 1 }),
                        ...draftDerive(snapshot.text, { ...snapshot, attachments }),
                    });
                    return;
                }
                case "submissionReturned": {
                    const { error } = event;
                    if (
                        snapshot.voiceDraft ||
                        snapshot.submission.status === "pending" ||
                        (error === undefined &&
                            (snapshot.text.length > 0 || snapshot.attachments.length > 0))
                    )
                        return;
                    const text = [event.text, snapshot.text]
                        .filter((part) => part.length > 0)
                        .join("\n\n");
                    const attachments = [...event.attachments, ...snapshot.attachments];
                    const revision = snapshot.revision + 1;
                    set({
                        text,
                        attachments,
                        revision,
                        submission:
                            error === undefined
                                ? { status: "idle" }
                                : { status: "failed", revision, error },
                        textUpdatedAt: now(),
                        ...draftDerive(text, { ...snapshot, attachments }),
                    });
                    return;
                }
                case "submissionFailed":
                    if (
                        snapshot.submission.status === "pending" &&
                        snapshot.submission.revision === event.revision &&
                        // A draft that stayed put fails with whatever was added to it.
                        (snapshot.revision === event.revision ||
                            snapshot.submission.held !== undefined)
                    )
                        set({
                            submission: {
                                status: "failed",
                                revision: snapshot.revision,
                                error: event.error,
                            },
                        });
            }
        },
    }));
}
