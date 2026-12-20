import {
    happyAgentPolicyConditionIs,
    happyAgentPolicyKindAllowOnly,
    happyAgentPolicyKindRulesOnly,
    type HappyAgentPolicy,
    happyAgentPolicyRuleJson,
    type HappyAgentPolicyActors,
    type HappyAgentPolicyBody,
    type HappyAgentPolicyClause,
    type HappyAgentPolicyFormat,
    type HappyAgentPolicyKind,
    type HappyAgentPolicyKindInfo,
    type HappyAgentPolicyMode,
    type HappyAgentPolicyRule,
    type HappyAgentPolicyTargets,
} from "happy-desktop-state";
import { t } from "happy-desktop-i18n";

/** What a kind is called, as the server names it; a kind it does not list wears its own name. */
export function happyAgentPolicyKindLabel(
    kinds: readonly HappyAgentPolicyKindInfo[],
    kind: HappyAgentPolicyKind,
): string {
    return kinds.find((info) => info.kind === kind)?.label ?? kind;
}

/**
 * What a draft becomes on taking a kind: a kind of one object always covers
 * all of it, a kind written as rules alone takes the rules format, and one
 * that only grants takes allow.
 */
export function happyAgentPolicyDraftKindChange(
    draft: HappyAgentPolicyDraft,
    kind: HappyAgentPolicyKindInfo,
): HappyAgentPolicyDraft {
    return {
        ...draft,
        kind: kind.kind,
        targetIds: [],
        ...(kind.onlyId === null ? {} : { allTargets: true }),
        ...(happyAgentPolicyKindRulesOnly(kind.kind) ? { format: "rules" as const } : {}),
        ...(happyAgentPolicyKindAllowOnly(kind.kind) ? { mode: "allow" as const } : {}),
    };
}

/** What each mode does, in one line under the choice, read in the window's language. */
export const HAPPY_AGENT_POLICY_MODE_TEXT: Readonly<Record<HappyAgentPolicyMode, string>> = {
    get allow() {
        return t().settingsAccess.policyDraft.modeAllow;
    },
    get deny() {
        return t().settingsAccess.policyDraft.modeDeny;
    },
};

/** What each format is, in one line under the choice, read in the window's language. */
export const HAPPY_AGENT_POLICY_FORMAT_TEXT: Readonly<Record<HappyAgentPolicyFormat, string>> = {
    get rules() {
        return t().settingsAccess.policyDraft.formatRules;
    },
    get code() {
        return t().settingsAccess.policyDraft.formatCode;
    },
};

/** One `not` clause inside a draft rule, with the key its row keeps. */
export type HappyAgentPolicyDraftClause = HappyAgentPolicyClause & { readonly key: string };

/**
 * One rule inside a draft, with the key its row keeps: a rule has no ID of
 * its own, and removing one must not move the fields of the rules under it.
 */
export type HappyAgentPolicyDraftRule = Omit<HappyAgentPolicyRule, "not"> & {
    readonly key: string;
    readonly not: readonly HappyAgentPolicyDraftClause[];
};

let rows = 0;

/** The key one draft rule or clause keeps for as long as the form is open. */
function rowKey(): string {
    rows += 1;
    return `row-${String(rows)}`;
}

/** A clause naming nothing yet: the editor's new exception. */
export function happyAgentPolicyClauseEmpty(): HappyAgentPolicyDraftClause {
    return {
        key: rowKey(),
        teams: [],
        users: [],
        actors: "any",
        conditions: new Map(),
    };
}

/** A rule with no condition on anything: the editor's new row. */
export function happyAgentPolicyRuleEmpty(): HappyAgentPolicyDraftRule {
    return {
        ...happyAgentPolicyClauseEmpty(),
        actions: [],
        not: [],
        message: null,
    };
}

function draftRuleOf(rule: HappyAgentPolicyRule): HappyAgentPolicyDraftRule {
    return {
        ...rule,
        key: rowKey(),
        not: rule.not.map((clause) => ({ ...clause, key: rowKey() })),
    };
}

/**
 * A policy being written, as its form holds it. `json` is the raw rules view
 * while that view is open, so text that does not parse stays exactly as typed.
 */
export interface HappyAgentPolicyDraft {
    readonly kind: HappyAgentPolicyKind;
    readonly mode: HappyAgentPolicyMode;
    /** Fixed once the policy exists; the editor shows it and does not change it. */
    readonly format: HappyAgentPolicyFormat;
    readonly description: string;
    /** Covers every object of the kind, those added later too. */
    readonly allTargets: boolean;
    readonly targetIds: readonly string[];
    readonly code: string;
    readonly rules: readonly HappyAgentPolicyDraftRule[];
    readonly json: string | null;
}

/** A new policy of one kind, with one empty rule to fill in. */
export function happyAgentPolicyDraftCreate(options: {
    readonly kind: HappyAgentPolicyKind;
    readonly format: HappyAgentPolicyFormat;
    readonly mode?: HappyAgentPolicyMode;
    /** The one object a policy created from that object's own page covers. */
    readonly targetIds?: readonly string[];
    readonly code?: string;
}): HappyAgentPolicyDraft {
    return {
        kind: options.kind,
        mode: happyAgentPolicyKindAllowOnly(options.kind) ? "allow" : (options.mode ?? "deny"),
        format: happyAgentPolicyKindRulesOnly(options.kind) ? "rules" : options.format,
        description: "",
        allTargets: (options.targetIds ?? []).length === 0,
        targetIds: options.targetIds ?? [],
        code: options.code ?? "",
        rules: [happyAgentPolicyRuleEmpty()],
        json: null,
    };
}

/** An existing policy opened for editing. */
export function happyAgentPolicyDraftOf(policy: HappyAgentPolicy): HappyAgentPolicyDraft {
    const targets = policy.targets;
    return {
        kind: targets.kind,
        mode: policy.mode,
        format: policy.body.format,
        description: policy.description,
        allTargets: "all" in targets,
        targetIds: "all" in targets ? [] : targets.ids,
        code: policy.body.format === "code" ? policy.body.code : "",
        rules:
            policy.body.format === "rules"
                ? policy.body.rules.map(draftRuleOf)
                : [happyAgentPolicyRuleEmpty()],
        json: null,
    };
}

/** The objects a draft covers, or nothing while it names none. */
export function happyAgentPolicyDraftTargets(
    draft: HappyAgentPolicyDraft,
): HappyAgentPolicyTargets | undefined {
    if (draft.allTargets) return { kind: draft.kind, all: true };
    return draft.targetIds.length === 0
        ? undefined
        : { kind: draft.kind, ids: [...draft.targetIds] };
}

/**
 * The decision a draft would save, or nothing while the open raw rules view
 * does not parse. The server checks the rules themselves and the code.
 */
export function happyAgentPolicyDraftBody(
    draft: HappyAgentPolicyDraft,
): HappyAgentPolicyBody | undefined {
    if (draft.format === "code") return { format: "code", code: draft.code };
    if (draft.json === null) return { format: "rules", rules: draft.rules };
    const parsed = happyAgentPolicyRulesParse(draft.json);
    return "rules" in parsed ? { format: "rules", rules: parsed.rules } : undefined;
}

/** Why a draft cannot be saved yet, in the words the form shows; nothing when it can. */
export function happyAgentPolicyDraftRefusal(draft: HappyAgentPolicyDraft): string | undefined {
    const words = t().settingsAccess.policyDraft;
    const description = draft.description.trim();
    if (description.length === 0) return words.refusalNoDescription;
    if (description.length > 500) return words.refusalDescriptionLong({ max: 500 });
    if (happyAgentPolicyDraftTargets(draft) === undefined) return words.refusalNoTargets;
    if (!draft.allTargets && draft.targetIds.length > 64)
        return words.refusalTooManyTargets({ max: 64 });
    if (draft.format === "code" && happyAgentPolicyKindRulesOnly(draft.kind))
        return words.refusalRulesOnly;
    if (draft.mode === "deny" && happyAgentPolicyKindAllowOnly(draft.kind))
        return words.refusalAllowOnly;
    if (draft.format === "code" && draft.code.trim().length === 0) return words.refusalNoCode;
    if (draft.format === "rules" && happyAgentPolicyDraftBody(draft) === undefined)
        return words.refusalBadJson;
    return undefined;
}

/** The rules document as the raw view shows it. */
export function happyAgentPolicyRulesJson(rules: readonly HappyAgentPolicyRule[]): string {
    return `${JSON.stringify({ rules: rules.map(happyAgentPolicyRuleJson) }, null, 2)}\n`;
}

const ACTORS: readonly HappyAgentPolicyActors[] = ["any", "people", "agents", "chief_of_staff"];

/** A rule's or clause's who-and-where fields from raw JSON, or why they cannot be read. */
function clauseParse(
    entry: Record<string, unknown>,
    at: string,
): HappyAgentPolicyClause | { readonly error: string } {
    const words = t().settingsAccess.policyDraft;
    const lists = new Map<string, readonly string[]>();
    for (const [name, field] of Object.entries(entry)) {
        if (name !== "teams" && name !== "users" && !happyAgentPolicyConditionIs(name)) continue;
        if (!Array.isArray(field) || field.some((item: unknown) => typeof item !== "string"))
            return { error: `${at}${words.jsonFieldStrings({ name })}` };
        lists.set(name, field as readonly string[]);
    }
    const actors = entry.actors ?? "any";
    const actor = ACTORS.find((known) => known === actors);
    if (actor === undefined) return { error: `${at}${words.jsonActors}` };
    const teams = lists.get("teams") ?? [];
    const users = lists.get("users") ?? [];
    lists.delete("teams");
    lists.delete("users");
    return { teams, users, actors: actor, conditions: lists };
}

function objectOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

/** The rules a raw document holds, or why it cannot be read. */
export function happyAgentPolicyRulesParse(
    text: string,
): { readonly rules: readonly HappyAgentPolicyDraftRule[] } | { readonly error: string } {
    let parsed: unknown;
    try {
        parsed = JSON.parse(text);
    } catch (error) {
        return { error: error instanceof Error ? error.message : String(error) };
    }
    const document = typeof parsed === "object" && parsed !== null ? parsed : undefined;
    const rules = (document as { readonly rules?: unknown } | undefined)?.rules;
    const words = t().settingsAccess.policyDraft;
    if (!Array.isArray(rules)) return { error: words.jsonNeedsRules };
    const read: HappyAgentPolicyDraftRule[] = [];
    for (const entry of rules) {
        const rule = objectOf(entry);
        if (rule === undefined) return { error: words.jsonRuleObject };
        const who = clauseParse(rule, "");
        if ("error" in who) return who;
        const actions = rule.actions ?? [];
        if (!Array.isArray(actions) || actions.some((item: unknown) => typeof item !== "string"))
            return { error: words.jsonFieldStrings({ name: "actions" }) };
        const not = rule.not ?? [];
        if (!Array.isArray(not)) return { error: words.jsonNotClauses };
        const clauses: HappyAgentPolicyDraftClause[] = [];
        for (const item of not) {
            const clause = objectOf(item);
            if (clause === undefined) return { error: words.jsonClauseObject };
            const parsed = clauseParse(clause, '"not": ');
            if ("error" in parsed) return parsed;
            clauses.push({ ...parsed, key: rowKey() });
        }
        const message = rule.message;
        if (message !== undefined && typeof message !== "string")
            return { error: words.jsonMessageString };
        read.push({
            ...who,
            key: rowKey(),
            actions: actions as readonly string[],
            not: clauses,
            message: typeof message === "string" ? message : null,
        });
    }
    return { rules: read };
}

/** The patterns a comma-separated field holds, in the order they were typed. */
export function happyAgentPolicyPatterns(text: string): readonly string[] {
    return text
        .split(",")
        .map((pattern) => pattern.trim())
        .filter((pattern) => pattern.length > 0);
}

/** Which objects a policy covers, named where their names are known. */
export function happyAgentPolicyTargetsText(
    targets: HappyAgentPolicyTargets,
    names: ReadonlyMap<string, string>,
    kinds: readonly HappyAgentPolicyKindInfo[],
): string {
    const words = t().settingsAccess;
    if ("all" in targets)
        return words.policyDraft.targetsAll({
            kind: happyAgentPolicyKindLabel(kinds, targets.kind).toLowerCase(),
        });
    const listed = targets.ids.slice(0, 3).map((id) => names.get(id) ?? id);
    const rest = targets.ids.length - listed.length;
    const joined = listed.join(words.list.separator);
    return rest > 0 ? words.list.andMore({ names: joined, count: rest }) : joined;
}

/** One line saying what a rules policy says, for a row that does not show the rules. */
export function happyAgentPolicySummary(policy: HappyAgentPolicy): string {
    const words = t().settingsAccess.policyDraft;
    if (policy.body.format === "code") {
        const lines = policy.body.code.trim().split("\n").length;
        return words.summaryPython({ count: lines });
    }
    const rules = policy.body.rules;
    const actions = new Set(rules.flatMap((rule) => rule.actions));
    const named = [...actions].join(", ");
    const count = words.summaryRules({ count: rules.length });
    return named === "" ? count : `${count} · ${named}`;
}
