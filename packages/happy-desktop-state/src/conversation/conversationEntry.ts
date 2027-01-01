import type { MessageBlock } from "happy-desktop-client";
import type {
    HappyAgentArtifactDisplay,
    HappyAgentArtifactId,
    HappyAgentArtifactType,
} from "../artifacts/artifactTypes.js";
import type { HappyAgentCloudAccountNotice } from "../happyAgent/happyAgentCloudChatAccount.js";
import type { HappyAgentSpaceResult } from "../spaces/spaceResult.js";
import type { HappyAgentLink } from "../links/linkRead.js";
import type { HappyAgentWidgetId } from "../widgets/widgetTypes.js";
import type { AgentTurnTraceSummary, UserError } from "../types.js";
import type {
    HappyMessagingForwardedFrom,
    HappyMessagingQuoted,
} from "../messaging/messagingTypes.js";
import type { ConversationAuthor } from "./conversationAuthor.js";
import type { HappyAgentEntityTile } from "../happyAgent/happyAgentTypes.js";
import type { HappyAgentGenUiToolCall } from "../happyAgent/happyAgentGenUiActionResult.js";
import type { HappyAgentGenUiSecretRequestTerms } from "../happyAgent/happyAgentGenUiActions.js";
import type { HappyAgentGenUiForm } from "../happyAgent/happyAgentGenUiForm.js";
import type { HappyAgentForm, HappyAgentFormRef } from "../happyAgent/happyAgentFormRequest.js";

/** Structured value carried verbatim from an agent tool call into its render. */
export type ConversationJson =
    | string
    | number
    | boolean
    | null
    | readonly ConversationJson[]
    | { readonly [key: string]: ConversationJson };

/** The producer's compiled Gen UI document, carried unchanged in a tool message. */
export type ConversationGenUiDocument = Extract<
    NonNullable<Extract<MessageBlock, { type: "tool_call" }>["presentation"]>,
    { type: "gen_ui" }
>["document"];

/** One picture an inline Gen UI card shows, at the address its bytes are served from. */
export interface ConversationGenUiImage {
    /** How the card's render `image` elements name it: `media/<n>`. */
    readonly file: string;
    /** The bytes, `GET /v0/agents/:agentId/tool-calls/:callId/media/:n`, on the connection's origin. */
    readonly url: string;
    readonly width: number;
    readonly height: number;
    readonly thumbhash: string;
}

/** A widget a `widget_present` call showed, as the call names it. */
export interface ConversationGenUiWidget {
    readonly widgetId: HappyAgentWidgetId;
    /** Its name when presented. */
    readonly name: string;
}

/**
 * The inline card a tool call showed and the server recorded with its result:
 * `request_secret`'s, whose secret and plugin elements are saved through the
 * call under the terms the call asked for, and a pending `join_computer`'s,
 * whose owner approves or denies the agent through it.
 */
export interface ConversationGenUiCard {
    readonly toolCall: HappyAgentGenUiToolCall;
    /** A secret card's terms; `null` for a plain request and for every other card. */
    readonly terms: HappyAgentGenUiSecretRequestTerms | null;
    /** Markdown the call wrote for the top of its secret form, when it wrote any. */
    readonly instructions?: string;
}

/**
 * A form a `gen_ui` call showed: the call its answers are sent to, and the
 * form's state as the server keeps it on that call (FORMS.md).
 */
export interface ConversationGenUiForm extends HappyAgentGenUiForm {
    readonly toolCall: HappyAgentGenUiToolCall;
}

/**
 * One reaction bucket on a conversation message: the aggregate counts a reader
 * sees, without the actor list (loaded on demand by the owning surface).
 */
export interface ConversationReaction {
    readonly key: string;
    readonly emoji?: string;
    readonly customEmojiId?: string;
    readonly count: number;
    readonly reacted: boolean;
    /**
     * Who reacted, as far as known: "You" first when the reader did, then
     * the rest of the first 20 by name. `count` says how many more there are.
     */
    readonly reactorNames?: readonly string[];
}

/**
 * What makes a picture a sticker: it is drawn without a bubble at sticker
 * size, by the server's word alone. A message holds its own copy, so a sticker
 * or pack that is gone since changes nothing here.
 */
export interface ConversationSticker {
    /** Lowercase hexadecimal SHA-256 of the bytes: the same digest is the same picture everywhere. */
    readonly digest: string;
    /** What it shows and means. */
    readonly description: string;
    /** The emoji it stands for, its main one first. */
    readonly emoji: readonly string[];
    /** Its picture moves, and is played once. */
    readonly animated: boolean;
    readonly stickerId?: string;
    /** The pack its page shows, when it is one the reader may see. */
    readonly packId?: string;
}

/** Whether a sticker stands the same as another. */
export function conversationStickerEqual(
    left: ConversationSticker | undefined,
    right: ConversationSticker | undefined,
): boolean {
    if (left === right) return true;
    return (
        left !== undefined &&
        right !== undefined &&
        left.digest === right.digest &&
        left.description === right.description &&
        left.animated === right.animated &&
        left.stickerId === right.stickerId &&
        left.packId === right.packId &&
        left.emoji.length === right.emoji.length &&
        left.emoji.every((emoji, index) => emoji === right.emoji[index])
    );
}

/**
 * One local attachment projected into a message.
 */
export type ConversationAttachment =
    | {
          readonly kind: "inlineImage";
          /** Stable within its message, so a row keeps identity across reconciles. */
          readonly id: string;
          readonly mediaType: string;
          /** Base64 payload exactly as the producer supplied it. */
          readonly data: string;
          /**
           * Intrinsic pixel size read from the payload's own header, so a surface
           * reserves this image's real box instead of one invented shape for
           * every image. Absent only for a format the header parser cannot read.
           */
          readonly width?: number;
          readonly height?: number;
          readonly detail?: "high" | "original";
      }
    | {
          readonly kind: "linked";
          /** Stable identity supplied by the producer. */
          readonly id: string;
          readonly attachmentKind: "audio" | "file" | "image" | "url" | "video" | "applet";
          readonly name: string;
          readonly source: string;
          readonly description?: string;
          readonly mediaType?: string;
          readonly bytes?: number;
          readonly width?: number;
          readonly height?: number;
          readonly durationMs?: number;
          readonly pages?: number;
          /** Render a playable video in the transcript rather than as a file card. */
          readonly inlinePlayback?: true;
          readonly thumbhash?: string;
          /** Fetchable thumbnail for a linked card, such as an imported applet icon. */
          readonly thumbnailUrl?: string;
          /** Smaller image the shared gallery can draw inline while opening the original on demand. */
          readonly imagePreviewUrl?: string;
          /** Capability-scoped HTTP(S) address the host may open or download. */
          readonly openUrl?: string;
          /** Imported applet identity, opened through the owning Happy Agent rather than as a URL. */
          readonly applet?: string;
          readonly appletPath?: string;
          readonly appletQuery?: Readonly<Record<string, string>>;
          /** Set when the picture is a sticker, always the message's only content. */
          readonly sticker?: ConversationSticker;
      };

/**
 * The render projection of one authored local-Happy Agent message.
 */
export interface ConversationMessageProjection {
    readonly id: string;
    /** Local Happy Agent session identity; retained under its historical render-field name. */
    readonly chatId: string;
    readonly sessionId?: string;
    readonly sequence: string;
    /** Local stream change marker used to preserve row identity during projection. */
    readonly changePts: string;
    readonly sender?: ConversationAuthor;
    readonly text: string;
    /** Rich text explicitly authored by a person, rather than an agent prompt. */
    readonly bodyFormat?: "plain" | "markdown";
    /** If present, only these user references are mentions, not arbitrary pasted links. */
    readonly mentionUserIds?: readonly string[];
    /**
     * Its author mentioned everyone in its channel with `@channel`; `reader`
     * says whether that names the reader, who did not write it.
     */
    readonly channelMention?: { readonly reader: boolean };
    /** Its author's agent wrote it as them, which its time always says. */
    readonly viaAgent?: true;
    readonly edited?: true;
    readonly deleted?: true;
    readonly generationStatus?: "streaming" | "complete" | "failed";
    readonly agentTrace?: AgentTurnTraceSummary;
    readonly reactions: readonly ConversationReaction[];
    readonly attachments: readonly ConversationAttachment[];
    readonly createdAt: string;
}

/**
 * How an agent is pictured, the same way its own row pictures it: a bot's
 * picture or a team task's owner's photo, or for anything with no picture of
 * its own the live placeholder its seed picks — the ID the phone picks it by.
 * `grayscale` draws it in black and white, as a task wears its owner's face
 * once they have left it.
 */
export type ConversationAgentFace = (
/** `tile` says the picture is an icon, drawn on that tile. */
| { readonly kind: "image"; readonly url: string; readonly tile?: HappyAgentEntityTile }
    | { readonly kind: "placeholder"; readonly seed: string }
) & { readonly grayscale?: true };

/** A known agent as a transcript names it. */
export interface ConversationAgentIdentity {
    readonly name: string;
    readonly face: ConversationAgentFace;
}

/** Lifecycle of one piece of agent activity, shared by tool calls and shell runs. */
export type ConversationActivityStatus =
    | "running"
    | "awaitingApproval"
    | "success"
    | "failed"
    | "stopped";

export type ConversationDiffKind = "add" | "delete" | "update";
export type ConversationDiffLineKind = "add" | "context" | "delete";

export interface ConversationDiffLine {
    readonly kind: ConversationDiffLineKind;
    readonly text: string;
}

export interface ConversationDiffHunk {
    readonly oldStart: number;
    readonly newStart: number;
    readonly lines: readonly ConversationDiffLine[];
}

export interface ConversationFileDiff {
    readonly path: string;
    readonly kind: ConversationDiffKind;
    readonly hunks: readonly ConversationDiffHunk[];
    readonly language?: string;
    readonly added?: number;
    readonly deleted?: number;
    readonly omittedLines?: number;
}

/**
 * What one presented media item is, as the producer declared it: a picture and
 * a recording play inline, a document and any other file open as a file.
 */
export type ConversationMediaKind = "image" | "video" | "document" | "file";

/**
 * One file a tool call put in front of the reader. The transcript carries its
 * facts and a placeholder, never its bytes: `url` is where the owning Happy
 * Agent serves them, on the same authenticated origin every other transcript
 * image is read from.
 */
export interface ConversationMediaItem {
    readonly kind: ConversationMediaKind;
    readonly name: string;
    readonly mimeType: string;
    /** Size of the bytes behind `url`. */
    readonly size: number;
    /** Intrinsic pixel size, so the inline box is reserved before the bytes arrive. */
    readonly width?: number;
    readonly height?: number;
    /**
     * Pixels per point, over 1 for a high-density capture (2 for a Retina
     * screenshot). Absent is 1×. The item is never drawn past its point size,
     * `width / scale` by `height / scale`.
     */
    readonly scale?: number;
    /** ThumbHash painted at the item's aspect ratio until the bytes load. */
    readonly thumbhash?: string;
    readonly url: string;
    /**
     * The file the tool showed this from: the path as the agent wrote it, and
     * as it resolved on the agent's machine. A reply's layout names a picture
     * by either. Absent for media recorded before sources were kept.
     */
    readonly source?: ConversationMediaSource;
    /** Set when the agent sent the picture as a sticker. */
    readonly sticker?: ConversationSticker;
}

export interface ConversationMediaSource {
    readonly path: string;
    readonly absolutePath: string;
}

/**
 * How the producer asked a call's media to be arranged. Absent, the surface
 * lays the items out itself. `columns` is an equal-column grid, the shape a
 * run of image reads (two) or generated images (one) is shown in. `tree` is a
 * layout the agent wrote, as closed typed nodes: every item it names appears
 * exactly once, and an item it left out is appended after it.
 */
export type ConversationMediaLayout =
    | { readonly type: "columns"; readonly columns: 1 | 2 }
    | { readonly type: "tree"; readonly root: readonly ConversationMediaLayoutNode[] };

export type ConversationMediaLayoutTag =
    | "div"
    | "section"
    | "figure"
    | "figcaption"
    | "p"
    | "span"
    | "strong"
    | "em"
    | "code";

export type ConversationMediaLayoutNode =
    | {
          readonly type: "element";
          readonly tag: ConversationMediaLayoutTag;
          readonly style?: ConversationMediaLayoutStyle;
          readonly children: readonly ConversationMediaLayoutNode[];
      }
    /** One of the call's items, by its position in `items`. */
    | {
          readonly type: "item";
          readonly index: number;
          readonly alt?: string;
          readonly style?: ConversationMediaLayoutStyle;
      }
    | { readonly type: "text"; readonly text: string }
    | { readonly type: "break" };

/**
 * Every CSS property a layout may set, by its React name. The set is closed
 * and mirrors the protocol's `MediaLayoutStyleKey` (less `fontSize` and
 * `tone`, which are theme roles, not CSS).
 */
export const CONVERSATION_MEDIA_LAYOUT_CSS_PROPERTIES = [
    "display",
    "flexDirection",
    "flexWrap",
    "flexFlow",
    "flex",
    "flexGrow",
    "flexShrink",
    "flexBasis",
    "order",
    "justifyContent",
    "alignContent",
    "placeContent",
    "justifyItems",
    "alignItems",
    "placeItems",
    "justifySelf",
    "alignSelf",
    "placeSelf",
    "gap",
    "rowGap",
    "columnGap",
    "gridTemplateColumns",
    "gridTemplateRows",
    "gridAutoColumns",
    "gridAutoRows",
    "gridAutoFlow",
    "gridColumn",
    "gridRow",
    "gridColumnStart",
    "gridColumnEnd",
    "gridRowStart",
    "gridRowEnd",
    "width",
    "height",
    "minWidth",
    "minHeight",
    "maxWidth",
    "maxHeight",
    "aspectRatio",
    "boxSizing",
    "padding",
    "paddingTop",
    "paddingRight",
    "paddingBottom",
    "paddingLeft",
    "margin",
    "marginTop",
    "marginRight",
    "marginBottom",
    "marginLeft",
    "borderRadius",
    "overflow",
    "overflowX",
    "overflowY",
    "objectFit",
    "objectPosition",
    "verticalAlign",
    "textAlign",
    "fontWeight",
    "fontStyle",
    "lineHeight",
] as const;

export type ConversationMediaLayoutCssProperty =
    (typeof CONVERSATION_MEDIA_LAYOUT_CSS_PROPERTIES)[number];

/**
 * The presentation a layout node asks for.
 *
 * A deliberate exception to typed values end to end: each CSS property's
 * value is a normalized CSS string, because grid tracks, `repeat(auto-fill,
 * minmax(…))`, line/span pairs, and `auto 16 / 9` would otherwise need a
 * typed tree serialized twice, by the daemon and here, and the two would
 * drift. The keys are closed, and every value has passed the protocol's own
 * per-property grammar (`mediaLayoutStyleValue` in
 * `happy-desktop-client`) a second time on this side of the wire. That
 * grammar admits only lowercase keywords, bounded non-negative numbers in
 * px/%/em/rem/fr, and `repeat`/`minmax`/`fit-content`: no colour, `url`,
 * `var`, `calc`, quote, escape, or `!`, so a value can neither load anything
 * nor reach outside the layout's own contained box. Colour and type size stay
 * typed theme roles.
 */
export type ConversationMediaLayoutStyle = {
    readonly [Property in ConversationMediaLayoutCssProperty]?: string;
} & {
    readonly fontSize?: "small" | "normal" | "large" | "title";
    readonly tone?: "default" | "muted" | "accent";
};

/**
 * The positions of a call's items in the order the reader meets them: the
 * order a tree names them in, else the order they were presented in.
 */
export function conversationMediaOrder(
    count: number,
    layout: ConversationMediaLayout | undefined,
): readonly number[] {
    if (layout?.type !== "tree") return Array.from({ length: count }, (_, index) => index);
    const order: number[] = [];
    const visit = (nodes: readonly ConversationMediaLayoutNode[]) => {
        for (const node of nodes) {
            if (node.type === "item") order.push(node.index);
            else if (node.type === "element") visit(node.children);
        }
    };
    visit(layout.root);
    return order;
}

/** The rich body an activity expands into, when the producer knows its shape. */
export type ConversationActivityPresentation =
    | { readonly type: "space"; readonly space: HappyAgentSpaceResult }
    /** A repository checkout the call ran or queued, and how it went. */
    | {
          readonly type: "checkout";
          readonly repository: string;
          readonly branch: string;
          /** Where it is, relative to the workspace root. */
          readonly folder: string;
          readonly status: "pending" | "ready" | "failed";
          /** The server's words for why a `failed` checkout failed. */
          readonly error?: string;
      }
    | {
          readonly type: "agentSpawn";
          /** The catalog identity resolved for this spawn, never a live lookup. */
          readonly model?: {
              readonly modelId: string;
              readonly providerId: string;
              readonly name: string;
          };
          readonly agentId?: string;
          /** The agent it made, as the window knows it now: its name, face, and whether it works. */
          readonly agent?: ConversationAgentIdentity;
      }
    | {
          readonly type: "compaction";
          readonly trigger: "manual" | "automatic";
          readonly tokensBefore?: number;
          readonly tokensAfter?: number;
          readonly failureReason?: string;
      }
    | {
          readonly type: "exploration";
          readonly operations: readonly (
              | { readonly kind: "list"; readonly target: string }
              | { readonly kind: "read"; readonly name: string }
              | {
                    readonly kind: "search";
                    readonly command: string;
                    readonly path?: string;
                    readonly query?: string;
                }
          )[];
      }
    | {
          readonly type: "fileDiff";
          readonly files: readonly ConversationFileDiff[];
          readonly omittedFiles?: number;
      }
    | {
          readonly type: "execCommand";
          readonly command: string;
          readonly output: string;
          /** Present only when the command belongs to a detached terminal. */
          readonly backgroundProcessId?: number;
      }
    | {
          readonly type: "backgroundTerminalInteraction";
          readonly command: string;
          readonly input: string;
          /** Present when the interaction belongs to a detached terminal. */
          readonly backgroundProcessId?: number;
      }
    | {
          readonly type: "search";
          readonly target: "web" | "x";
          readonly query: string;
          readonly sources?: readonly { readonly url: string; readonly title: string }[];
      }
    /** Files the call generated or presented, shown inline beneath the call. */
    | {
          readonly type: "media";
          readonly items: readonly ConversationMediaItem[];
          readonly layout?: ConversationMediaLayout;
      }
    /**
     * Direct message content, with no artifact identity. Its pictures are the
     * call's own media; `card` is set when the server recorded it as an inline card.
     */
    | {
          readonly type: "gen_ui";
          readonly document: ConversationGenUiDocument;
          readonly images?: readonly ConversationGenUiImage[];
          /** It came with a message forwarded here: it shows, and nothing in it acts. */
          readonly displayOnly?: true;
          readonly card?: ConversationGenUiCard;
          /** Set when the card is a form, with the state its call carries. */
          readonly form?: ConversationGenUiForm;
          /** Set when the call raised a GenUI Form: the transcript draws one line, the tray the form. */
          readonly formRef?: HappyAgentFormRef;
          /**
           * Set when the card is a widget a call presented: `document` and
           * `images` are its card when presented, which stands for the live
           * one where the server keeps widgets, and once it is deleted.
           */
          readonly widget?: ConversationGenUiWidget;
      }
    /**
     * The artifact a call made, changed, or took up. `shows` is `"latest"`
     * where the chat follows the artifact as it changes — where an HTML
     * artifact is shown inline — and `"version"` where the call records one
     * version, shown as a card that opens it.
     */
    | {
          readonly type: "artifact";
          readonly artifactId: HappyAgentArtifactId;
          readonly version: number;
          readonly artifactType: HappyAgentArtifactType;
          /** The title at publication; a surface with live titles prefers those. */
          readonly title: string;
          readonly shows: "latest" | "version";
      }
    /** A link the call showed, which opens on the reader's click. */
    | {
          readonly type: "link";
          readonly link: HappyAgentLink;
          /** What the agent calls it. */
          readonly title: string;
          /** The computer it opens on, as it was named when shown. */
          readonly computerName?: string;
      }
    /** A web page the call asked the chat to show inline, through the agent's network. */
    | {
          readonly type: "page";
          readonly url: string;
          readonly title: string;
          readonly display: HappyAgentArtifactDisplay | null;
      };

/** A repository checkout that failed, in the server's words. */
export interface ConversationCheckoutFailure {
    readonly repository: string;
    readonly branch: string;
    readonly error: string;
}

export interface ConversationActivityFailure {
    readonly kind: "execution_failed" | "interrupted" | "invalid_arguments" | "tool_unavailable";
    readonly message?: string;
}

/** Why an activity is paused for a human decision, shown inline with its row. */
export interface ConversationActivityReview {
    readonly action: string;
    readonly reason: string;
    readonly decision: "allow" | "ask" | "deny";
    readonly risk: "low" | "medium" | "high" | "critical";
    readonly userAuthorization: "unknown" | "low" | "medium" | "high";
}

/** What a call that starts or messages another agent handed it. */
export interface ConversationToolBrief {
    /** A few lines for people: a new agent's steps, or what a message says. */
    readonly summary: string;
    /** Everything the other agent read. */
    readonly text: string;
    /** The agent a message went to. */
    readonly toAgentId?: string;
}

/** One tool invocation with everything a reader needs at a glance plus on demand. */
export interface ConversationToolCall {
    readonly toolCallId: string;
    /** A compact transcript row keeps its own label when the separate preview arrives. */
    readonly details?: {
        readonly messageId: string;
        readonly error?: string;
        readonly preview?: ConversationToolCall;
    };
    readonly toolName: string;
    readonly arguments: ConversationJson;
    readonly status: ConversationActivityStatus;
    /** Plain process text reported live or saved in the command's final result. */
    readonly commandStatus?: string;
    readonly display?: string;
    /**
     * The result as the tool returned it: `display` is its text. A detail
     * surface reads a known tool's own fields from it, such as a command's
     * `stdout` and `exitCode`, instead of showing the whole value as JSON.
     */
    readonly result?: ConversationJson;
    readonly failed: boolean;
    readonly failure?: ConversationActivityFailure;
    readonly presentation?: ConversationActivityPresentation;
    /**
     * Repository checkouts that failed while this call ran, or whose failure
     * it reported: each told on the call, beneath what the call itself did.
     */
    readonly checkoutFailures?: readonly ConversationCheckoutFailure[];
    readonly review?: ConversationActivityReview;
    /**
     * The few words the call gave about what it does — a command's
     * description, a new agent's title, a message's explanation — when it
     * gave them. The row reads as this rather than as its raw input.
     */
    readonly summary?: string;
    /** Descriptions stand alone; a title or other subject can follow the row's verb. */
    readonly summaryKind?: "description" | "subject";
    /**
     * Set on a plugin tool's call: the plugin's name, which the row leads
     * with, and the tool's title from its store page when it has one.
     */
    readonly plugin?: ConversationToolPlugin;
    /**
     * What the call handed another agent, for people following the work: a
     * new agent's steps or what a message says, with the whole text behind it.
     */
    readonly brief?: ConversationToolBrief;
    /**
     * The call asked for a review and was granted temporary Full access, so it
     * ran outside the sandbox. Present only on that call: everything else, both
     * unreviewed and reviewed-but-sandboxed, is the ordinary case.
     */
    readonly elevated?: boolean;
}

/** Whose tool a plugin call was, in the plugin's own words. */
export interface ConversationToolPlugin {
    /** The plugin's name, such as "GitHub". */
    readonly name: string;
    /** The tool's title, such as "List workflow runs". */
    readonly title?: string;
}

/**
 * What an `agentActivity` entry is. Glanceable by default and expandable on
 * demand: nobody reads tool transcripts line by line, so every variant carries
 * a one-line identity plus the payload a reader can open.
 */
export type ConversationActivity =
    | { readonly kind: "tool"; readonly tool: ConversationToolCall }
    | { readonly kind: "reasoning"; readonly text: string; readonly streaming: boolean }
    /**
     * A message another agent addressed to this one. It arrives in the user
     * slot and steers the run exactly as the reader's own message would, but it
     * is two agents talking rather than dialogue with the person, so it takes
     * one activity row instead of a chat bubble that is not the reader's.
     */
    | {
          readonly kind: "agentMessage";
          /** The sending agent, exactly as Happy Agent identified it. */
          readonly agentId: string;
          /** That agent's name — a bot's, a task's, or a session's title — when known. */
          readonly agentName?: string;
          /** How that agent is pictured wherever else it is listed, when known. */
          readonly agentFace?: ConversationAgentFace;
          /** The message in far fewer words by its sender, up to 4 lines, when it gave one. */
          readonly textShort?: string;
          /**
           * The agent sent it to itself: a goal continuation, a message it
           * scheduled for itself, or a result it is owed, such as a pipeline's.
           */
          readonly self?: true;
          /** The message as it arrived, addressing envelope included. */
          readonly text: string;
      }
    | {
          readonly kind: "shell";
          readonly command: string;
          readonly output: string;
          readonly exitCode: number | null;
          readonly running: boolean;
          readonly timedOut: boolean;
      }
    /**
     * A step whose producer already labeled it. A live tool call can derive its
     * wording locally, while a summarized step carries its label and subject.
     * Both are one step of an agent's work and render as the same row.
     */
    | {
          readonly kind: "labeled";
          readonly label: string;
          readonly subject?: string;
          readonly status: ConversationActivityStatus;
          /** Literal commands and paths read as code; prose does not. */
          readonly mono: boolean;
      };

/** Something waiting on a human: the payload behind a local Happy Agent request entry. */
export type ConversationRequest =
    | {
          readonly kind: "userInput";
          readonly requestId: string;
          /** Shared Markdown background the agent gave for the questions. */
          readonly context?: string;
          readonly questions: readonly ConversationRequestQuestion[];
          readonly status: "pending";
          readonly answers?: never;
          readonly createdAt?: never;
          readonly resolvedAt?: never;
      }
    | {
          readonly kind: "userInput";
          readonly requestId: string;
          /** Shared Markdown background the agent gave for the questions. */
          readonly context?: string;
          readonly questions: readonly ConversationRequestQuestion[];
          readonly status: "answered";
          readonly answers: Readonly<Record<string, readonly string[]>>;
          /** When it was asked and answered; a call's recorded answer does not say. */
          readonly createdAt?: number;
          readonly resolvedAt?: number;
      }
    | {
          readonly kind: "permissionReview";
          readonly requestId: string;
          /** The paused call, so the row can show what is about to run. */
          readonly tool: ConversationToolCall;
          readonly review: ConversationActivityReview;
      };

/** Where a request stands; `pending` is the only state awaiting a human. */
export type ConversationRequestStatus =
    | "pending"
    | "processing"
    | "approved"
    | "denied"
    | "failed"
    | "expired";

/** One request-scoped local submission lifecycle rendered beside its request. */
export type ConversationRequestSubmission =
    | {
          readonly requestId: string;
          readonly status: "pending";
          readonly answers: Readonly<Record<string, readonly string[]>>;
      }
    | {
          readonly requestId: string;
          readonly status: "failed";
          readonly error: UserError;
          readonly answers: Readonly<Record<string, readonly string[]>>;
      };

/** The request's identity, stable across reconciles for every variant. */
export function requestId(request: ConversationRequest): string {
    return request.requestId;
}

export interface ConversationRequestQuestion {
    readonly id: string;
    readonly header: string;
    readonly question: string;
    readonly multiSelect: boolean;
    readonly required: boolean;
    readonly options: readonly ConversationRequestOption[];
}

export interface ConversationRequestOption {
    readonly label: string;
    readonly description: string;
}

/**
 * What a message's menu offers. `agentOpen` is on the messages of the reader's
 * own @happy agent in a channel, and opens that agent's conversation.
 */
export type ConversationMessageAction =
    | "reply"
    | "forward"
    | "markUnread"
    | "edit"
    | "delete"
    | "agentOpen";

/**
 * The message a message answers, as the line over it names it: who wrote it
 * and how it begins, already in the words the surface says.
 */
export interface ConversationMessageReplyTo {
    readonly messageId: string;
    readonly authorName: string;
    /** Its words on one line, or what stands for them, such as that it was deleted. */
    readonly excerpt: string;
    /** Its first photo or recording, drawn small beside its words. */
    readonly thumbnail?: { readonly url?: string; readonly thumbhash?: string };
    /** It was deleted: there is nothing to take the reader to. */
    readonly deleted?: true;
    /** The message itself, for a surface that knows the people and links in it to say it itself. */
    readonly original?: HappyMessagingQuoted;
}

/**
 * Where a forwarded message's words come from, as the line over it says:
 * already in the words the surface says.
 */
export interface ConversationMessageForwardedFrom {
    readonly text: string;
    /** Its first author's agent wrote it as them, which the line always says. */
    readonly viaAgent?: true;
    /** Who and where, for a surface that knows the people and channels to say it itself. */
    readonly from?: HappyMessagingForwardedFrom;
    /** The message it was forwarded from, where the reader may be taken to it. */
    readonly origin?: { readonly channelId: string; readonly messageId: string };
}

export interface ConversationMessageEntry {
    readonly kind: "message";
    readonly message: ConversationMessageProjection;
    readonly source: "server" | "local";
    /** Explicit send acceptance for daemon-projected user rows; voice never shares optimistic text. */
    readonly pendingSend?: boolean;
    /** This conversation store submitted the message; retained after daemon acceptance. */
    readonly sentHere?: boolean;
    readonly delivery: "sending" | "pending_steering" | "sent" | "failed";
    readonly actions?: readonly ConversationMessageAction[];
    readonly clientMutationId?: string;
    readonly error?: UserError;
    /**
     * A quiet line under the author's name saying where this message stands
     * with the agent. It is written for a message somebody else put into the
     * session, because whether their words reached the agent is not something
     * the message itself can show. Already in the words the surface says,
     * never a wire value.
     */
    readonly contextNote?: string;
    /** The message it answers, drawn as a line over its words that takes the reader there. */
    readonly replyTo?: ConversationMessageReplyTo;
    /** Whose words it forwards, drawn as a line over them. */
    readonly forwardedFrom?: ConversationMessageForwardedFrom;
    /** The durable message an agent's text came from, when the Happy Agent served it. */
    readonly messageId?: string;
    /** The run that produced it, when the Happy Agent served it. */
    readonly runId?: string;
    /** The conversation’s initial, static assistant hello. */
    readonly greetingStarter?: true;
}

export interface ConversationActivityEntry {
    readonly kind: "agentActivity";
    readonly id: string;
    readonly activity: ConversationActivity;
    /** Durable event time for the activity, in Unix milliseconds when available. */
    readonly occurredAt?: number;
    /** Ordering key inside the conversation, compared like a message sequence. */
    readonly sequence: string;
    /**
     * The turn this row opens on screen, expanded or folded. It carries the
     * turn's trace control, which has to ride the row the turn begins on: a turn
     * that ran tools and answered nothing has no message to hang it from, and
     * one that answered in the middle would put "Hide traces" below the work it
     * hides.
     */
    readonly agentTrace?: AgentTurnTraceSummary;
    /**
     * Kept as what its turn produced while the turn's steps are folded away:
     * a Space or artifact, drawn alone as the reply's content. The call
     * itself is one of the folded steps, and is drawn as one once they open.
     * A sticker the agent sent is always shown so: it is something said.
     */
    readonly shownAlone?: true;
    /** It belongs to the reader's own message, and stands on their side under it. */
    readonly own?: true;
    /** It is what the message forwarded above it shows: a person's, never the agent's work. */
    readonly forwardedIn?: true;
    /**
     * The durable message this row shows a part of, such as a picture or a
     * card, which its menu passes on whole. Absent on a row that is only a
     * step of the work.
     */
    readonly messageId?: string;
}

/**
 * A service row: something the session says about itself rather than something
 * anyone wrote. Every variant is one row in the transcript with one identity and
 * one place in the order, and `text` is always the complete sentence a reader
 * gets even when nothing else about the variant is understood.
 */
interface ConversationNoticeEntryBase {
    readonly kind: "notice";
    readonly id: string;
    readonly sequence: string;
    readonly text: string;
}

/** The ordinary service line and the section boundary that closes a turn. */
export interface ConversationServiceNoticeEntry extends ConversationNoticeEntryBase {
    /**
     * `divider` closes a section (a completed turn); `notice` is a service line;
     * `membership` is someone leaving the task or joining it, in the server's words.
     */
    readonly variant:
        | "notice"
        | "divider"
        | "configuration"
        | "ownerRequest"
        | "membership"
        | "cloudAccount";
    readonly level: "info" | "warning" | "error";
    /**
     * On `cloudAccount`, how the chat moved to another Happy Cloud account, or
     * stayed when the one asked for could not serve. `text` is the cluster's
     * own sentence; the row writes its line from this, in the reader's time.
     */
    readonly cloudAccount?: HappyAgentCloudAccountNotice;
    /** Automatic recovery attempt represented by this notice. */
    readonly retry?: {
        readonly attempt?: number;
        readonly maxAttempts?: number;
    };
    readonly title?: string;
    /** When a failure row happened, in Unix milliseconds; absent from every other notice. */
    readonly occurredAt?: number;
    /** Explicit durable provenance for a user-requested diagnostic handoff. */
    readonly source?: { readonly messageId: string; readonly runId: string };
    /** Execution facts and manual recovery supplied by the daemon, never the composer. */
    readonly error?: ConversationError;
    /**
     * The typed reason a turn failed, which the client writes as text itself.
     * Absent from a daemon that predates it; the card then shows `error` as before.
     */
    readonly failure?: ConversationFailure;
    /** The turn whose trace control this notice carries, when it opens that turn. */
    readonly agentTrace?: AgentTurnTraceSummary;
}

/**
 * The provider a failure is about, with the names the daemon gives it, so the
 * client never maps a provider type to a name itself.
 */
export interface ConversationFailureProvider {
    readonly id: string;
    /** Canonical family, such as "claude"; open-ended. */
    readonly type: string;
    /** The name a sentence uses: "Claude", "Codex", "Grok", "Bedrock". */
    readonly vendorName: string;
    /** The configured entry's label, such as "claude_work". */
    readonly label: string;
}

/**
 * One account a pool set aside before it ran out of accounts. A reason this
 * client does not know is `other`.
 */
export interface ConversationPoolMemberFailure {
    readonly provider: ConversationFailureProvider;
    readonly reason:
        | "signin_missing"
        | "usage_limit"
        | "rate_limited"
        | "provider_unavailable"
        | "network"
        | "other";
    /** The native login command for a missing sign-in, such as `codex login`; else null. */
    readonly command: string | null;
    /** When a spent account's limit resets, in Unix milliseconds; else null. */
    readonly resetsAt: number | null;
}

/**
 * What was done about a failure, recorded on it so its history reads the same
 * on every client and after a reload. An action this client does not know is
 * `handled`.
 */
export type ConversationFailureResolution =
    | { readonly action: "retried"; readonly at: number }
    | {
          readonly action: "switched";
          readonly at: number;
          readonly providerId: string;
          /** The account's name in the live catalog; its id once the catalog no longer names it. */
          readonly providerLabel: string;
          readonly modelId: string;
          /** Catalog presentation label for `modelId`, when the catalog knows it. */
          readonly modelName?: string;
      }
    | { readonly action: "handled"; readonly at: number };

interface ConversationFailureBase {
    /** The daemon's plain-text sentence, shown only for a kind this client does not know. */
    readonly message: string;
    readonly resolution?: ConversationFailureResolution;
}

/**
 * Why a turn failed: Happy Agent's `MessageFailure`, as a closed tree. `kind`
 * and the typed fields carry everything the card says, so the client writes
 * the text and nothing is parsed. A kind newer than this client is `unknown`
 * and shows the daemon's `message`.
 */
export type ConversationFailure = ConversationFailureBase &
    (
        | {
              readonly kind: "signin_missing";
              readonly provider: ConversationFailureProvider;
              /** The product the command signs in to, such as "Claude Code". */
              readonly product: string | null;
              /** The vendor's own sign-in command; null for a source configured in settings. */
              readonly command: string | null;
          }
        | {
              readonly kind: "usage_limit";
              readonly provider: ConversationFailureProvider;
              /** Unix milliseconds. */
              readonly resetsAt: number | null;
              /** The team's prepaid Happy credits ran out, which adding credit in Billing lifts. */
              readonly creditsSpent?: true;
          }
        | {
              readonly kind: "no_account_available";
              readonly poolName: string;
              /** Unix milliseconds. */
              readonly resetsAt: number | null;
              /**
               * The pool's accounts it tried and set aside, in its failover
               * order, each with why. Absent from a daemon too old to say.
               */
              readonly members?: readonly ConversationPoolMemberFailure[];
          }
        | {
              readonly kind:
                  | "rate_limited"
                  | "provider_unavailable"
                  | "network"
                  | "provider_disabled";
              readonly provider: ConversationFailureProvider;
          }
        | {
              readonly kind: "context_too_long";
              readonly modelId: string;
              /** Catalog presentation label for `modelId`, when the catalog knows it. */
              readonly modelName?: string;
          }
        | {
              readonly kind: "internal";
              /** One sanitized sentence. */
              readonly detail: string;
          }
        | {
              /**
               * An endpoint answered with an error. Its `message` is the
               * server's own sentence, such as that the endpoint has no model
               * by the name sent.
               */
              readonly kind: "provider_error";
              /** The refusing provider's type, such as `codex`. */
              readonly providerType?: string;
              /** The endpoint's HTTP status, when it answered one. */
              readonly status: number | null;
              /** The endpoint's own error code, such as `model_not_found`. */
              readonly code: string | null;
              /** What Happy sent, for a team's own endpoint. Never a key. */
              readonly request?: ConversationFailureRequest;
          }
        | { readonly kind: "unknown" }
    );

/** The request a team's own endpoint refused: where it went and the model name sent. */
export interface ConversationFailureRequest {
    readonly url: string;
    readonly model: string;
}

export type ConversationFailureKind = ConversationFailure["kind"];

/**
 * An automatic recovery running on the live turn, shown on the working line
 * instead of as a card. A provider retry carries the kind it retries;
 * `context_too_long` is the single retry after a context reset.
 */
export interface ConversationRetrying {
    readonly attempt: number;
    readonly maxAttempts: number;
    readonly kind: ConversationFailureKind;
    /** The name a sentence uses for the retried provider, such as "Claude". */
    readonly vendorName: string;
}

export interface ConversationExecutionMode {
    readonly providerId: string;
    readonly providerType?: string;
    readonly account?: { readonly id: string; readonly label?: string } | null;
    readonly modelId: string;
    readonly effort: string;
    readonly serviceTier: string | null;
    readonly permissionMode: "auto" | "full_access";
}

/** Public, read-only execution evidence; commands are manual copy-only suggestions. */
export interface ConversationError {
    readonly code: string;
    readonly mode: ConversationExecutionMode | null;
    /** Catalog presentation label only; the persisted model ID remains in mode. */
    readonly modelName?: string;
    readonly credentialSource: {
        readonly kind: string;
        readonly location: string;
        readonly host: string | null;
    } | null;
    readonly recovery: {
        readonly steps: readonly string[];
        readonly actions: readonly string[];
        readonly commands?: readonly { readonly label: string; readonly command: string }[];
    };
}

/**
 * Whether an error can be handed to the Chief of Staff. A handoff writes that
 * conversation's draft and opens it; a prepared handoff is not sent.
 */
export type ConversationErrorAssistance = (
    | { readonly status: "ready" }
    | { readonly status: "pending" }
    | { readonly status: "prepared" }
    | { readonly status: "failed"; readonly reason: string }
    | { readonly status: "unavailable"; readonly reason: string }
) & {
    /** The Chief of Staff bot's live name; absent while this Happy Agent lists no such bot. */
    readonly chiefName?: string;
};

export interface ConversationErrorAssistanceEntry {
    readonly entryId: string;
    readonly assistance: ConversationErrorAssistance;
}

/**
 * The lifecycle a compute instance reports while it materializes the workspace a
 * session runs in. These are exactly the states Happy Agent publishes on a compute
 * preparation notice, so a reader is never shown a phase the daemon did not
 * declare.
 */
export type ConversationComputeState =
    | "unprovisioned"
    | "provisioning"
    | "ready"
    | "unavailable"
    | "failed"
    | "stopped";

/**
 * One durable compute lifecycle event in the transcript.
 *
 * A session that runs on provisioned compute spends its first seconds — and,
 * when a provider breaks, its whole life — waiting on a machine rather than on a
 * model. That wait belongs in the transcript beside the messages it delays: it
 * is authoritative session history, ordered with everything else and reconciled
 * the same way, not a toast that disappears before the reader looks up.
 *
 * It is a service notice, not a row type of its own: the daemon publishes it as
 * one, it takes its place in the order the same way, and a surface that only
 * understands notices still has `text`. What the variant adds is the complete
 * concrete payload behind that sentence, so a row can say which provider, which
 * step, how far, and how long instead of restating one line of prose.
 *
 * Every field is projected verbatim from Happy Agent's own notice. Nothing is inferred:
 * a metric Happy Agent did not measure is absent rather than guessed.
 */
export interface ConversationComputeNoticeEntry extends ConversationNoticeEntryBase {
    readonly variant: "compute";
    readonly state: ConversationComputeState;
    /** The provider's own step name inside the lifecycle, such as `pulling_image`. */
    readonly phase: string;
    /** The compute provider plugin that owns the instance. */
    readonly provider: string;
    /** Instance identity, shared by every event of one materialization. */
    readonly instanceId: string;
    /** The provider's progress or failure sentence, as it wrote it. */
    readonly message: string;
    /** Materialization progress in percent, when the provider reports one. */
    readonly percent?: number;
    /** Milliseconds spent preparing so far, when Happy Agent measured it. */
    readonly elapsedMs?: number;
}

/**
 * Everything a service row can be, as one closed union discriminated by
 * `variant`. A reader of an unfamiliar variant never falls through to a partial
 * shape: it either narrows and renders the payload, or renders `text`.
 */
export type ConversationNoticeEntry =
    | ConversationServiceNoticeEntry
    | ConversationComputeNoticeEntry;

/**
 * Whether a service row is ordinary progress a collapsed turn may fold away.
 * Compute rows are the session's machine reporting itself, so their preparation
 * steps are as foldable as any other progress — until one of them says the
 * machine never came up.
 */
export function noticeInformational(entry: ConversationNoticeEntry): boolean {
    return entry.variant === "compute"
        ? entry.state !== "failed"
        : (entry.variant === "notice" || entry.variant === "divider") && entry.level === "info";
}

/**
 * Whether a service row is a failure: the thing a reader must still see after
 * everything else about the turn has been folded away.
 */
export function noticeFailed(entry: ConversationNoticeEntry): boolean {
    return entry.variant === "compute" ? entry.state === "failed" : entry.level === "error";
}

export interface ConversationRequestEntry {
    readonly kind: "request";
    readonly id: string;
    readonly request: ConversationRequest;
    readonly sequence: string;
    /** The turn whose trace control an answered question carries, when it opens that turn. */
    readonly agentTrace?: AgentTurnTraceSummary;
}

/** The render-ready facts shared by every compact delegated-agent row. */
export interface DelegatedAgentSummary {
    readonly sessionId: string;
    readonly description: string;
    readonly taskName?: string;
    readonly modelId: string;
    readonly status:
        | "idle"
        | "queued"
        | "running"
        | "completed"
        | "aborted"
        | "suspended"
        | "error"
        | "archived";
    /** When the current run began; a running child clocks its elapsed from here. */
    readonly activeSince?: number;
    /** Final recorded duration, used once the child has settled. */
    readonly elapsedMs?: number;
    readonly totalTokens?: number;
}

/** One child session Happy delegated from a concrete parent tool call. */
export interface ConversationDelegationChild extends DelegatedAgentSummary {
    /** The spawn call in the parent transcript this child replaces. */
    readonly parentToolCallId: string;
    readonly createdAt: number;
}

/**
 * Persistent in-turn readout for one delegated child. It replaces the concrete
 * spawn call in place, so every child remains one ordinary agent-owned activity
 * row instead of being nested under a synthetic aggregate.
 */
export interface ConversationDelegationEntry {
    readonly kind: "delegation";
    readonly id: string;
    readonly sequence: string;
    readonly child: ConversationDelegationChild;
    readonly agentTrace?: AgentTurnTraceSummary;
}

/**
 * Where a finished turn closes, with the actions of its answer. How long the turn took reads on its first row instead (`ConversationTurnEnd`). Running turns use
 * the message-list footer.
 */
export interface ConversationTurnStatusEntry {
    readonly kind: "turnStatus";
    readonly id: string;
    readonly sequence: string;
    readonly status: "complete" | "failed" | "steered";
    readonly reason?: "completed" | "steering" | "compaction" | "abort" | "error";
    /** The turn's last message with words, which the row's actions act on. */
    readonly answerId?: string;
    /** Final duration from request sent through completion, when known. */
    readonly durationMs?: number;
    /** When the run settled, in Unix milliseconds, when known. */
    readonly endedAt?: number;
    /** Tokens consumed by this run across provider/model segments. */
    readonly usedTokens?: number;
    /** Conversation context measured when the run settled. */
    readonly finalContextTokens?: number;
    readonly tools?: number;
    /** The run this footer settles. */
    readonly runId?: string;
    /** The open turn this footer closes, when it offers to hide the turn's steps. */
    readonly agentTrace?: AgentTurnTraceSummary;
}

/**
 * Bookkeeping told in one line, its details one click away: a note Happy
 * writes when the sidebar is reorganised, which is a record rather than a
 * reply and so has no author, footer, or duration.
 */
export interface ConversationSummaryEntry {
    readonly kind: "summary";
    readonly id: string;
    readonly sequence: string;
    readonly label: string;
    readonly details: readonly string[];
}

/**
 * A message the server sent that this build could not read, in the place it
 * would have taken: one muted line, and a way to report it. It carries what
 * names the message and what was wrong with it, never the message itself.
 */
export interface ConversationInvalidMessageEntry {
    readonly kind: "invalidMessage";
    readonly id: string;
    readonly sequence: string;
    readonly occurredAt: number;
    readonly messageId: string;
    /** The first few schema failures, each a JSON pointer and what was expected there. */
    readonly errors: readonly string[];
}

/**
 * A message the server posted about the conversation itself, such as someone
 * joining it: one quiet line in its place among the messages, never grouped
 * with them, with no author of its own. When it is about a person, `subject`
 * names them and leads the line, and `text` is what it says about them;
 * otherwise `text` is the whole sentence.
 */
export interface ConversationServiceMessageEntry {
    readonly kind: "serviceMessage";
    /** The message's own ID, which its actions name. */
    readonly id: string;
    readonly sequence: string;
    readonly occurredAt: number;
    readonly subject?: { readonly userId: string; readonly name: string };
    readonly text: string;
    readonly actions?: readonly ConversationMessageAction[];
}

/**
 * A GenUI Form in its place in the transcript, on the tool call that raised
 * it (`formRef`): one line saying what was asked and how it ended. While it
 * waits it is drawn in the tray above the composer, never here as a card.
 */
export interface ConversationFormRecordEntry {
    readonly kind: "formRecord";
    readonly id: string;
    readonly sequence: string;
    readonly formRef: HappyAgentFormRef;
    /** The whole form when this window has it: who answered, when, and from which device. */
    readonly form?: HappyAgentForm;
}

/** Where a call's recording stands, as a channel's transcript shows it. */
export type ConversationCallRecording =
    | { readonly status: "none" }
    | { readonly status: "recording" }
    | { readonly status: "processing" }
    | { readonly status: "ready"; readonly durationMs: number }
    | { readonly status: "failed" };

/** Someone in a call, as its row names them. */
export interface ConversationCallPerson {
    readonly userId: string;
    readonly name: string;
    readonly imageUrl?: string;
}

/**
 * How an ended call went, as its row says it:
 *
 * - `connected`: someone answered, and it ran.
 * - `missed`: nobody answered before it stopped ringing or was hung up.
 * - `declined`: the person rung turned it down.
 * - `notConnected`: it ended as it began, under a second after it started.
 */
export type ConversationCallOutcome = "connected" | "missed" | "declined" | "notConnected";

/** A call as its message's row shows it, once read: who was in it, how it went, and its recording. */
export interface ConversationCall {
    readonly status: "ringing" | "active" | "ended";
    readonly startedAt: number;
    /** How it went, once ended; `null` while it rings or runs. */
    readonly outcome: ConversationCallOutcome | null;
    /** How long it lasted, once ended. */
    readonly durationMs: number | null;
    /** Everyone who joined, in the order they joined. */
    readonly people: readonly ConversationCallPerson[];
    readonly recording: ConversationCallRecording;
}

/**
 * A voice call in a Happy Messaging channel or direct message: the call
 * message its starter posted, in its place among the messages, on their side.
 * The call itself is read by its ID: `loading` until it is, `unavailable`
 * when the server has no such call.
 */
export interface ConversationCallEntry {
    readonly kind: "call";
    /** The call message's ID, which keys its row and its menu's actions name. */
    readonly id: string;
    /** The call it stands for, which its player and join name. */
    readonly callId: string;
    readonly sequence: string;
    readonly occurredAt: number;
    /** Who started it, its message's author: their side of the transcript is where it stands. */
    readonly startedBy: ConversationCallPerson;
    /** What its menu offers: marking unread, and deleting it, which deletes the call. */
    readonly actions?: readonly ConversationMessageAction[];
    readonly call:
        | ConversationCall
        | { readonly status: "loading" }
        | { readonly status: "unavailable" };
}

/**
 * Everything a desktop conversation can contain, as one closed union. Every
 * session projects its transcript into these render-ready entries.
 */
export type ConversationEntry = (
    | ConversationMessageEntry
    | ConversationActivityEntry
    | ConversationNoticeEntry
    | ConversationRequestEntry
    | ConversationDelegationEntry
    | ConversationTurnStatusEntry
    | ConversationSummaryEntry
    | ConversationInvalidMessageEntry
    | ConversationServiceMessageEntry
    | ConversationFormRecordEntry
    | ConversationCallEntry
    | { readonly kind: "unreadDivider"; readonly id: string; readonly sequence: string }
    /**
     * Newer messages not read yet, between the messages around one the reader
     * was taken to and the newest; reaching it reads them.
     */
    | { readonly kind: "historyGap"; readonly id: string; readonly sequence: string }
) & {
    /** Stable turn identity used to find the summary if this row folds away. */
    readonly traceFoldTargetId?: string;
    /** Stable turn identity supplied by the row that survives folding. */
    readonly traceFoldAnchorId?: string;
    /**
     * The agent's first row of a new reply: it carries the author line even
     * right after the same agent's previous reply, because something new came
     * in between, a press or an event that draws no bubble of its own.
     */
    readonly opensGroup?: true;
    /** On the row that opens a settled turn: what the whole turn took. */
    readonly turnEnd?: ConversationTurnEnd;
};

/** What a settled turn took, shown on the line that opens it. */
export interface ConversationTurnEnd {
    /** From the request sent through the turn's end, in milliseconds. */
    readonly durationMs: number;
    readonly usedTokens?: number;
    /** Conversation context measured when the turn settled. */
    readonly finalContextTokens?: number;
}

/** The stable render identity of an entry; the row key React must keep. */
export function entryKey(entry: ConversationEntry): string {
    return entry.kind === "message" ? entry.message.id : entry.id;
}

/**
 * Whether the agent itself produced this row: its words, a step of its work, a
 * question it asked, or a service line about it. The first such row of a turn
 * opens the agent's author header, and the turn's trace control rides it.
 */
export function entryAgentOwned(entry: ConversationEntry): boolean {
    return (
        (entry.kind === "message" && entry.message.sender?.kind === "agent") ||
        // What a forwarded message shows is its sender's.
        (entry.kind === "agentActivity" && entry.forwardedIn !== true) ||
        entry.kind === "delegation" ||
        (entry.kind === "request" && entry.request.kind === "userInput") ||
        (entry.kind === "notice" && entry.variant === "notice")
    );
}

/** The turn trace this row carries, if any. */
export function entryTrace(entry: ConversationEntry): AgentTurnTraceSummary | undefined {
    if (entry.kind === "message") return entry.message.agentTrace;
    if (entry.kind === "notice") return entry.variant === "compute" ? undefined : entry.agentTrace;
    if (
        entry.kind === "summary" ||
        entry.kind === "invalidMessage" ||
        entry.kind === "serviceMessage" ||
        entry.kind === "formRecord" ||
        entry.kind === "call" ||
        entry.kind === "unreadDivider" ||
        entry.kind === "historyGap"
    )
        return undefined;
    return entry.agentTrace;
}

/**
 * The same row carrying `trace` instead of whatever it carried. A row that
 * cannot carry one is returned unchanged.
 */
export function entryTraceWith(
    entry: ConversationEntry,
    trace: AgentTurnTraceSummary | undefined,
): ConversationEntry {
    if (entry.kind === "message")
        return { ...entry, message: { ...entry.message, agentTrace: trace } };
    if (entry.kind === "notice" && entry.variant === "compute") return entry;
    if (
        entry.kind === "summary" ||
        entry.kind === "invalidMessage" ||
        entry.kind === "serviceMessage" ||
        entry.kind === "formRecord" ||
        entry.kind === "call" ||
        entry.kind === "unreadDivider" ||
        entry.kind === "historyGap"
    )
        return entry;
    return { ...entry, agentTrace: trace };
}

/** The ordering key of an entry, in the same space as a message sequence. */
export function entrySequence(entry: ConversationEntry): string {
    return entry.kind === "message" ? entry.message.sequence : entry.sequence;
}
