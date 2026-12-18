import type { ConversationGenUiDocument } from "../conversation/conversationEntry.js";
import {
    happyCloudOnboardingQuestionRead,
    type HappyCloudOnboardingQuestion,
} from "./happyCloudOnboardingQuestion.js";
import {
    genUiConnectionDocumentRead,
    type GenUiConnection,
} from "../conversation/genUiConnection.js";
/*
 * Happy Cloud's onboarding chat, as the account API serves it: the one typed
 * module that knows its wire shapes. The shell holds the account's bearer and
 * sends each call (`HappyCloudOnboardingChatHost`); everything it answers is
 * read here, and nothing past this module sees snake_case or a status code.
 */

/** Where a server's onboarding chat stands. */
export type HappyCloudOnboardingChatStatus = "working" | "waiting" | "completable" | "completed";

export type HappyCloudInterviewAvatar = "founder" | "happy";

/** The server assigns the face. Older responses showed the founder. */
export function happyCloudInterviewAvatarRead(body: unknown): HappyCloudInterviewAvatar {
    return objectOf(body)?.avatar === "happy" ? "happy" : "founder";
}

/** The only setup destinations a finished interview can offer. */
export type HappyCloudSetupAction = GenUiConnection;

/** One message of the transcript. It never changes once sent. */
export interface HappyCloudOnboardingChatItem {
    readonly id: string;
    readonly role: "agent" | "user";
    /** Markdown for the agent; for a picked option, the option's label. */
    readonly text: string;
    /** The option a user item was sent by picking; `null` for typed text. */
    readonly optionId: string | null;
    readonly createdAt: string;
}

export interface HappyCloudOnboardingChatOption {
    readonly id: string;
    readonly label: string;
}

/** What may be answered, while the chat is `waiting`; `none` otherwise. */
export type HappyCloudOnboardingChatInput =
    | { readonly kind: "none" }
    | { readonly kind: "text"; readonly placeholder: string | null }
    | {
          readonly kind: "options";
          readonly options: readonly HappyCloudOnboardingChatOption[];
          readonly question?: HappyCloudOnboardingQuestion;
      };

/** The server the chat belongs to, under its current name. */
export interface HappyCloudOnboardingChatServer {
    readonly id: string;
    /** Its handle: the temporary `new-…` until the chat is completed. */
    readonly name: string;
    readonly displayName: string;
}

/** One read of the chat: the items after the cursor sent, and where it stands now. */
export interface HappyCloudOnboardingChatRead {
    readonly avatar: HappyCloudInterviewAvatar;
    readonly status: HappyCloudOnboardingChatStatus;
    readonly items: readonly HappyCloudOnboardingChatItem[];
    readonly input: HappyCloudOnboardingChatInput;
    /** The agent item `input` answers, and an answer's idempotency key; `null` when none is asked. */
    readonly awaiting: string | null;
    /** A separate, explicit invitation to type alongside choices or an offer. */
    readonly textReplyTo?: string;
    readonly server: HappyCloudOnboardingChatServer;
    readonly cursor: string;
    readonly setupUi?: ConversationGenUiDocument;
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
          /** The agent item answered; the server takes one answer per item, so a retry is safe. */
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

export type HappyCloudOnboardingChatResult<T> =
    | { readonly ok: true; readonly value: T }
    | { readonly ok: false; readonly problem: HappyCloudOnboardingChatProblem };

const UNREACHABLE = "Happy Cloud isn't reachable right now.";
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
    return {
        id,
        role,
        text,
        optionId: stringOf(item?.option_id) ?? null,
        createdAt: stringOf(item?.created_at) ?? "",
    };
}

/** The account chat and the creator's read-only history use the same items. */
export function happyCloudOnboardingChatItemsRead(
    body: unknown,
): readonly HappyCloudOnboardingChatItem[] | undefined {
    const items = objectOf(body)?.items;
    if (!Array.isArray(items)) return undefined;
    const seen = new Set<string>();
    return items.flatMap((value) => {
        const item = itemRead(value);
        if (!item || !item.id || seen.has(item.id)) return [];
        seen.add(item.id);
        return [item];
    });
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
            return { kind: "options", options };
        }
        default:
            return undefined;
    }
}

const STATUSES: readonly HappyCloudOnboardingChatStatus[] = [
    "working",
    "waiting",
    "completable",
    "completed",
];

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
    if (!json || !status || !server || cursor === undefined || !input) return undefined;
    const items = happyCloudOnboardingChatItemsRead(json);
    if (!items) return undefined;
    const setupUi =
        status === "completable" ? genUiConnectionDocumentRead(json.setup_ui) : undefined;
    const question =
        status === "waiting" && awaiting && input.kind === "options"
            ? happyCloudOnboardingQuestionRead(json.question_ui, awaiting, input.options)
            : undefined;
    const textReplyTo = stringOf(json.text_reply_to);
    const acceptsText =
        textReplyTo &&
        ((status === "waiting" && input.kind === "options" && awaiting === textReplyTo) ||
            (status === "completable" && input.kind === "none" && awaiting === null));
    // `input` counts only while the agent waits for it.
    return {
        avatar: happyCloudInterviewAvatarRead(json),
        status,
        items,
        ...(setupUi ? { setupUi } : {}),
        ...(acceptsText ? { textReplyTo } : {}),
        input:
            status !== "waiting"
                ? { kind: "none" }
                : question && input.kind === "options"
                  ? { ...input, question }
                  : input,
        awaiting: status === "waiting" ? awaiting : null,
        server,
        cursor,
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
        const message = reply.message || UNREACHABLE;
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
        message: "Happy couldn't send that to the chat.",
    }));

/**
 * `POST /v1/servers {onboarding_chat: true}`: a server with a temporary name
 * whose chat is open, or the caller's own open one. `refused` when the chat
 * is off or the account may not create another server.
 */
export async function happyCloudOnboardingChatCreate(
    host: HappyCloudOnboardingChatHost,
): Promise<Result<HappyCloudOnboardingChatServer>> {
    const fallback = "The server couldn't be created.";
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
    return replied(await callSafe(host, call), "The chat couldn't be read.", (status, body) =>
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
    return replied(await callSafe(host, call), "Your answer wasn't sent.", (status, body) => {
        switch (status) {
            case 200:
                return found(sentParse(body));
            case 404:
                return refusal({ kind: "refused", message: "That question is no longer open." });
            case 422:
                return refusal({
                    kind: "refused",
                    message: "That answer isn't one this chat takes.",
                });
            case 413:
            case 429:
                return refusal({
                    kind: "refused",
                    message: "That's more than this chat takes. Try a shorter answer.",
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
        "The chat couldn't be completed.",
        (status, body) => {
            if (status === 200) return found(serverRead(objectOf(body)?.server));
            // Not completable: final; anything else is sent again.
            if (status === 409)
                return refusal({ kind: "refused", message: "The chat isn't ready to complete." });
            return undefined;
        },
    );
}
