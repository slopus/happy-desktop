import {
    happyAgentArtifactRefKey,
    happyAgentArtifactRefPath,
    type HappyAgentArtifactId,
    type HappyAgentArtifactRef,
} from "../artifacts/artifactTypes.js";
import { t } from "happy-desktop-i18n";

/** How an action went; an outcome type this build does not know reads as `unknown`. */
export type HappyAgentGenUiActionOutcome =
    | {
          readonly type: "success";
          readonly plugin?: { readonly id: string; readonly installationIds: readonly string[] };
          readonly secret?: { readonly id: string };
          /** What the owner decided on an agent asking to join their computer. */
          readonly approval?: HappyAgentGenUiComputeApproval;
      }
    | { readonly type: "failure"; readonly code: string; readonly message?: string }
    | { readonly type: "unknown" };

/** An owner's decision on one agent joining one of their private computers. */
export interface HappyAgentGenUiComputeApproval {
    readonly computerId: string;
    readonly agentId: string;
    readonly state: "approved" | "denied";
}

/** A tool call, by the agent that made it and its ID in that agent's conversation. */
export interface HappyAgentGenUiToolCall {
    readonly agentId: string;
    readonly callId: string;
}

/**
 * The card a Gen UI element is on: a version of a `gen_ui` artifact of the
 * catalog, a version of the one a task holds, named by the task's agent, or
 * the inline card a tool call showed and the server recorded with its result.
 */
export type HappyAgentGenUiCard =
    | {
          readonly artifactId: HappyAgentArtifactId;
          readonly version: number;
          readonly taskArtifactId?: never;
          readonly toolCall?: never;
      }
    | {
          readonly taskArtifactId: string;
          readonly version: number;
          readonly artifactId?: never;
          readonly toolCall?: never;
      }
    | {
          readonly toolCall: HappyAgentGenUiToolCall;
          readonly artifactId?: never;
          readonly taskArtifactId?: never;
          readonly version?: never;
      };

type ArtifactCard = Exclude<HappyAgentGenUiCard, { readonly toolCall: HappyAgentGenUiToolCall }>;

function cardArtifact(card: ArtifactCard): HappyAgentArtifactRef {
    return card.taskArtifactId === undefined
        ? { kind: "artifact", artifactId: card.artifactId }
        : { kind: "taskArtifact", agentId: card.taskArtifactId };
}

/** The key of a card's own state; no two cards share one, whatever their IDs. */
export function happyAgentGenUiCardKey(card: HappyAgentGenUiCard): string {
    return card.toolCall
        ? `call:${card.toolCall.agentId}/${card.toolCall.callId}`
        : `${happyAgentArtifactRefKey(cardArtifact(card))}@${String(card.version)}`;
}

/** Whether two references name the same card. */
export function happyAgentGenUiCardSame(left: HappyAgentGenUiCard, right: HappyAgentGenUiCard) {
    return happyAgentGenUiCardKey(left) === happyAgentGenUiCardKey(right);
}

/** The route of the artifact version a card is. */
export function happyAgentGenUiCardVersionPath(card: ArtifactCard): string {
    return `${happyAgentArtifactRefPath(cardArtifact(card))}/versions/${String(card.version)}`;
}

/** The route a card's element actions are submitted to. */
export function happyAgentGenUiCardActionsPath(card: HappyAgentGenUiCard): string {
    return card.toolCall
        ? `v0/agents/${encodeURIComponent(card.toolCall.agentId)}/tool-calls/${encodeURIComponent(card.toolCall.callId)}/actions`
        : `${happyAgentGenUiCardVersionPath(card)}/actions`;
}

/** Only the card's own fields of `card`, which may carry more. */
export function happyAgentGenUiCardOf(card: HappyAgentGenUiCard): HappyAgentGenUiCard {
    if (card.toolCall)
        return { toolCall: { agentId: card.toolCall.agentId, callId: card.toolCall.callId } };
    return card.taskArtifactId === undefined
        ? { artifactId: card.artifactId, version: card.version }
        : { taskArtifactId: card.taskArtifactId, version: card.version };
}

/**
 * What one Gen UI element's action came to, the same object in a submission's
 * answer (`action`) and in the message the origin agent was told in
 * (`metadata.genUiAction`). It names its card and holds IDs only.
 */
export type HappyAgentGenUiActionResult = HappyAgentGenUiCard & HappyAgentGenUiActionResultFields;

/** An action result's fields beside its card. */
export interface HappyAgentGenUiActionResultFields {
    /** The render key of the element. */
    readonly element: string;
    readonly kind: "plugin" | "cluster_secret" | "handbook_apply" | "compute_approval";
    /** The plugin's name, the secret's or the computer's; never a value. */
    readonly title: string;
    readonly userId: string;
    /** Epoch milliseconds. */
    readonly at: number;
    /** The message the origin agent was told in, or `null` when none was sent. */
    readonly messageId: string | null;
    readonly outcome: HappyAgentGenUiActionOutcome;
}

/** Human-facing transcript text, shared by the local echo and its server replacement. */
export function happyAgentGenUiConfirmationText(
    result: HappyAgentGenUiActionResult,
): string | undefined {
    if (result.kind === "handbook_apply" || result.outcome.type === "unknown") return undefined;
    if (result.kind === "compute_approval") {
        const computer = result.title.trim() || t().desktop.genUiResult.yourComputer;
        const state =
            result.outcome.type === "success" ? result.outcome.approval?.state : undefined;
        if (state === "approved") return t().desktop.genUiResult.approvedJoining({ computer });
        if (state === "denied") return t().desktop.genUiResult.deniedJoining({ computer });
        return t().desktop.genUiResult.decidingFailed({ computer });
    }
    const title =
        result.title.trim() ||
        (result.kind === "plugin"
            ? t().desktop.genUiResult.plugin
            : t().desktop.genUiResult.secret);
    if (result.outcome.type === "failure") return t().desktop.genUiResult.failed({ title });
    return result.kind === "plugin"
        ? t().desktop.genUiResult.setUp({ title })
        : t().desktop.genUiResult.saved({ title });
}

/** Each conversation being read, by agent ID, and the actions its loaded messages tell. */
export type HappyAgentGenUiConversationActions = ReadonlyMap<
    string,
    readonly HappyAgentGenUiActionResult[]
>;

type Wire = Readonly<Record<string, unknown>>;
const record = (value: unknown): Wire | undefined =>
    typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Wire)
        : undefined;
const text = (value: unknown): string | undefined =>
    typeof value === "string" && value.length > 0 ? value : undefined;

function outcomeRead(value: unknown): HappyAgentGenUiActionOutcome | undefined {
    const outcome = record(value);
    if (outcome?.type === "success") {
        const plugin = record(outcome.plugin);
        const pluginId = text(plugin?.id);
        const ids = plugin?.installationIds;
        const secretId = text(record(outcome.secret)?.id);
        const approval = approvalRead(outcome.approval);
        return {
            type: "success",
            ...(pluginId && Array.isArray(ids) && ids.every((id) => typeof id === "string")
                ? { plugin: { id: pluginId, installationIds: ids as string[] } }
                : {}),
            ...(secretId ? { secret: { id: secretId } } : {}),
            ...(approval ? { approval } : {}),
        };
    }
    if (outcome?.type === "failure") {
        const code = text(outcome.code);
        const message = text(outcome.message);
        if (!code) return undefined;
        return message ? { type: "failure", code, message } : { type: "failure", code };
    }
    return typeof outcome?.type === "string" ? { type: "unknown" } : undefined;
}

function approvalRead(value: unknown): HappyAgentGenUiComputeApproval | undefined {
    const approval = record(value);
    const computerId = text(approval?.computerId);
    const agentId = text(approval?.agentId);
    const state = approval?.state;
    return computerId && agentId && (state === "approved" || state === "denied")
        ? { computerId, agentId, state }
        : undefined;
}

/**
 * The card a result names: `version` with `artifactId` or `taskArtifactId`, or
 * `toolCall`. One that names more than one of them names no card.
 */
function cardRead(result: Wire): HappyAgentGenUiCard | undefined {
    const { artifactId, taskArtifactId, version } = result;
    const toolCall = record(result.toolCall);
    if (toolCall) {
        const agentId = text(toolCall.agentId);
        const callId = text(toolCall.callId);
        if (
            !agentId ||
            !callId ||
            artifactId !== undefined ||
            taskArtifactId !== undefined ||
            version !== undefined
        )
            return undefined;
        return { toolCall: { agentId, callId } };
    }
    if ((result.toolCall ?? null) !== null || !Number.isInteger(version)) return undefined;
    if (taskArtifactId !== undefined)
        return text(taskArtifactId) && artifactId === undefined
            ? { taskArtifactId: taskArtifactId as string, version: version as number }
            : undefined;
    if (!text(artifactId)) return undefined;
    return { artifactId: artifactId as HappyAgentArtifactId, version: version as number };
}

/** Reads an action result off the wire; `undefined` when malformed. Never throws. */
export function happyAgentGenUiActionResultRead(
    value: unknown,
): HappyAgentGenUiActionResult | undefined {
    const result = record(value);
    if (!result) return undefined;
    const { element, kind, title, userId, at, messageId } = result;
    const outcome = outcomeRead(result.outcome);
    const card = cardRead(result);
    if (
        !outcome ||
        !card ||
        !text(element) ||
        (kind !== "plugin" &&
            kind !== "cluster_secret" &&
            kind !== "handbook_apply" &&
            kind !== "compute_approval") ||
        typeof title !== "string" ||
        !text(userId) ||
        typeof at !== "number" ||
        !Number.isFinite(at) ||
        (messageId !== null && !text(messageId))
    )
        return undefined;
    return {
        ...card,
        element: element as string,
        kind,
        title,
        userId: userId as string,
        at,
        messageId: messageId as string | null,
        outcome,
    };
}
