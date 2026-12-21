import { localeCurrent, t } from "happy-desktop-i18n";
import { happyCloudOnboardingChatYoutubeRead } from "./happyCloudOnboardingChatYoutube.js";
/*
 * Happy Cloud's onboarding chat, as the account API serves it: the one typed
 * module that knows its wire shapes. The shell holds the account's bearer and
 * sends each call (`HappyCloudOnboardingChatHost`); everything it answers is
 * read here, and nothing past this module sees snake_case or a status code.
 */

/** Where a server's onboarding chat stands. */
export type HappyCloudOnboardingChatStatus = "working" | "waiting" | "completable" | "completed";

/** One message of the transcript. It never changes once sent. */
export interface HappyCloudOnboardingChatItem {
    readonly id: string;
    readonly role: "agent" | "user";
    /** Markdown for the agent; for a picked option, the option's label. */
    readonly text: string;
    /** The option a user item was sent by picking; `null` for typed text or several picked. */
    readonly optionId: string | null;
    /** The options a user item was sent by ticking several of a `multiple` input, in the server's order. */
    readonly optionIds?: readonly string[];
    /** The agent item a user item answers; `null` for agent items, or where the server leaves it out. */
    readonly replyTo: string | null;
    readonly createdAt: string;
    /**
     * A user item the server wrote when the setup step its agent item asked
     * for finished: drawn as that step's card, done or skipped, not as words.
     */
    readonly step?: HappyCloudOnboardingChatStepResult;
    /** Written by an app as a card's answer: in the transcript as that card's result, never a bubble. */
    readonly hidden?: true;
    /** An agent item that asked for a setup step: the gate's ID, where the server says it. */
    readonly offers?: string;
    /** What it put first on the step it asked for: a code host, or the AI the person uses. */
    readonly offersFocus?: HappyCloudOnboardingChatFocus;
    /** The agent's own words for the card of the step it asked for (`offers_copy`). */
    readonly offersCopy?: HappyCloudOnboardingChatStepCopy;
    /** What an agent item shows under its words: pictures, recordings, links and files. */
    readonly attachments?: readonly HappyCloudOnboardingChatAttachment[];
}

/**
 * One picture, the same wherever the chat shows one: in a message, on an
 * option, as the Chief of Staff's face. An address on the web, or the chat's
 * own media by its SHA-256, read with the chat's own sign-in.
 */
export type HappyCloudOnboardingChatImage =
    | { readonly url: string }
    | {
          readonly media: string;
          readonly mime: string;
          readonly width?: number;
          readonly height?: number;
      };

/**
 * What an agent item shows under its words. A picture or a recording plays
 * inline; a link or a file is a row that opens it as any link opens. A
 * recording on YouTube is `youtube`, read from its address here, so that only
 * YouTube's own player ever gets it; a YouTube page with no video in it is a
 * `link`.
 */
export type HappyCloudOnboardingChatAttachment =
    | ({ readonly kind: "image" } & HappyCloudOnboardingChatImage)
    | { readonly kind: "video" | "link" | "file"; readonly url: string; readonly title?: string }
    | {
          readonly kind: "youtube";
          readonly url: string;
          /** The video's 11-character ID, and where to start it, in whole seconds. */
          readonly id: string;
          readonly start?: number;
          readonly title?: string;
      };

/**
 * What the agent puts first on a step's card: on the code step the code host,
 * on the AI step the AI the person said they use.
 */
export type HappyCloudOnboardingChatFocus = "github" | "gitlab" | "chatgpt" | "claude";

/**
 * The agent's own words for a step's card, field by field; where one is left
 * out, the card says its own. What the step costs or gives stays the server's.
 */
export interface HappyCloudOnboardingChatStepCopy {
    readonly title?: string;
    readonly body?: string;
    readonly primaryLabel?: string;
    readonly skipLabel?: string;
    /** The handoff screen's, for a step taken to another device. */
    readonly screenTitle?: string;
    readonly screenBody?: string;
}

/** `copy` / `offers_copy`: the words the agent gave, or nothing where it gave none. */
function stepCopyRead(value: unknown): HappyCloudOnboardingChatStepCopy | undefined {
    const copy = objectOf(value);
    if (!copy) return undefined;
    const field = (key: string) => {
        const text = stringOf(copy[key])?.trim();
        return text ? text : undefined;
    };
    const read = {
        title: field("title"),
        body: field("body"),
        primaryLabel: field("primary_label"),
        skipLabel: field("skip_label"),
        screenTitle: field("screen_title"),
        screenBody: field("screen_body"),
    };
    const given: { -readonly [K in keyof HappyCloudOnboardingChatStepCopy]: string } = {};
    for (const [key, text] of Object.entries(read) as [
        keyof HappyCloudOnboardingChatStepCopy,
        string | undefined,
    ][])
        if (text !== undefined) given[key] = text;
    return Object.keys(given).length > 0 ? given : undefined;
}

const FOCUSES: readonly HappyCloudOnboardingChatFocus[] = ["github", "gitlab", "chatgpt", "claude"];

function focusRead(value: unknown): HappyCloudOnboardingChatFocus | undefined {
    return FOCUSES.find((focus) => focus === value);
}

/** What became of a setup step the agent asked for, as the server says it. */
export interface HappyCloudOnboardingChatStepResult {
    /** The onboarding gate's ID. */
    readonly id: string;
    readonly outcome: "done" | "skipped";
    /** The server's words for it, the item's text, such as "Paired Priya's MacBook Pro". */
    readonly label: string;
}

export interface HappyCloudOnboardingChatOption {
    readonly id: string;
    readonly label: string;
    /** Drawn as a tile with the label under it, such as a face for the Chief of Staff. */
    readonly image?: HappyCloudOnboardingChatImage;
}

/** A look of the app the chat's theme picker offers, by the theme setting's own value. */
export type HappyCloudOnboardingChatThemeId = "system" | "light" | "dark";

export interface HappyCloudOnboardingChatTheme {
    readonly id: HappyCloudOnboardingChatThemeId;
    readonly label: string;
}

/** The fixed subjects the server puts on a question (`input.topic`), beside its words. */
const TOPICS = [
    "space_kind",
    "team_size",
    "private_tasks",
    "work",
    "website",
    "ai_account",
    "theme",
    "server_name",
    "assistant_name",
    "avatar_style",
    "avatar_pick",
    "code_host",
    "heard_from",
    "other",
] as const;
export type HappyCloudOnboardingChatTopic = (typeof TOPICS)[number];

/** What a question is about, as the server says: absent where it says nothing, `other` for a newer subject. */
function topicRead(value: unknown): { readonly topic?: HappyCloudOnboardingChatTopic } {
    if (typeof value !== "string" || value === "") return {};
    return { topic: TOPICS.find((topic) => topic === value) ?? "other" };
}

/** What may be answered, while the chat is `waiting`; `none` otherwise. */
export type HappyCloudOnboardingChatInput =
    | { readonly kind: "none" }
    | {
          readonly kind: "text";
          readonly placeholder: string | null;
          readonly topic?: HappyCloudOnboardingChatTopic;
      }
    /**
     * Options to tap; with `text`, an answer may be typed instead. `multiple`:
     * one or more are ticked, then sent together.
     */
    | {
          readonly kind: "options";
          readonly options: readonly HappyCloudOnboardingChatOption[];
          readonly multiple?: true;
          readonly text?: { readonly placeholder: string | null };
          readonly topic?: HappyCloudOnboardingChatTopic;
      }
    /**
     * The theme picker: the looks to choose from, in the server's order. The
     * answer is one of them, sent as an option by its ID.
     */
    | {
          readonly kind: "theme";
          readonly themes: readonly HappyCloudOnboardingChatTheme[];
          readonly topic?: HappyCloudOnboardingChatTopic;
      }
    /**
     * A setup step, by its onboarding gate's ID: its card under the agent's
     * message. The step's own actions finish it; text may still be typed.
     */
    | {
          readonly kind: "step";
          readonly step: string;
          readonly placeholder: string | null;
          /** What the agent puts first on the card: a code host, or the AI the person uses. */
          readonly focus?: HappyCloudOnboardingChatFocus;
          /** The agent's own words for the card. */
          readonly copy?: HappyCloudOnboardingChatStepCopy;
      };

/** The server the chat belongs to, under its current name. */
/**
 * Who the agent's messages are from, as the server assigned this signup:
 * `founder`, the founder's portrait; `happy`, Happy's mark.
 */
export type HappyCloudOnboardingChatAvatar = "founder" | "happy";

export interface HappyCloudOnboardingChatServer {
    readonly id: string;
    /** Its handle: the temporary `new-…` until the chat is completed. */
    readonly name: string;
    readonly displayName: string;
}

/** One read of the chat: the items after the cursor sent, and where it stands now. */
export interface HappyCloudOnboardingChatRead {
    readonly status: HappyCloudOnboardingChatStatus;
    readonly items: readonly HappyCloudOnboardingChatItem[];
    readonly input: HappyCloudOnboardingChatInput;
    /** The agent item `input` answers, and an answer's idempotency key; `null` when none is asked. */
    readonly awaiting: string | null;
    /**
     * Text may be sent now: the server's word (`text_open`), true while what
     * the agent asks takes typed words, alone or beside options. A server
     * from before it says nothing: text is then open exactly while `input`
     * offers it.
     */
    readonly textOpen: boolean;
    /**
     * The agent is at work: the typing indicator. While `working`, and while
     * `waiting` with its turn open on something the person never sees (a step
     * that changed: consent given, a device present), its card still live.
     */
    readonly typing: boolean;
    readonly server: HappyCloudOnboardingChatServer;
    readonly cursor: string;
    /** The face beside the agent's messages; absent where the server assigns none. */
    readonly avatar?: HappyCloudOnboardingChatAvatar;
}

/** What became of an answer: taken as `item`, or no longer asked for. */
export type HappyCloudOnboardingChatAnswer =
    | {
          readonly replyTo: string;
          readonly outcome: "accepted";
          readonly item?: HappyCloudOnboardingChatItem;
      }
    | { readonly replyTo: string; readonly outcome: "superseded" };

/** A sent answer's response: the chat as it stands, and what became of the answer. */
export interface HappyCloudOnboardingChatSent {
    readonly read: HappyCloudOnboardingChatRead;
    readonly answer: HappyCloudOnboardingChatAnswer;
}

/** What the person sends: typed text, a picked option, or several ticked ones. */
export type HappyCloudOnboardingChatContent =
    | { readonly text: string }
    | { readonly optionId: string }
    | { readonly optionIds: readonly string[] };

/**
 * One call of the account API's onboarding chat. `create` is
 * `POST /v1/servers {onboarding_chat: true}`; the rest are under
 * `/v1/servers/{serverId}/onboarding-chat`.
 */
export type HappyCloudOnboardingChatCall =
    | {
          readonly kind: "create";
          /**
           * One create the person asked for: the same key on every attempt of
           * it, so the account API answers a repeat with the server it made.
           */
          readonly idempotencyKey: string;
      }
    | {
          readonly kind: "read";
          readonly serverId: string;
          readonly after?: string;
          /** Seconds to long-poll, 0..25. */
          readonly wait: number;
          /** The window's language (BCP 47), for the chat's agent. */
          readonly appLanguage?: string;
      }
    | {
          readonly kind: "message";
          readonly serverId: string;
          /**
           * The agent item answered. An option is taken once, by the item that
           * offers it; text may name any agent item, and the same text to the
           * same item is one message however often it is sent, so a retry is safe.
           */
          readonly replyTo: string;
          /** Several options (`option_ids`) only to a host that says it `picks`. */
          readonly content: HappyCloudOnboardingChatContent;
          readonly after?: string;
      }
    | { readonly kind: "complete"; readonly serverId: string };

/** The account API's answer, untouched; or why it gave none. */
export type HappyCloudOnboardingChatReply =
    | {
          readonly ok: true;
          readonly value: { readonly status: number; readonly body: unknown };
      }
    /** `code` is `sign_in_required` once the account's session is over. */
    | { readonly ok: false; readonly code: string; readonly message: string };

/** The desktop shell's side: it adds the account's bearer and sends the call. */
export interface HappyCloudOnboardingChatHost {
    call(call: HappyCloudOnboardingChatCall): Promise<HappyCloudOnboardingChatReply>;
    /**
     * A `message` may send several ticked options as one answer
     * (`option_ids`). Absent where the host cannot (a shell from before it):
     * a `multiple` input is then offered one option at a time, each sent as
     * a pick.
     */
    readonly picks?: true;
    /**
     * The bytes of one of the chat's own media, by its SHA-256, with the
     * chat's sign-in; `undefined` when they could not be read. Absent where
     * the host cannot read them: such a picture shows that it is missing.
     */
    media?(serverId: string, digest: string): Promise<Blob | undefined>;
    /**
     * The origin of a page whose `/youtube/<id>?start=<s>` holds YouTube's
     * player, for a window that cannot frame it itself (a `file:` window,
     * whose frames YouTube refuses). Absent where the window frames the
     * player directly, or the shell has no such page.
     */
    youtubePage?(): Promise<string>;
}

/**
 * What a call that did not work met: the HTTP status it was answered with, or
 * the host's code for one that was never answered.
 */
export interface HappyCloudOnboardingChatFault {
    readonly status?: number;
    readonly code?: string;
}

/** Why a call did not do what it asked. */
export type HappyCloudOnboardingChatProblem =
    /** The account's session is over. */
    | { readonly kind: "expired" }
    /** Final: the chat is off, the answer is not one it takes, or past its limits. */
    | { readonly kind: "refused"; readonly message: string }
    /**
     * Not answered (`network`), or answered with a server error (`server`):
     * the same call is sent again.
     */
    | {
          readonly kind: "failed";
          readonly cause: "network" | "server";
          readonly message: string;
      };

/** A host for one call, and what that call met where it did not work. */
export function happyCloudOnboardingChatFaulted(host: HappyCloudOnboardingChatHost): {
    readonly host: HappyCloudOnboardingChatHost;
    /** For an answer sent another way than by the host: its reply. */
    readonly replied: (reply: HappyCloudOnboardingChatReply) => void;
    fault(): HappyCloudOnboardingChatFault;
} {
    let fault: HappyCloudOnboardingChatFault = {};
    const heard = (reply: HappyCloudOnboardingChatReply): void => {
        fault = reply.ok ? { status: reply.value.status } : { code: reply.code };
    };
    return {
        host: {
            ...(host.picks ? { picks: true as const } : {}),
            async call(call) {
                const reply = await host.call(call).catch(callRefused);
                heard(reply);
                return reply;
            },
        },
        replied: heard,
        fault: () => fault,
    };
}

export type HappyCloudOnboardingChatResult<T> =
    | { readonly ok: true; readonly value: T }
    | { readonly ok: false; readonly problem: HappyCloudOnboardingChatProblem };

const SIGN_IN_REQUIRED = "sign_in_required";
/** The host's codes for a call that never got an answer: the only ones worth sending again. */
const TRANSPORT = new Set(["remote_unavailable", "unreachable", "timed_out"]);
/**
 * How long a read long-polls: the API takes up to 25 seconds, but a read
 * must stay well inside the 30 seconds a load balancer holds a request.
 */
export const HAPPY_CLOUD_ONBOARDING_CHAT_WAIT_MAX = 20;

type Json = Record<string, unknown>;
const objectOf = (value: unknown): Json | undefined =>
    typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Json)
        : undefined;
const stringOf = (value: unknown): string | undefined =>
    typeof value === "string" ? value : undefined;

function serverRead(value: unknown): HappyCloudOnboardingChatServer | undefined {
    const server = objectOf(value);
    const id = stringOf(server?.id);
    const name = stringOf(server?.name);
    if (id === undefined || name === undefined || name === "") return undefined;
    const displayName = stringOf(server?.display_name) ?? stringOf(server?.displayName);
    return { id, name, displayName: displayName?.trim() ? displayName : name };
}

const MEDIA_DIGEST = /^[0-9a-f]{64}$/u;

/** An address the chat may show or open: the web, over HTTPS only. */
function httpsRead(value: unknown): string | undefined {
    const url = stringOf(value);
    if (url === undefined || url.length > 2048) return undefined;
    try {
        return new URL(url).protocol === "https:" ? url : undefined;
    } catch {
        return undefined;
    }
}

const sizeOf = (value: unknown): number | undefined =>
    typeof value === "number" && Number.isInteger(value) && value > 0 ? value : undefined;

/** A picture: either an address or the chat's own media, never both. */
export function happyCloudOnboardingChatImageRead(
    value: unknown,
): HappyCloudOnboardingChatImage | undefined {
    const image = objectOf(value);
    if (!image) return undefined;
    const media = stringOf(image.media);
    if (media !== undefined) {
        const mime = stringOf(image.mime);
        if (image.url !== undefined || !MEDIA_DIGEST.test(media) || !mime?.startsWith("image/"))
            return undefined;
        const width = sizeOf(image.width);
        const height = sizeOf(image.height);
        return {
            media,
            mime,
            ...(width !== undefined && height !== undefined ? { width, height } : {}),
        };
    }
    const url = httpsRead(image.url);
    return url === undefined ? undefined : { url };
}

function attachmentRead(value: unknown): HappyCloudOnboardingChatAttachment | undefined {
    const attachment = objectOf(value);
    const kind = attachment?.kind;
    if (kind === "image") {
        const image = happyCloudOnboardingChatImageRead(attachment);
        return image ? { kind, ...image } : undefined;
    }
    if (kind !== "video" && kind !== "link" && kind !== "file") return undefined;
    const url = httpsRead(attachment?.url);
    if (url === undefined) return undefined;
    const title = stringOf(attachment?.title)?.trim();
    const named = title ? { title } : {};
    if (kind !== "video") return { kind, url, ...named };
    const youtube = happyCloudOnboardingChatYoutubeRead(url);
    if (youtube.kind === "elsewhere") return { kind, url, ...named };
    if (youtube.kind === "page") return { kind: "link", url, ...named };
    return {
        kind: "youtube",
        url,
        id: youtube.id,
        ...(youtube.start ? { start: youtube.start } : {}),
        ...named,
    };
}

function itemRead(value: unknown): HappyCloudOnboardingChatItem | undefined {
    const item = objectOf(value);
    const id = stringOf(item?.id);
    const text = stringOf(item?.text);
    const role = item?.role;
    if (id === undefined || text === undefined || (role !== "agent" && role !== "user"))
        return undefined;
    const step = stepResultRead(item?.step);
    // The step an agent item offered: `offers_step`, the gate's ID.
    const offers = stepIdRead(item?.offers_step);
    const offersFocus = focusRead(item?.offers_focus);
    const offersCopy = stepCopyRead(item?.offers_copy);
    const optionIds = Array.isArray(item?.option_ids)
        ? item.option_ids.filter((id): id is string => typeof id === "string")
        : [];
    const attachments = Array.isArray(item?.attachments)
        ? item.attachments.flatMap((value) => {
              const attachment = attachmentRead(value);
              return attachment ? [attachment] : [];
          })
        : [];
    return {
        id,
        role,
        text,
        optionId: stringOf(item?.option_id) ?? null,
        replyTo: stringOf(item?.reply_to) ?? null,
        createdAt: stringOf(item?.created_at) ?? "",
        ...(step && role === "user" ? { step: { ...step, label: step.label || text } } : {}),
        ...(role === "agent" && offers !== undefined ? { offers } : {}),
        ...(role === "agent" && offersFocus ? { offersFocus } : {}),
        ...(role === "agent" && offersCopy ? { offersCopy } : {}),
        ...(item?.hidden === true ? { hidden: true as const } : {}),
        ...(role === "user" && optionIds.length > 0 ? { optionIds } : {}),
        ...(role === "agent" && attachments.length > 0 ? { attachments } : {}),
    };
}

function stepIdRead(value: unknown): string | undefined {
    const id = typeof value === "string" ? value : stringOf(objectOf(value)?.id);
    return id === undefined || id === "" ? undefined : id;
}

function stepResultRead(value: unknown): HappyCloudOnboardingChatStepResult | undefined {
    const step = objectOf(value);
    const id = stringOf(step?.id);
    const outcome = step?.outcome;
    if (id === undefined || id === "" || (outcome !== "done" && outcome !== "skipped"))
        return undefined;
    return { id, outcome, label: stringOf(step?.label) ?? "" };
}

function inputRead(value: unknown): HappyCloudOnboardingChatInput | undefined {
    const input = objectOf(value);
    switch (input?.kind) {
        case "none":
            return { kind: "none" };
        case "text":
            return {
                kind: "text",
                placeholder: stringOf(input.placeholder) ?? null,
                ...topicRead(input.topic),
            };
        case "options": {
            if (!Array.isArray(input.options)) return undefined;
            const options = input.options.flatMap((value): HappyCloudOnboardingChatOption[] => {
                const option = objectOf(value);
                const id = stringOf(option?.id);
                const label = stringOf(option?.label);
                const image = happyCloudOnboardingChatImageRead(option?.image);
                return id === undefined || label === undefined
                    ? []
                    : [{ id, label, ...(image ? { image } : {}) }];
            });
            const text = objectOf(input.text);
            return {
                kind: "options",
                options,
                ...(input.multiple === true ? { multiple: true as const } : {}),
                ...(text ? { text: { placeholder: stringOf(text.placeholder) ?? null } } : {}),
                ...topicRead(input.topic),
            };
        }
        case "step": {
            const step = stringOf(input.step);
            if (step === undefined || step === "") return undefined;
            const focus = focusRead(input.focus);
            const copy = stepCopyRead(input.copy);
            return {
                kind: "step",
                step,
                placeholder: stringOf(input.placeholder) ?? null,
                ...(focus ? { focus } : {}),
                ...(copy ? { copy } : {}),
            };
        }
        case "theme": {
            const listed = Array.isArray(input.themes)
                ? input.themes.flatMap((value): HappyCloudOnboardingChatTheme[] => {
                      const theme = objectOf(value);
                      const id = THEME_IDS.find((id) => id === theme?.id);
                      const label = stringOf(theme?.label);
                      // A look this app does not have is left out.
                      return id === undefined ? [] : [{ id, label: label || themeLabel(id) }];
                  })
                : [];
            const themes = listed.filter(
                (theme, index) => listed.findIndex((other) => other.id === theme.id) === index,
            );
            return {
                kind: "theme",
                themes: themes.length > 0 ? themes : THEMES_DEFAULT,
                ...topicRead(input.topic),
            };
        }
        default:
            // A kind from a newer server than this app: its words still ask
            // something, and text answers it.
            return input && typeof input.kind === "string"
                ? {
                      kind: "text",
                      placeholder: stringOf(input.placeholder) ?? null,
                      ...topicRead(input.topic),
                  }
                : undefined;
    }
}

const THEME_IDS: readonly HappyCloudOnboardingChatThemeId[] = ["system", "light", "dark"];
function themeLabel(id: HappyCloudOnboardingChatThemeId): string {
    const words = t().desktop.cloudChat;
    switch (id) {
        case "system":
            return words.themeSystem;
        case "light":
            return words.themeLight;
        case "dark":
            return words.themeDark;
    }
}
/** The looks offered where the server names none: the ones the theme setting keeps on every device. */
const THEMES_DEFAULT: readonly HappyCloudOnboardingChatTheme[] = THEME_IDS.map((id) => ({
    id,
    label: themeLabel(id),
}));

const STATUSES: readonly HappyCloudOnboardingChatStatus[] = [
    "working",
    "waiting",
    "completable",
    "completed",
];

const AVATARS: readonly HappyCloudOnboardingChatAvatar[] = ["founder", "happy"];

/** A read's body, or `undefined` when it is not one. */
export function happyCloudOnboardingChatReadParse(
    body: unknown,
): HappyCloudOnboardingChatRead | undefined {
    const json = objectOf(body);
    const awaiting = stringOf(json?.awaiting) ?? null;
    const status = STATUSES.find((status) => status === json?.status);
    const server = serverRead(json?.server);
    const cursor = stringOf(json?.cursor);
    const input = inputRead(json?.input);
    const avatar = AVATARS.find((avatar) => avatar === json?.avatar);
    if (!json || !status || !server || cursor === undefined || !input) return undefined;
    if (!Array.isArray(json.items)) return undefined;
    const items = json.items.flatMap((value) => {
        const item = itemRead(value);
        return item ? [item] : [];
    });
    // `input` counts only while the agent waits for it.
    const asked: HappyCloudOnboardingChatInput = status === "waiting" ? input : { kind: "none" };
    return {
        status,
        items,
        input: asked,
        awaiting: status === "waiting" ? awaiting : null,
        textOpen:
            typeof json.text_open === "boolean"
                ? json.text_open
                : asked.kind === "text" || (asked.kind === "options" && asked.text !== undefined),
        typing: status === "working" || (status === "waiting" && json.typing === true),
        server,
        cursor,
        ...(avatar ? { avatar } : {}),
    };
}

const errorOf = (body: unknown): string | undefined => stringOf(objectOf(body)?.error);

type Result<T> = HappyCloudOnboardingChatResult<T>;
/** A value read from a body, or nothing when it could not be. */
const found = <T>(value: T | undefined): Result<T> | undefined =>
    value === undefined ? undefined : { ok: true, value };
const refusal = (problem: HappyCloudOnboardingChatProblem): Result<never> => ({
    ok: false,
    problem,
});

/**
 * The host's reply as a result, as `read` takes its status and body.
 * Only a call that was never answered, or answered with a server error, is
 * `failed` and sent again; anything else `read` does not take is final, so a
 * call that can never succeed is never retried for ever.
 */
function replied<T>(
    reply: HappyCloudOnboardingChatReply,
    fallback: string,
    read: (status: number, body: unknown) => Result<T> | undefined,
): Result<T> {
    if (!reply.ok) {
        if (reply.code === SIGN_IN_REQUIRED) return refusal({ kind: "expired" });
        const message = reply.message || t().desktop.cloudChat.unreachable;
        return refusal(
            TRANSPORT.has(reply.code)
                ? { kind: "failed", cause: "network", message }
                : { kind: "refused", message },
        );
    }
    const { status, body } = reply.value;
    if (status === 401) return refusal({ kind: "expired" });
    return (
        read(status, body) ??
        refusal(
            status >= 500
                ? { kind: "failed", cause: "server", message: fallback }
                : { kind: "refused", message: fallback },
        )
    );
}

/** The host itself refusing the call: this window's mistake, not the network's. */
const callRefused = (): HappyCloudOnboardingChatReply => ({
    ok: false,
    code: "invalid_request",
    message: t().desktop.cloudChat.sendFailed,
});

const callSafe = (
    host: HappyCloudOnboardingChatHost,
    call: HappyCloudOnboardingChatCall,
): Promise<HappyCloudOnboardingChatReply> => host.call(call).catch(callRefused);

/**
 * `POST /v1/servers {onboarding_chat: true, idempotency_key}`: a server with a
 * temporary name whose chat is open; a repeat of `idempotencyKey` answers the
 * server it made. `refused` when the chat is off or the account may not
 * create another server.
 */
export async function happyCloudOnboardingChatCreate(
    host: HappyCloudOnboardingChatHost,
    idempotencyKey: string,
): Promise<Result<HappyCloudOnboardingChatServer>> {
    const fallback = t().desktop.cloud.createFailed;
    const call = { kind: "create", idempotencyKey } as const;
    return replied(await callSafe(host, call), fallback, (status, body) => {
        if (status === 200 || status === 201) return found(serverRead(objectOf(body)?.server));
        if (status === 409)
            return refusal({
                kind: "refused",
                message: errorOf(body) ?? "",
            });
        return undefined;
    });
}

/** `GET …/onboarding-chat`: the items after `after`, waiting up to `wait` seconds for any. */
export async function happyCloudOnboardingChatRead(
    host: HappyCloudOnboardingChatHost,
    serverId: string,
    after: string | undefined,
    wait: number,
): Promise<HappyCloudOnboardingChatResult<HappyCloudOnboardingChatRead>> {
    const call = {
        kind: "read",
        serverId,
        wait: Math.max(0, Math.min(HAPPY_CLOUD_ONBOARDING_CHAT_WAIT_MAX, Math.round(wait))),
        ...(after === undefined ? {} : { after }),
        appLanguage: localeCurrent(),
    } as const;
    return replied(await callSafe(host, call), t().desktop.cloudChat.readFailed, (status, body) =>
        status === 200 ? found(happyCloudOnboardingChatReadParse(body)) : undefined,
    );
}

function sentParse(body: unknown): HappyCloudOnboardingChatSent | undefined {
    const read = happyCloudOnboardingChatReadParse(body);
    const answer = objectOf(objectOf(body)?.answer);
    const replyTo = stringOf(answer?.reply_to);
    if (!read || replyTo === undefined) return undefined;
    if (answer?.outcome === "superseded")
        return { read, answer: { replyTo, outcome: "superseded" } };
    if (answer?.outcome !== "accepted") return undefined;
    const item = itemRead(answer.item);
    return { read, answer: { replyTo, outcome: "accepted", ...(item ? { item } : {}) } };
}

/**
 * `POST …/onboarding-chat/messages`: one answer to the agent item `replyTo`.
 * The server takes one answer per item, so a `failed` one is simply sent
 * again, the same; `refused` is final.
 */
export async function happyCloudOnboardingChatSend(
    host: HappyCloudOnboardingChatHost,
    serverId: string,
    replyTo: string,
    content: HappyCloudOnboardingChatContent,
    after: string | undefined,
): Promise<Result<HappyCloudOnboardingChatSent>> {
    const call = {
        kind: "message",
        serverId,
        replyTo,
        content,
        ...(after === undefined ? {} : { after }),
    } as const;
    // Several options go only to a host that takes them.
    const sent = "optionIds" in content && !host.picks ? callRefused() : await callSafe(host, call);
    return happyCloudOnboardingChatSent(sent, replyTo, serverId);
}

/** Server and account answers have the same transcript and cursor. */
export function happyCloudOnboardingChatSent(
    sent: HappyCloudOnboardingChatReply,
    replyTo: string,
    serverId: string,
): Result<HappyCloudOnboardingChatSent> {
    return replied(sent, t().desktop.cloudChat.answerNotSent, (status, body) => {
        switch (status) {
            case 200: {
                const answer = sentParse(body);
                return answer &&
                    answer.answer.replyTo === replyTo &&
                    (!serverId || answer.read.server.id === serverId)
                    ? found(answer)
                    : undefined;
            }
            case 404:
                return refusal({
                    kind: "refused",
                    message: t().desktop.cloudChat.questionClosed,
                });
            case 422:
                return refusal({
                    kind: "refused",
                    message: t().desktop.cloudChat.answerRefused,
                });
            case 413:
            case 429:
                return refusal({
                    kind: "refused",
                    message: t().desktop.cloudChat.answerTooLong,
                });
            default:
                return undefined;
        }
    });
}

/** `POST …/onboarding-chat/complete`: the server under its real name, the same when repeated. */
export async function happyCloudOnboardingChatComplete(
    host: HappyCloudOnboardingChatHost,
    serverId: string,
): Promise<HappyCloudOnboardingChatResult<HappyCloudOnboardingChatServer>> {
    return replied(
        await callSafe(host, { kind: "complete", serverId }),
        t().desktop.cloudChat.completeFailed,
        (status, body) => {
            if (status === 200) return found(serverRead(objectOf(body)?.server));
            // Not completable: final; anything else is sent again.
            if (status === 409)
                return refusal({
                    kind: "refused",
                    message: t().desktop.cloudChat.notReady,
                });
            return undefined;
        },
    );
}
