import { HappyAgentApiError } from "happy-desktop-client";
import { UserError } from "../types.js";
import type {
    HappyAgentAvatarImage,
    HappyAgentPermissionMode,
    HappyAgentThinkingLevel,
} from "./happyAgentTypes.js";
import { t } from "happy-desktop-i18n";

/**
 * The codes the desktop shell answers with for a request it could not get
 * through to a server over the network, rather than one the server refused.
 */
export const HAPPY_AGENT_NETWORK_FAILURE_CODES: ReadonlySet<string> = new Set([
    "unreachable",
    "remote_unavailable",
    "timed_out",
]);

/** What a request that never got through says: the connection, never the server. */
export function happyAgentNetworkFailed(): string {
    return t().desktop.general.networkFailed;
}

/**
 * Whether a request never got through to its server: the shell's own
 * network codes, or a gateway's 502, 503 or 504 that names no failure of the
 * server's own. The cause chain is walked, as refusals arrive wrapped.
 */
export function happyAgentNetworkFailure(error: unknown): boolean {
    for (let current = error; current instanceof Error; current = current.cause) {
        if (!(current instanceof HappyAgentApiError)) continue;
        if (current.code !== null) return HAPPY_AGENT_NETWORK_FAILURE_CODES.has(current.code);
        return current.status === 502 || current.status === 503 || current.status === 504;
    }
    return false;
}

/** Normalizes any thrown transport value into a displayable `UserError`. */
export function happyAgentUserError(error: unknown): UserError {
    if (error instanceof UserError) return error;
    if (happyAgentNetworkFailure(error))
        return new UserError(happyAgentNetworkFailed(), "offline", error);
    if (error instanceof Error) return new UserError(error.message, undefined, error);
    return new UserError(String(error), undefined, error);
}

/**
 * Why an action did not complete, as a closed kind rather than its words: the
 * daemon answered and refused, the request never reached it, or anything else.
 */
export type HappyAgentActionFailure = "refused" | "offline" | "unknown";

/** How one reader-initiated action ended. */
export type HappyAgentActionResult =
    | { readonly ok: true }
    | { readonly ok: false; readonly failure: HappyAgentActionFailure };

export const HAPPY_AGENT_ACTION_OK: HappyAgentActionResult = { ok: true };

/**
 * Classifies a thrown value by walking its cause chain. A daemon refusal is
 * the client's typed error; a request the browser could not deliver at all
 * surfaces from `fetch` as a `TypeError`, which is the platform's own contract.
 */
export function happyAgentActionFailed(error: unknown): HappyAgentActionResult {
    for (let current = error; current instanceof Error; current = current.cause) {
        if (current instanceof HappyAgentApiError) return { ok: false, failure: "refused" };
        if (current instanceof TypeError) return { ok: false, failure: "offline" };
    }
    return { ok: false, failure: "unknown" };
}

/**
 * Returns `next` but reuses each element reference from `previous` when it is
 * deep-equal, so unchanged rows keep their identity across reconciles and the
 * UI can skip re-rendering them. Falls back to `next` unchanged when the whole
 * array is deep-equal.
 */
export function referencesPreserve<T>(previous: readonly T[], next: readonly T[]): readonly T[] {
    if (previous === next) return previous;
    let changed = previous.length !== next.length;
    const merged: T[] = Array.from({ length: next.length });
    for (let index = 0; index < next.length; index++) {
        const before = previous[index];
        const after = next[index]!;
        if (before !== undefined && deepEqual(before, after)) {
            merged[index] = before;
        } else {
            merged[index] = after;
            changed = true;
        }
    }
    return changed ? merged : previous;
}

/** Structural equality for the closed, serialization-safe projection trees. */
export function deepEqual(left: unknown, right: unknown): boolean {
    if (left === right) return true;
    if (typeof left !== "object" || typeof right !== "object" || left === null || right === null) {
        return false;
    }
    if (
        left instanceof Error &&
        right instanceof Error &&
        (left.name !== right.name || left.message !== right.message)
    )
        return false;
    const leftArray = Array.isArray(left);
    const rightArray = Array.isArray(right);
    if (leftArray !== rightArray) return false;
    if (leftArray && rightArray) {
        if (left.length !== right.length) return false;
        for (let index = 0; index < left.length; index++) {
            if (!deepEqual(left[index], right[index])) return false;
        }
        return true;
    }
    // Neither a map's nor a set's contents are among its keys. Both are compared in
    // insertion order, which is an order this product shows.
    if (left instanceof Map || right instanceof Map)
        return (
            left instanceof Map &&
            right instanceof Map &&
            left.size === right.size &&
            deepEqual([...left], [...right])
        );
    if (left instanceof Set || right instanceof Set)
        return (
            left instanceof Set &&
            right instanceof Set &&
            left.size === right.size &&
            deepEqual([...left], [...right])
        );
    const leftKeys = Object.keys(left as Record<string, unknown>);
    const rightKeys = Object.keys(right as Record<string, unknown>);
    if (leftKeys.length !== rightKeys.length) return false;
    for (const key of leftKeys) {
        if (!Object.prototype.hasOwnProperty.call(right, key)) return false;
        if (
            !deepEqual(
                (left as Record<string, unknown>)[key],
                (right as Record<string, unknown>)[key],
            )
        ) {
            return false;
        }
    }
    return true;
}

function thinkingLabels(): Record<HappyAgentThinkingLevel, string> {
    return t().desktop.thinking;
}

function isThinkingLevel(value: unknown): value is HappyAgentThinkingLevel {
    return typeof value === "string" && Object.hasOwn(thinkingLabels(), value);
}

/** A session or saved preference can name a level this client does not know. */
export function happyAgentThinkingLevelRead(value: unknown): HappyAgentThinkingLevel | undefined {
    return isThinkingLevel(value) ? value : undefined;
}

/**
 * The catalog can offer a level newer than this client. It still gets a name,
 * so its row and the pill never go blank when it is chosen.
 */
export function happyAgentThinkingLabel(level: HappyAgentThinkingLevel): string {
    const name: string = level;
    return isThinkingLevel(name)
        ? thinkingLabels()[name]
        : `${name.charAt(0).toUpperCase()}${name.slice(1)}`;
}

export function happyAgentPermissionLabel(mode: HappyAgentPermissionMode): string {
    return mode === "full_access"
        ? t().desktop.permissions.fullAccess
        : t().desktop.permissions.auto;
}

/**
 * The access a stored or received value grants. Older daemons, clouds and saved
 * preferences may still name the retired `read_only` and `workspace_write`
 * modes; those, and anything unknown, read as Auto, so a retired mode is never
 * shown or sent back.
 */
export function happyAgentPermissionModeRead(value: unknown): HappyAgentPermissionMode {
    return value === "full_access" ? "full_access" : "auto";
}

/** Display names for the provider types the daemon configures. */
const SERVICE_NAMES: Readonly<Record<string, string>> = {
    anthropic: "Anthropic",
    bedrock: "Amazon Bedrock",
    claude: "Claude",
    "claude-code": "Claude Code",
    claude_code: "Claude Code",
    codex: "Codex",
    gemini: "Google Gemini",
    grok: "Grok",
    "grok-subscription": "Grok subscription",
    openai: "OpenAI",
    xai: "xAI",
};

/**
 * The service a provider type names, as the model picker labels it. A type
 * without a known display name is shown as the configured key, titled.
 */
export function happyAgentServiceName(type: string): string {
    if (type === "openai_compatible" || type === "openai-compatible")
        return t().desktop.general.openAiCompatible;
    return (
        SERVICE_NAMES[type] ??
        type
            .split(/[_-]/)
            .filter(Boolean)
            .map((part) => part[0]!.toUpperCase() + part.slice(1))
            .join(" ")
    );
}

/**
 * The service to name beside an account, as in "OpenAI · My account", or
 * nothing when the account's own name already says it, so no label ever
 * reads "Grok · Grok".
 */
export function happyAgentProviderServiceName(
    type: string,
    accountName: string,
): string | undefined {
    const service = happyAgentServiceName(type);
    return service === accountName ? undefined : service;
}

/**
 * Bytes per base64 chunk. Divisibility by three means each chunk can be encoded
 * independently without padding in the middle of the joined result.
 */
const BASE64_CHUNK = 0x6000;

/**
 * A picture being sent to the host, as a URL this client can already draw. It
 * is what an optimistic row shows while the upload is in flight: the bytes are
 * in hand, so the face need not wait for the host to serve them back.
 */
export function happyAgentAvatarImageDataUrl(image: HappyAgentAvatarImage): string {
    const bytes = new Uint8Array(image.data);
    const encoded: string[] = [];
    for (let offset = 0; offset < bytes.length; offset += BASE64_CHUNK) {
        encoded.push(btoa(String.fromCharCode(...bytes.subarray(offset, offset + BASE64_CHUNK))));
    }
    return `data:${image.contentType};base64,${encoded.join("")}`;
}
