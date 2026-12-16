/**
 * Access policies as the cluster models them, and the per-object status its
 * listings carry beside the objects a policy covers.
 *
 * A policy grants or refuses what people and agents may do with the team's
 * computers, repositories, memory, agents, channels and every other kind the
 * cluster names, and who may change the policies themselves. The cluster owns
 * the whole contract: the kinds, the actions and
 * conditions of each kind, and the status of one object, so nothing here is
 * inferred from the shape of an answer.
 */

/**
 * The kind of object a policy covers, as the cluster's schema names it, such
 * as `compute` or `channel`. The cluster owns the list: read it with the
 * policies store's `kinds`, and show a kind this client has never heard of
 * like any other. `memory` is the server's memory, one object; `agent` is a
 * task or a bot; `policy` is the server's policies themselves.
 */
export type HappyAgentPolicyKind = string;

/** What one kind is, as the cluster's schema describes it, in display order. */
export interface HappyAgentPolicyKindInfo {
    readonly kind: HappyAgentPolicyKind;
    /** What the kind is called, such as "Computers". */
    readonly label: string;
    /** One line on what a policy of this kind governs; empty where the server says none. */
    readonly description: string;
    /** The actions of this kind, such as `view` and `use`. */
    readonly actions: readonly string[];
    /** The conditions a rule of this kind may carry, such as `branches`. */
    readonly conditions: readonly string[];
    /**
     * The single object of a kind that has only one, such as `memory`: its
     * policies always cover all of it. Null for a kind of many objects.
     */
    readonly onlyId: string | null;
}

/** The one object of the `memory` kind. */
export const HAPPY_AGENT_POLICY_MEMORY_ID = "memory";

/** The types of agent an `agent` rule's `types` names: fixed words, not patterns. */
export type HappyAgentPolicyAgentType = "task" | "bot";

export const HAPPY_AGENT_POLICY_AGENT_TYPES: readonly HappyAgentPolicyAgentType[] = ["task", "bot"];

/**
 * Whose an agent is to whoever acts, as an `agent` rule's `owner` names it:
 * theirs, someone else's, or no one's (a shared bot, a task whose owner left).
 */
export type HappyAgentPolicyAgentOwner = "self" | "others" | "none";

export const HAPPY_AGENT_POLICY_AGENT_OWNERS: readonly HappyAgentPolicyAgentOwner[] = [
    "self",
    "others",
    "none",
];

/** Whoever acts's role in a channel, as a `channel` rule's `roles` names it. */
export type HappyAgentPolicyChannelRole = "admin" | "member" | "none";

export const HAPPY_AGENT_POLICY_CHANNEL_ROLES: readonly HappyAgentPolicyChannelRole[] = [
    "admin",
    "member",
    "none",
];

/**
 * Whether a kind's policies are written as rules alone: the cluster refuses a
 * code policy for a task or bot, or for who changes policies.
 */
export function happyAgentPolicyKindRulesOnly(kind: HappyAgentPolicyKind): boolean {
    return kind === "agent" || kind === "policy";
}

/** Whether a kind's policies only grant: who changes policies is said by allow rules alone. */
export function happyAgentPolicyKindAllowOnly(kind: HappyAgentPolicyKind): boolean {
    return kind === "policy";
}

/**
 * `allow` grants what it covers: nothing is allowed unless an allow policy
 * grants it. `deny` refuses what it covers, whatever grants it.
 */
export type HappyAgentPolicyMode = "allow" | "deny";

/**
 * How a policy decides. `rules` is non-executable JSON the cluster evaluates
 * while answering a query, so it can hide an object or say what a person may
 * do with it; `code` is a Python program run on each operation. A policy's
 * format is fixed when it is created.
 */
export type HappyAgentPolicyFormat = "rules" | "code";

/** Which objects a policy covers: specific ones, or every object of its kind. */
export type HappyAgentPolicyTargets =
    | { readonly kind: HappyAgentPolicyKind; readonly ids: readonly string[] }
    | { readonly kind: HappyAgentPolicyKind; readonly all: true };

/**
 * Who one rule is about: anyone, the people on the team, their agents, or an
 * agent in the Chief of Staff conversation of the member it acts for.
 */
export type HappyAgentPolicyActors = "any" | "people" | "agents" | "chief_of_staff";

/**
 * One clause of a rule's `not`: whom and what the rule is not for. It matches a
 * request when every list it fills does, so `{ teams: ["owners"] }` is "not for
 * owners" and `{ toolClasses: ["destructive"] }` "not for destructive tools".
 * A condition matches only a request that has that detail.
 */
export interface HappyAgentPolicyClause {
    readonly teams: readonly string[];
    readonly users: readonly string[];
    readonly actors: HappyAgentPolicyActors;
    /**
     * The conditions it fills, by the names the kind's schema gives them, such
     * as `branches`, `toolClasses` or `roles`: each a list of patterns or
     * words, in the order they were written.
     */
    readonly conditions: ReadonlyMap<string, readonly string[]>;
}

/**
 * One rule of a `rules` policy. Every list is a set of patterns where `*`
 * matches any run of characters; an absent list is "no condition on this".
 */
export interface HappyAgentPolicyRule extends HappyAgentPolicyClause {
    /** Actions of the policy's kind, as its schema names them; `*` is all of them. */
    readonly actions: readonly string[];
    /** What the rule is not for: it covers nothing one of these matches. */
    readonly not: readonly HappyAgentPolicyClause[];
    /** Shown to whoever the rule refuses; only a `deny` policy carries one. */
    readonly message: string | null;
}

/** The decision a policy carries, which never changes format after creation. */
export type HappyAgentPolicyBody =
    | { readonly format: "code"; readonly code: string }
    | { readonly format: "rules"; readonly rules: readonly HappyAgentPolicyRule[] };

/** Who last wrote a policy: a person, an agent acting for them, or both. */
export interface HappyAgentPolicyAuthor {
    readonly userId: string | null;
    readonly agentId: string | null;
}

/** One access policy of the team. */
export interface HappyAgentPolicy {
    readonly id: string;
    /** 1–500 characters, always shown first: what this policy is for. */
    readonly description: string;
    readonly mode: HappyAgentPolicyMode;
    readonly targets: HappyAgentPolicyTargets;
    readonly body: HappyAgentPolicyBody;
    readonly enabled: boolean;
    /** Sent back by every change; a change at a stale version is refused. */
    readonly version: string;
    /** What the policy governs; `access` is the only scope today. */
    readonly scope: string;
    readonly createdBy: HappyAgentPolicyAuthor | null;
    readonly updatedBy: HappyAgentPolicyAuthor | null;
    /** Epoch milliseconds. */
    readonly createdAt: number;
    readonly updatedAt: number;
}

/** What one kind lets a policy say, as the cluster's schema route answers it. */
export interface HappyAgentPolicySchema extends HappyAgentPolicyKindInfo {
    /** The teams a rule may name, by team ID. */
    readonly teams: readonly string[];
    /** The Python stub a `code` policy of this kind is written against. */
    readonly stub: string;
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

function targetsRead(value: unknown): HappyAgentPolicyTargets | undefined {
    const targets = recordOf(value);
    const kind = textOrNull(targets?.kind);
    if (!targets || kind === null) return undefined;
    if (targets.all === true) return { kind, all: true };
    const ids = textsOf(targets.ids);
    return ids.length === 0 ? undefined : { kind, ids };
}

function actorsOf(value: unknown): HappyAgentPolicyActors {
    return value === "people" || value === "agents" || value === "chief_of_staff" ? value : "any";
}

/** The keys of a rule that are not conditions: whom it is for, what it does, its exceptions. */
const RULE_KEYS: ReadonlySet<string> = new Set([
    "teams",
    "users",
    "actors",
    "actions",
    "not",
    "message",
]);

/** Whether a rule's key names a condition rather than whom it is for or what it does. */
export function happyAgentPolicyConditionIs(key: string): boolean {
    return !RULE_KEYS.has(key);
}

function clauseRead(clause: Record<string, unknown>): HappyAgentPolicyClause {
    const conditions = new Map<string, readonly string[]>();
    for (const [name, value] of Object.entries(clause)) {
        if (RULE_KEYS.has(name)) continue;
        const values = textsOf(value);
        if (values.length > 0) conditions.set(name, values);
    }
    return {
        teams: textsOf(clause.teams),
        users: textsOf(clause.users),
        actors: actorsOf(clause.actors),
        conditions,
    };
}

function ruleRead(value: unknown): HappyAgentPolicyRule | undefined {
    const rule = recordOf(value);
    if (!rule) return undefined;
    const not = Array.isArray(rule.not) ? rule.not : [];
    return {
        ...clauseRead(rule),
        actions: textsOf(rule.actions),
        not: not.flatMap((entry: unknown) => {
            const clause = recordOf(entry);
            return clause ? [clauseRead(clause)] : [];
        }),
        message: textOrNull(rule.message),
    };
}

/** Whom a rule or clause is for, as the cluster takes it: empty lists and defaults left out. */
function whoJson(clause: HappyAgentPolicyClause): Record<string, unknown> {
    return {
        ...(clause.teams.length > 0 ? { teams: clause.teams } : {}),
        ...(clause.users.length > 0 ? { users: clause.users } : {}),
        ...(clause.actors === "any" ? {} : { actors: clause.actors }),
    };
}

/** The conditions a rule or clause fills, by name, empty ones left out. */
function conditionsJson(clause: HappyAgentPolicyClause): Record<string, unknown> {
    const json: Record<string, unknown> = {};
    for (const [name, values] of clause.conditions)
        if (values.length > 0 && !RULE_KEYS.has(name)) json[name] = values;
    return json;
}

function clauseJson(clause: HappyAgentPolicyClause): Record<string, unknown> {
    return { ...whoJson(clause), ...conditionsJson(clause) };
}

/** One rule as the cluster takes it: empty lists and defaults left out. */
export function happyAgentPolicyRuleJson(rule: HappyAgentPolicyRule): Record<string, unknown> {
    return {
        ...whoJson(rule),
        ...(rule.actions.length > 0 ? { actions: rule.actions } : {}),
        ...conditionsJson(rule),
        ...(rule.not.length > 0 ? { not: rule.not.map(clauseJson) } : {}),
        ...(rule.message === null ? {} : { message: rule.message }),
    };
}

function bodyRead(value: Record<string, unknown>): HappyAgentPolicyBody | undefined {
    if (value.format === "code")
        return { format: "code", code: typeof value.code === "string" ? value.code : "" };
    if (value.format !== "rules") return undefined;
    // A rules policy carries the rules document `{ rules: [...] }`, which is
    // also what a create or edit sends back.
    const rules = recordOf(value.rules)?.rules;
    return {
        format: "rules",
        rules: (Array.isArray(rules) ? rules : []).flatMap((rule: unknown) => {
            const read = ruleRead(rule);
            return read ? [read] : [];
        }),
    };
}

function authorRead(value: unknown): HappyAgentPolicyAuthor | null {
    const author = recordOf(value);
    if (!author) return null;
    return { userId: textOrNull(author.userId), agentId: textOrNull(author.agentId) };
}

/** One policy as the cluster sent it; nothing for one this client cannot read. */
export function happyAgentPolicyRead(value: unknown): HappyAgentPolicy | undefined {
    const policy = recordOf(value);
    const id = textOrNull(policy?.id);
    const targets = targetsRead(policy?.targets);
    if (!policy || id === null || !targets) return undefined;
    const body = bodyRead(policy);
    if (!body) return undefined;
    const mode = policy.mode === "deny" ? "deny" : policy.mode === "allow" ? "allow" : undefined;
    if (mode === undefined) return undefined;
    return {
        id,
        description: typeof policy.description === "string" ? policy.description : "",
        mode,
        targets,
        body,
        enabled: policy.enabled !== false,
        version: typeof policy.version === "string" ? policy.version : "",
        scope: textOrNull(policy.scope) ?? "access",
        createdBy: authorRead(policy.createdBy),
        updatedBy: authorRead(policy.updatedBy),
        createdAt: typeof policy.createdAt === "number" ? policy.createdAt : 0,
        updatedAt: typeof policy.updatedAt === "number" ? policy.updatedAt : 0,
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

/**
 * The policies that apply to one object: those naming it and those covering
 * every object of its kind. The policies carry their own targets, so this
 * needs no second read.
 */
export function happyAgentPoliciesFor(
    policies: readonly HappyAgentPolicy[],
    kind: HappyAgentPolicyKind,
    objectId: string,
): readonly HappyAgentPolicy[] {
    return policies.filter(
        (policy) =>
            policy.targets.kind === kind &&
            ("all" in policy.targets || policy.targets.ids.includes(objectId)),
    );
}
