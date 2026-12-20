import { t } from "happy-desktop-i18n";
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
    /** The option a user item was sent by picking; `null` for typed text. */
    readonly optionId: string | null;
    /** The agent item a user item answers; `null` for agent items, or where the server leaves it out. */
    readonly replyTo: string | null;
    readonly createdAt: string;
    /**
     * A user item the server wrote when the setup step its agent item asked
     * for finished: drawn as that step's card, done or skipped, not as words.
     */
    readonly step?: HappyCloudOnboardingChatStepResult;
    /** An agent item that asked for a setup step: the gate's ID, where the server says it. */
    readonly offers?: string;
    /** What it put first on the step it asked for: a code host, or the AI the person uses. */
    readonly offersFocus?: HappyCloudOnboardingChatFocus;
}

/**
 * What the agent puts first on a step's card: on the code step the code host,
 * on the AI step the AI the person said they use.
 */
export type HappyCloudOnboardingChatFocus = "github" | "gitlab" | "chatgpt" | "claude";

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
}

/** A look of the app the chat's theme picker offers, by the theme setting's own value. */
export type HappyCloudOnboardingChatThemeId = "system" | "light" | "dark";

export interface HappyCloudOnboardingChatTheme {
    readonly id: HappyCloudOnboardingChatThemeId;
    readonly label: string;
}

/** What may be answered, while the chat is `waiting`; `none` otherwise. */
export type HappyCloudOnboardingChatInput =
    | { readonly kind: "none" }
    | { readonly kind: "text"; readonly placeholder: string | null }
    /** Options to tap; with `text`, an answer may be typed instead. */
    | {
          readonly kind: "options";
          readonly options: readonly HappyCloudOnboardingChatOption[];
          readonly text?: { readonly placeholder: string | null };
      }
    /**
     * The theme picker: the looks to choose from, in the server's order. The
     * answer is one of them, sent as an option by its ID.
     */
    | { readonly kind: "theme"; readonly themes: readonly HappyCloudOnboardingChatTheme[] }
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

/** Why the server offers to go on without the chat: its agent failed, stopped answering, or let go. */
export type HappyCloudOnboardingChatFallbackReason = "agent_failed" | "stalled" | "handed_off";

/** The server's word that the chat can't go on by itself: the person continues without it. */
export interface HappyCloudOnboardingChatFallback {
    readonly reason: HappyCloudOnboardingChatFallbackReason;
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
    readonly server: HappyCloudOnboardingChatServer;
    readonly cursor: string;
    /** The face beside the agent's messages; absent where the server assigns none. */
    readonly avatar?: HappyCloudOnboardingChatAvatar;
    /** The chat can't go on by itself; `null` while it can, and from a server before it said. */
    readonly fallback: HappyCloudOnboardingChatFallback | null;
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

/** What the person sends: typed text, or a picked option. */
export type HappyCloudOnboardingChatContent =
    | { readonly text: string }
    | { readonly optionId: string };

/**
 * One call of the account API's onboarding chat. `create` is
 * `POST /v1/servers {onboarding_chat: true}`; the rest are under
 * `/v1/servers/{serverId}/onboarding-chat`.
 */
export type HappyCloudOnboardingChatCall =
    | { readonly kind: "create" }
    | {
          readonly kind: "read";
          readonly serverId: string;
          readonly after?: string;
          /** Seconds to long-poll, 0..25. */
          readonly wait: number;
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
     * `POST …/continue-manually`: closes the chat so its server's own setup
     * takes over. Absent where the host can't send it (the shell's account
     * API, for now): the person then connects to the server as it is.
     */
    continueManually?(): Promise<HappyCloudOnboardingChatReply>;
}

/** Why a call did not do what it asked. */
export type HappyCloudOnboardingChatProblem =
    /** The account's session is over. */
    | { readonly kind: "expired" }
    /** Final: the chat is off, the answer is not one it takes, or past its limits. */
    | { readonly kind: "refused"; readonly message: string }
    /** The chat isn't there to be read (`409 unavailable`): the person goes on without it. */
    | { readonly kind: "unavailable" }
    /**
     * Not answered (`network`), or answered with a server error (`server`):
     * the same call is sent again.
     */
    | {
          readonly kind: "failed";
          readonly cause: "network" | "server";
          readonly message: string;
      };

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
            return { kind: "text", placeholder: stringOf(input.placeholder) ?? null };
        case "options": {
            if (!Array.isArray(input.options)) return undefined;
            const options = input.options.flatMap((value) => {
                const option = objectOf(value);
                const id = stringOf(option?.id);
                const label = stringOf(option?.label);
                return id === undefined || label === undefined ? [] : [{ id, label }];
            });
            const text = objectOf(input.text);
            return {
                kind: "options",
                options,
                ...(text ? { text: { placeholder: stringOf(text.placeholder) ?? null } } : {}),
            };
        }
        case "step": {
            const step = stringOf(input.step);
            if (step === undefined || step === "") return undefined;
            const focus = focusRead(input.focus);
            return {
                kind: "step",
                step,
                placeholder: stringOf(input.placeholder) ?? null,
                ...(focus ? { focus } : {}),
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
            return { kind: "theme", themes: themes.length > 0 ? themes : THEMES_DEFAULT };
        }
        default:
            // A kind from a newer server than this app: its words still ask
            // something, and text answers it.
            return input && typeof input.kind === "string"
                ? { kind: "text", placeholder: stringOf(input.placeholder) ?? null }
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

const FALLBACK_REASONS: readonly HappyCloudOnboardingChatFallbackReason[] = [
    "agent_failed",
    "stalled",
    "handed_off",
];

function fallbackRead(value: unknown): HappyCloudOnboardingChatFallback | null {
    const fallback = objectOf(value);
    if (!fallback) return null;
    // A reason from a newer server than this app still means the chat can't go on.
    const reason = FALLBACK_REASONS.find((reason) => reason === fallback.reason) ?? "agent_failed";
    return { reason };
}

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
        server,
        cursor,
        ...(avatar ? { avatar } : {}),
        fallback: fallbackRead(json.fallback),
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

const callSafe = (
    host: HappyCloudOnboardingChatHost,
    call: HappyCloudOnboardingChatCall,
): Promise<HappyCloudOnboardingChatReply> =>
    // The host itself refusing the call is this window's mistake, not the network's.
    host.call(call).catch(() => ({
        ok: false,
        code: "invalid_request",
        message: t().desktop.cloudChat.sendFailed,
    }));

/**
 * `POST /v1/servers {onboarding_chat: true}`: a server with a temporary name
 * whose chat is open, or the caller's own open one. `refused` when the chat
 * is off or the account may not create another server.
 */
export async function happyCloudOnboardingChatCreate(
    host: HappyCloudOnboardingChatHost,
): Promise<Result<HappyCloudOnboardingChatServer>> {
    const fallback = t().desktop.cloud.createFailed;
    return replied(await callSafe(host, { kind: "create" }), fallback, (status, body) => {
        if (status === 200 || status === 201) return found(serverRead(objectOf(body)?.server));
        if (status === 409) return refusal({ kind: "refused", message: errorOf(body) ?? "" });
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
    } as const;
    return replied(await callSafe(host, call), t().desktop.cloudChat.readFailed, (status, body) => {
        if (status === 200) return found(happyCloudOnboardingChatReadParse(body));
        // A read is never refused as a conflict but when the chat isn't there.
        if (status === 409) return refusal({ kind: "unavailable" });
        return undefined;
    });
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
    return replied(
        await callSafe(host, call),
        t().desktop.cloudChat.answerNotSent,
        (status, body) => {
            switch (status) {
                case 200:
                    return found(sentParse(body));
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
        },
    );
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
                return refusal({ kind: "refused", message: t().desktop.cloudChat.notReady });
            return undefined;
        },
    );
}

/**
 * `POST …/onboarding-chat/continue-manually`: the chat closed, and its server
 * as `complete` answers it, the same when repeated. `refused` where the host
 * can't send it, or the chat isn't there to close (`409`/`503 unavailable`).
 */
export async function happyCloudOnboardingChatContinueManually(
    host: HappyCloudOnboardingChatHost,
): Promise<HappyCloudOnboardingChatResult<HappyCloudOnboardingChatServer>> {
    const fallback = t().desktop.cloudChat.completeFailed;
    if (!host.continueManually) return refusal({ kind: "refused", message: fallback });
    const reply = await host.continueManually().catch(
        (): HappyCloudOnboardingChatReply => ({
            ok: false,
            code: "invalid_request",
            message: fallback,
        }),
    );
    return replied(reply, fallback, (status, body) => {
        if (status === 200) return found(serverRead(objectOf(body)?.server));
        if (status === 409 || status === 503)
            return refusal({ kind: "refused", message: fallback });
        return undefined;
    });
}
