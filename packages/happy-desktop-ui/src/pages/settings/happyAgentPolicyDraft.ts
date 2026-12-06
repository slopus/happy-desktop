import {
    HAPPY_AGENT_POLICY_KINDS,
    type HappyAgentPolicy,
    type HappyAgentPolicyActors,
    type HappyAgentPolicyBody,
    type HappyAgentPolicyFormat,
    type HappyAgentPolicyKind,
    type HappyAgentPolicyMode,
    type HappyAgentPolicyRule,
    type HappyAgentPolicyTargets,
} from "happy-desktop-state";

/** What each kind is called in the interface, singular and plural. */
export const HAPPY_AGENT_POLICY_KIND_TEXT: Readonly<
    Record<HappyAgentPolicyKind, { readonly one: string; readonly many: string }>
> = {
    compute: { one: "Computer", many: "Computers" },
    repository: { one: "Repository", many: "Repositories" },
    vault: { one: "Vault", many: "Vaults" },
    plugin: { one: "Plugin installation", many: "Plugin installations" },
    secret: { one: "Secret", many: "Secrets" },
};

/** What each mode does, in one line under the choice. */
export const HAPPY_AGENT_POLICY_MODE_TEXT: Readonly<Record<HappyAgentPolicyMode, string>> = {
    allow: "A grant: nothing is allowed unless an allow policy grants it.",
    deny: "A refusal: whatever it covers is refused, even where an allow policy grants it.",
};

/** What each format is, in one line under the choice. */
export const HAPPY_AGENT_POLICY_FORMAT_TEXT: Readonly<Record<HappyAgentPolicyFormat, string>> = {
    rules: "Rules the server reads while answering, so it can hide an object or say what you may do with it.",
    code: "A Python program the server runs on each operation. It decides when the object is used.",
};

/**
 * One rule inside a draft, with the key its row keeps: a rule has no ID of
 * its own, and removing one must not move the fields of the rules under it.
 */
export type HappyAgentPolicyDraftRule = HappyAgentPolicyRule & { readonly key: string };

let rules = 0;

/** The key one draft rule keeps for as long as the form is open. */
function ruleKey(): string {
    rules += 1;
    return `rule-${String(rules)}`;
}

/** A rule with no condition on anything: the editor's new row. */
export function happyAgentPolicyRuleEmpty(): HappyAgentPolicyDraftRule {
    return {
        key: ruleKey(),
        teams: [],
        users: [],
        exceptTeams: [],
        exceptUsers: [],
        actors: "any",
        actions: [],
        branches: [],
        repos: [],
        plugins: [],
        tools: [],
        toolClasses: [],
        paths: [],
        message: null,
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
        mode: options.mode ?? "deny",
        format: options.format,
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
                ? policy.body.rules.map((rule) => ({ ...rule, key: ruleKey() }))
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
    const description = draft.description.trim();
    if (description.length === 0) return "Say what this policy is for.";
    if (description.length > 500) return "A description is at most 500 characters.";
    if (happyAgentPolicyDraftTargets(draft) === undefined)
        return `Pick the ${HAPPY_AGENT_POLICY_KIND_TEXT[draft.kind].many.toLowerCase()} this covers, or cover every one of them.`;
    if (!draft.allTargets && draft.targetIds.length > 64)
        return "A policy covers at most 64 objects. Cover every one of them instead.";
    if (draft.format === "code" && draft.code.trim().length === 0)
        return "Write the program this policy runs.";
    if (draft.format === "rules" && happyAgentPolicyDraftBody(draft) === undefined)
        return "The rules JSON can't be read. Fix it, or go back to the rule editor.";
    return undefined;
}

/** The rules document as the raw view shows it. */
export function happyAgentPolicyRulesJson(rules: readonly HappyAgentPolicyRule[]): string {
    return `${JSON.stringify({ rules: rules.map(ruleJson) }, null, 2)}\n`;
}

function ruleJson(rule: HappyAgentPolicyRule): Record<string, unknown> {
    return {
        ...(rule.teams.length > 0 ? { teams: rule.teams } : {}),
        ...(rule.users.length > 0 ? { users: rule.users } : {}),
        ...(rule.exceptTeams.length > 0 ? { exceptTeams: rule.exceptTeams } : {}),
        ...(rule.exceptUsers.length > 0 ? { exceptUsers: rule.exceptUsers } : {}),
        ...(rule.actors === "any" ? {} : { actors: rule.actors }),
        ...(rule.actions.length > 0 ? { actions: rule.actions } : {}),
        ...(rule.branches.length > 0 ? { branches: rule.branches } : {}),
        ...(rule.repos.length > 0 ? { repos: rule.repos } : {}),
        ...(rule.plugins.length > 0 ? { plugins: rule.plugins } : {}),
        ...(rule.tools.length > 0 ? { tools: rule.tools } : {}),
        ...(rule.toolClasses.length > 0 ? { toolClasses: rule.toolClasses } : {}),
        ...(rule.paths.length > 0 ? { paths: rule.paths } : {}),
        ...(rule.message === null ? {} : { message: rule.message }),
    };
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
    if (!Array.isArray(rules)) return { error: 'The document needs a "rules" array.' };
    const read: HappyAgentPolicyDraftRule[] = [];
    for (const entry of rules) {
        if (typeof entry !== "object" || entry === null || Array.isArray(entry))
            return { error: "Every rule is an object." };
        const rule = entry as Record<string, unknown>;
        const texts = (field: unknown, name: string): readonly string[] | string => {
            if (field === undefined) return [];
            if (!Array.isArray(field) || field.some((item: unknown) => typeof item !== "string"))
                return `"${name}" is a list of strings.`;
            return field as readonly string[];
        };
        const lists: Record<string, readonly string[]> = {};
        for (const name of [
            "teams",
            "users",
            "exceptTeams",
            "exceptUsers",
            "actions",
            "branches",
            "repos",
            "plugins",
            "tools",
            "toolClasses",
            "paths",
        ]) {
            const value = texts(rule[name], name);
            if (typeof value === "string") return { error: value };
            lists[name] = value;
        }
        const actors = rule.actors;
        if (
            actors !== undefined &&
            actors !== "any" &&
            actors !== "people" &&
            actors !== "agents" &&
            actors !== "chief_of_staff"
        )
            return { error: '"actors" is "any", "people", "agents" or "chief_of_staff".' };
        const message = rule.message;
        if (message !== undefined && typeof message !== "string")
            return { error: '"message" is a string.' };
        read.push({
            key: ruleKey(),
            teams: lists.teams ?? [],
            users: lists.users ?? [],
            exceptTeams: lists.exceptTeams ?? [],
            exceptUsers: lists.exceptUsers ?? [],
            actors: (actors as HappyAgentPolicyActors | undefined) ?? "any",
            actions: lists.actions ?? [],
            branches: lists.branches ?? [],
            repos: lists.repos ?? [],
            plugins: lists.plugins ?? [],
            tools: lists.tools ?? [],
            toolClasses: lists.toolClasses ?? [],
            paths: lists.paths ?? [],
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
): string {
    if ("all" in targets)
        return `All ${HAPPY_AGENT_POLICY_KIND_TEXT[targets.kind].many.toLowerCase()}`;
    const listed = targets.ids.slice(0, 3).map((id) => names.get(id) ?? id);
    const rest = targets.ids.length - listed.length;
    return rest > 0 ? `${listed.join(", ")} and ${String(rest)} more` : listed.join(", ");
}

/** One line saying what a rules policy says, for a row that does not show the rules. */
export function happyAgentPolicySummary(policy: HappyAgentPolicy): string {
    if (policy.body.format === "code") {
        const lines = policy.body.code.trim().split("\n").length;
        return lines === 1 ? "Python · 1 line" : `Python · ${String(lines)} lines`;
    }
    const rules = policy.body.rules;
    const actions = new Set(rules.flatMap((rule) => rule.actions));
    const named = [...actions].join(", ");
    const count = rules.length === 1 ? "1 rule" : `${String(rules.length)} rules`;
    return named === "" ? count : `${count} · ${named}`;
}

/** The kinds a new policy may be created for, in the order they are offered. */
export const HAPPY_AGENT_POLICY_KIND_OPTIONS: readonly HappyAgentPolicyKind[] =
    HAPPY_AGENT_POLICY_KINDS;
