/**
 * Access policies as the cluster models them, and the per-object status its
 * listings carry beside the objects a policy covers.
 *
 * A policy grants or refuses what people and agents may do with the team's
 * computers, repositories, vaults, plugin installations, secrets, tunnels,
 * memory, tasks and bots, and who may change the policies themselves. The cluster owns the whole contract: the kinds, the actions and
 * conditions of each kind, and the status of one object, so nothing here is
 * inferred from the shape of an answer.
 */

/**
 * The object kinds a policy covers. `memory` is the server's memory: one
 * object, whose ID is always `memory`, so its policies cover all of it and
 * their rules name what inside it they are about. `agent` is a task or a bot,
 * by its ID. `policy` is the server's policies themselves, one object too:
 * its allow rules say who changes which kinds of policies.
 */
export type HappyAgentPolicyKind =
    | "compute"
    | "repository"
    | "vault"
    | "plugin"
    | "secret"
    | "tunnel"
    | "memory"
    | "agent"
    | "policy";

export const HAPPY_AGENT_POLICY_KINDS: readonly HappyAgentPolicyKind[] = [
    "compute",
    "repository",
    "vault",
    "plugin",
    "secret",
    "tunnel",
    "memory",
    "agent",
    "policy",
];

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
    readonly branches: readonly string[];
    readonly repos: readonly string[];
    readonly plugins: readonly string[];
    readonly tools: readonly string[];
    /** Tool classes a plugin declares: `read`, `safe`, `destructive`, `paid`. */
    readonly toolClasses: readonly string[];
    readonly paths: readonly string[];
    /** Memory's class names, such as `Person`: a record's classes, or the class a definition is. */
    readonly classes: readonly string[];
    /** Memory's entity IDs: a record, or a class's or predicate's own entity. */
    readonly entities: readonly string[];
    /** Memory's predicate names, such as `crm/salary`: a field, link or link field, or a definition. */
    readonly predicates: readonly string[];
    /** An agent's types, `task` or `bot`: words, not patterns. */
    readonly types: readonly string[];
    /** Whose an agent is to whoever acts, `self`, `others` or `none`: words, not patterns. */
    readonly owner: readonly string[];
    /** The kinds of object whose policies change, for who changes policies. */
    readonly kinds: readonly string[];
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
export interface HappyAgentPolicySchema {
    readonly kind: HappyAgentPolicyKind;
    /** The actions of this kind, such as `view` and `use`. */
    readonly actions: readonly string[];
    /** The conditions a rule of this kind may carry, such as `branches`. */
    readonly conditions: readonly string[];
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

export function happyAgentPolicyKindOf(value: unknown): HappyAgentPolicyKind | undefined {
    return HAPPY_AGENT_POLICY_KINDS.find((kind) => kind === value);
}

function targetsRead(value: unknown): HappyAgentPolicyTargets | undefined {
    const targets = recordOf(value);
    const kind = happyAgentPolicyKindOf(targets?.kind);
    if (!targets || kind === undefined) return undefined;
    if (targets.all === true) return { kind, all: true };
    const ids = textsOf(targets.ids);
    return ids.length === 0 ? undefined : { kind, ids };
}

function actorsOf(value: unknown): HappyAgentPolicyActors {
    return value === "people" || value === "agents" || value === "chief_of_staff" ? value : "any";
}

function clauseRead(clause: Record<string, unknown>): HappyAgentPolicyClause {
    return {
        teams: textsOf(clause.teams),
        users: textsOf(clause.users),
        actors: actorsOf(clause.actors),
        branches: textsOf(clause.branches),
        repos: textsOf(clause.repos),
        plugins: textsOf(clause.plugins),
        tools: textsOf(clause.tools),
        toolClasses: textsOf(clause.toolClasses),
        paths: textsOf(clause.paths),
        classes: textsOf(clause.classes),
        entities: textsOf(clause.entities),
        predicates: textsOf(clause.predicates),
        types: textsOf(clause.types),
        owner: textsOf(clause.owner),
        kinds: textsOf(clause.kinds),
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

function clauseJson(clause: HappyAgentPolicyClause): Record<string, unknown> {
    return {
        ...(clause.teams.length > 0 ? { teams: clause.teams } : {}),
        ...(clause.users.length > 0 ? { users: clause.users } : {}),
        ...(clause.actors === "any" ? {} : { actors: clause.actors }),
        ...(clause.branches.length > 0 ? { branches: clause.branches } : {}),
        ...(clause.repos.length > 0 ? { repos: clause.repos } : {}),
        ...(clause.plugins.length > 0 ? { plugins: clause.plugins } : {}),
        ...(clause.tools.length > 0 ? { tools: clause.tools } : {}),
        ...(clause.toolClasses.length > 0 ? { toolClasses: clause.toolClasses } : {}),
        ...(clause.paths.length > 0 ? { paths: clause.paths } : {}),
        ...(clause.classes.length > 0 ? { classes: clause.classes } : {}),
        ...(clause.entities.length > 0 ? { entities: clause.entities } : {}),
        ...(clause.predicates.length > 0 ? { predicates: clause.predicates } : {}),
        ...(clause.types.length > 0 ? { types: clause.types } : {}),
        ...(clause.owner.length > 0 ? { owner: clause.owner } : {}),
        ...(clause.kinds.length > 0 ? { kinds: clause.kinds } : {}),
    };
}

/** One rule as the cluster takes it: empty lists and defaults left out. */
export function happyAgentPolicyRuleJson(rule: HappyAgentPolicyRule): Record<string, unknown> {
    const { teams, users, actors, ...conditions } = clauseJson(rule);
    return {
        ...(teams === undefined ? {} : { teams }),
        ...(users === undefined ? {} : { users }),
        ...(actors === undefined ? {} : { actors }),
        ...(rule.actions.length > 0 ? { actions: rule.actions } : {}),
        ...conditions,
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
