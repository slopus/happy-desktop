import type { HappyAgentArtifactId } from "../artifacts/artifactTypes.js";

/** How an action went; an outcome type this build does not know reads as `unknown`. */
export type HappyAgentGenUiActionOutcome =
    | {
          readonly type: "success";
          readonly plugin?: { readonly id: string; readonly installationIds: readonly string[] };
          readonly secret?: { readonly id: string };
      }
    | { readonly type: "failure"; readonly code: string; readonly message?: string }
    | { readonly type: "unknown" };

/**
 * What one Gen UI element's action came to, the same object in a submission's
 * answer (`action`) and in the message the origin agent was told in
 * (`metadata.genUiAction`). It holds IDs only.
 */
export interface HappyAgentGenUiActionResult {
    readonly artifactId: HappyAgentArtifactId;
    readonly version: number;
    /** The render key of the element. */
    readonly element: string;
    readonly kind: "plugin" | "cluster_secret" | "handbook_apply";
    /** The plugin's name or the secret's; never a value. */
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
    const title = result.title.trim() || (result.kind === "plugin" ? "Plugin" : "Secret");
    if (result.outcome.type === "failure") return `${title} failed.`;
    return `${title} is ${result.kind === "plugin" ? "set up" : "saved"}.`;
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
        return {
            type: "success",
            ...(pluginId && Array.isArray(ids) && ids.every((id) => typeof id === "string")
                ? { plugin: { id: pluginId, installationIds: ids as string[] } }
                : {}),
            ...(secretId ? { secret: { id: secretId } } : {}),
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

/** Reads an action result off the wire; `undefined` when malformed. Never throws. */
export function happyAgentGenUiActionResultRead(
    value: unknown,
): HappyAgentGenUiActionResult | undefined {
    const result = record(value);
    if (!result) return undefined;
    const { artifactId, version, element, kind, title, userId, at, messageId } = result;
    const outcome = outcomeRead(result.outcome);
    if (
        !outcome ||
        !text(artifactId) ||
        !Number.isInteger(version) ||
        !text(element) ||
        (kind !== "plugin" && kind !== "cluster_secret" && kind !== "handbook_apply") ||
        typeof title !== "string" ||
        !text(userId) ||
        typeof at !== "number" ||
        !Number.isFinite(at) ||
        (messageId !== null && !text(messageId))
    )
        return undefined;
    return {
        artifactId: artifactId as HappyAgentArtifactId,
        version: version as number,
        element: element as string,
        kind,
        title,
        userId: userId as string,
        at,
        messageId: messageId as string | null,
        outcome,
    };
}
