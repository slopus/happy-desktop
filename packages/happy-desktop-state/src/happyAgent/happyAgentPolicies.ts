/**
 * Access policies as the cluster keeps them, and the per-object status its
 * listings carry beside the objects a policy covers.
 *
 * To this client a policy is a category, a description and a document: JSON
 * that holds everything the policy decides, which only the cluster
 * understands. Nothing here reads into it. It is shown as text and sent back
 * as the person wrote it, so a policy of a kind this client has never heard of
 * is shown and changed like any other.
 */

/**
 * What a policy is about, as the cluster names it, such as `plugin` or
 * `channel`. The cluster owns the list; one this client does not know is shown
 * by its own name.
 */
export type HappyAgentPolicyCategory = string;

/**
 * A policy's document as readable JSON text. It is opaque: it is shown and
 * edited as text, never taken apart.
 */
export type HappyAgentPolicyDocument = string;

/** One category, as the cluster's schema describes it, in display order. */
export interface HappyAgentPolicyCategoryInfo {
    readonly category: HappyAgentPolicyCategory;
    /** What it is called, such as "Computers". */
    readonly label: string;
    /** One line on what its policies govern; empty where the server says none. */
    readonly description: string;
    /** What a new policy starts from; null on a cluster older than documents. */
    readonly example: HappyAgentPolicyDocument | null;
}

/** Whether a policy grants or refuses, for a small mark beside it and nothing else. */
export type HappyAgentPolicyMode = "allow" | "deny";

/** Who last wrote a policy: a person, an agent acting for them, or both. */
export interface HappyAgentPolicyAuthor {
    readonly userId: string | null;
    readonly agentId: string | null;
}

/** One access policy of the team. */
export interface HappyAgentPolicy {
    readonly id: string;
    readonly category: HappyAgentPolicyCategory;
    /** What this policy is for, always shown first. */
    readonly description: string;
    /** Null where the cluster names a mode this client does not know. */
    readonly mode: HappyAgentPolicyMode | null;
    /** Null on a cluster older than documents, or where the stored one cannot be read. */
    readonly document: HappyAgentPolicyDocument | null;
    readonly enabled: boolean;
    /**
     * Why the cluster cannot read this policy, in its own words. Such a policy
     * decides nothing until it is fixed; null for one in force.
     */
    readonly ignoredReason: string | null;
    /** Sent back by every change; a change at a stale version is refused. */
    readonly version: string;
    readonly createdBy: HappyAgentPolicyAuthor | null;
    readonly updatedBy: HappyAgentPolicyAuthor | null;
    /** Epoch milliseconds; 0 where the cluster says none. */
    readonly createdAt: number;
    readonly updatedAt: number;
}

/**
 * What a policy decided about one action on one object. `on_use` is a `code`
 * policy, which decides when the object is actually used.
 */
export type HappyAgentPolicyActionStatus =
    | { readonly status: "allowed" }
    | { readonly status: "denied"; readonly message: string | null }
    | { readonly status: "on_use" };

/**
 * The policy status a listing carries beside one object. An object a policy
 * hides is absent from the listing instead, so this never says "hidden".
 */
export interface HappyAgentPolicyStatus {
    /** The policies that apply to the object, by ID. */
    readonly policies: readonly string[];
    /** What each named action stands at, by the kind's own action names. */
    readonly actions: ReadonlyMap<string, HappyAgentPolicyActionStatus>;
}

/** One tool of a plugin installation, as the cluster classes it for policies. */
export interface HappyAgentPolicyTool {
    /** The plugin's own name for it. */
    readonly name: string;
    /** The cluster's class for it, such as `read` or `destructive`. */
    readonly toolClass: string;
}

/** A policy that can cover what was asked about, and what it does there. */
export interface HappyAgentPolicyApplicable {
    readonly policy: HappyAgentPolicy;
    /** `on_use` is a code policy, which decides when a tool is used. Null for an effect unknown here. */
    readonly effect: "allow" | "deny" | "on_use" | null;
    /** Whether it says something about the reader's own agents. */
    readonly appliesToYou: boolean;
}

/** What calling a tool comes to for one of the reader's own, as the cluster decided it. */
export interface HappyAgentPolicyOutcome {
    readonly id: string;
    /** Who would call it, in the cluster's words, such as "Your agents". */
    readonly label: string;
    readonly decided: HappyAgentPolicyActionStatus;
}

/** What the cluster answers about one installation, or one of its tools. */
export interface HappyAgentPolicyApplicableAnswer {
    readonly tools: readonly HappyAgentPolicyTool[];
    readonly policies: readonly HappyAgentPolicyApplicable[];
    /** Empty until a tool is asked about. */
    readonly outcomes: readonly HappyAgentPolicyOutcome[];
}

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

function textsOf(value: unknown): readonly string[] {
    return Array.isArray(value)
        ? value.filter((item): item is string => typeof item === "string")
        : [];
}

function textOrNull(value: unknown): string | null {
    return typeof value === "string" && value !== "" ? value : null;
}

/** A document the cluster sent, as the text it is shown and edited in. */
export function happyAgentPolicyDocumentRead(value: unknown): HappyAgentPolicyDocument | null {
    const document = recordOf(value);
    return document ? JSON.stringify(document, null, 2) : null;
}

/**
 * The JSON object a text holds, or nothing where it holds none. This is all
 * the client checks; what the document says is the cluster's to judge.
 */
export function happyAgentPolicyDocumentParse(
    text: HappyAgentPolicyDocument,
): Readonly<Record<string, unknown>> | undefined {
    try {
        return recordOf(JSON.parse(text));
    } catch {
        return undefined;
    }
}

function authorRead(value: unknown): HappyAgentPolicyAuthor | null {
    const author = recordOf(value);
    if (!author) return null;
    return { userId: textOrNull(author.userId), agentId: textOrNull(author.agentId) };
}

/**
 * One policy as the cluster sent it, whether in force or ignored; nothing for
 * an entry without an ID or a category.
 */
export function happyAgentPolicyRead(value: unknown): HappyAgentPolicy | undefined {
    const policy = recordOf(value);
    const id = textOrNull(policy?.id);
    // A cluster older than `category` names the same value on the targets.
    const category = textOrNull(policy?.category) ?? textOrNull(recordOf(policy?.targets)?.kind);
    if (!policy || id === null || category === null) return undefined;
    return {
        id,
        category,
        description: typeof policy.description === "string" ? policy.description : "",
        mode: policy.mode === "deny" || policy.mode === "allow" ? policy.mode : null,
        document: happyAgentPolicyDocumentRead(policy.document),
        enabled: policy.enabled !== false,
        ignoredReason:
            policy.ignored === true
                ? typeof policy.reason === "string"
                    ? policy.reason
                    : ""
                : null,
        version: typeof policy.version === "string" ? policy.version : "",
        createdBy: authorRead(policy.createdBy),
        updatedBy: authorRead(policy.updatedBy),
        createdAt: typeof policy.createdAt === "number" ? policy.createdAt : 0,
        updatedAt: typeof policy.updatedAt === "number" ? policy.updatedAt : 0,
    };
}

function listOf(value: unknown): readonly unknown[] {
    return Array.isArray(value) ? value : [];
}

/** What the cluster answered about an installation or one of its tools. */
export function happyAgentPolicyApplicableRead(value: unknown): HappyAgentPolicyApplicableAnswer {
    const answer = recordOf(value);
    return {
        tools: listOf(answer?.tools).flatMap((entry) => {
            const tool = recordOf(entry);
            const name = textOrNull(tool?.name);
            return name === null ? [] : [{ name, toolClass: textOrNull(tool?.class) ?? "" }];
        }),
        policies: listOf(answer?.policies).flatMap((entry) => {
            const applicable = recordOf(entry);
            const policy = happyAgentPolicyRead(applicable?.policy);
            if (!policy) return [];
            const effect = applicable?.effect;
            return [
                {
                    policy,
                    effect:
                        effect === "allow" || effect === "deny" || effect === "on_use"
                            ? effect
                            : null,
                    appliesToYou: applicable?.appliesToYou === true,
                },
            ];
        }),
        outcomes: listOf(answer?.outcomes).flatMap((entry) => {
            const outcome = recordOf(entry);
            const id = textOrNull(outcome?.id);
            const decided = actionStatusRead(entry);
            // An outcome this client cannot read is left out rather than read as allowed.
            return id === null || !decided
                ? []
                : [{ id, label: textOrNull(outcome?.label) ?? id, decided }];
        }),
    };
}

function actionStatusRead(value: unknown): HappyAgentPolicyActionStatus | undefined {
    const action = recordOf(value);
    switch (action?.status) {
        case "allowed":
            return { status: "allowed" };
        case "denied":
            return { status: "denied", message: textOrNull(action.message) };
        case "on_use":
            return { status: "on_use" };
        default:
            return undefined;
    }
}

/**
 * The `policy` field a listing carries beside one object, or nothing where no
 * policy applies to it. A status this client cannot read is left out rather
 * than read as permitted.
 */
export function happyAgentPolicyStatusRead(value: unknown): HappyAgentPolicyStatus | undefined {
    const status = recordOf(value);
    if (!status) return undefined;
    const actions = new Map<string, HappyAgentPolicyActionStatus>();
    for (const [action, entry] of Object.entries(recordOf(status.actions) ?? {})) {
        const read = actionStatusRead(entry);
        if (read) actions.set(action, read);
    }
    const policies = textsOf(status.policies);
    if (policies.length === 0 && actions.size === 0) return undefined;
    return { policies, actions };
}

/**
 * The optional `policy` field of one listed object, ready to spread into it:
 * present exactly when a policy applies to the object.
 */
export function happyAgentPolicyStatusField(value: unknown): {
    readonly policy?: HappyAgentPolicyStatus;
} {
    const policy = happyAgentPolicyStatusRead(value);
    return policy ? { policy } : {};
}

/** Whether a policy says this action on the object is refused outright. */
export function happyAgentPolicyDenies(
    status: HappyAgentPolicyStatus | undefined,
    action: string,
): boolean {
    return status?.actions.get(action)?.status === "denied";
}

/** The policies a listing said apply to one object, in the listing's order; one not read is left out. */
export function happyAgentPoliciesNamed(
    policies: readonly HappyAgentPolicy[],
    policyIds: readonly string[],
): readonly HappyAgentPolicy[] {
    return policyIds.flatMap((id) => {
        const policy = policies.find((candidate) => candidate.id === id);
        return policy ? [policy] : [];
    });
}
