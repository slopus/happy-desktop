import { t } from "happy-desktop-i18n";
import type { HappyAgentPolicy, HappyAgentPolicyStatus } from "happy-desktop-state";
import { Badge } from "../../Badge";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { CodeBlock } from "../../CodeBlock";
import { Icon } from "../../Icon";
import { happyAgentPolicyRulesJson, happyAgentPolicyTargetsText } from "./happyAgentPolicyDraft";

/** What a policy decided about one action, as a badge says it. */
export interface HappyAgentPolicyActionView {
    /** The action's own name, such as `use`. */
    readonly action: string;
    readonly state: "allowed" | "denied" | "on_use";
    /** The policy's own words for a refusal. */
    readonly message?: string;
}

/**
 * What the policies applying to one object decided, worst first: a refusal,
 * then what is decided when the object is used, then what is allowed.
 */
export function happyAgentPolicyActionViews(
    status: HappyAgentPolicyStatus,
): readonly HappyAgentPolicyActionView[] {
    const order = { denied: 0, on_use: 1, allowed: 2 };
    return [...status.actions]
        .map(([action, decided]) => ({
            action,
            state: decided.status,
            ...(decided.status === "denied" && decided.message !== null
                ? { message: decided.message }
                : {}),
        }))
        .sort((left, right) => order[left.state] - order[right.state]);
}

/** The words one decided action wears. */
export function happyAgentPolicyActionText(view: HappyAgentPolicyActionView): string {
    const words = t().settingsAccess.policyNotice;
    switch (view.state) {
        case "denied":
            return view.message
                ? words.deniedWithMessage({ action: view.action, message: view.message })
                : words.denied({ action: view.action });
        case "on_use":
            return words.onUse({ action: view.action });
        case "allowed":
            return words.allowed({ action: view.action });
    }
}

/**
 * What the policies covering one object mean for it, as that object's own row
 * and page show it: the decided actions it wears as a mark, and the policies
 * themselves, read in full on its page.
 */
export interface HappyAgentPolicyNotice {
    readonly actions: readonly HappyAgentPolicyActionView[];
    readonly policies: readonly HappyAgentPolicy[];
    /** The names of the objects those policies target, by ID. */
    readonly names: ReadonlyMap<string, string>;
}

export interface HappyAgentPolicyBadgeProps {
    /** What each action of the object stands at; an empty list draws nothing. */
    readonly actions: readonly HappyAgentPolicyActionView[];
    /** Shows every action, rather than only what is refused or decided on use. */
    readonly all?: boolean;
}

/**
 * The policy mark one object wears in a list: what a policy refuses, and what
 * it decides only when the object is used. Nothing where a policy applies and
 * refuses nothing, unless `all` asks for every action.
 */
export function HappyAgentPolicyBadge(props: HappyAgentPolicyBadgeProps) {
    const shown = props.all
        ? props.actions
        : props.actions.filter((view) => view.state !== "allowed");
    if (shown.length === 0) return null;
    return (
        <>
            {shown.map((view) => (
                <span
                    className="happy-agent-policies__badge"
                    data-happy-desktop-ui="happy-agent-policy-badge"
                    data-state={view.state}
                    key={`${view.action}:${view.state}`}
                    title={happyAgentPolicyActionText(view)}
                >
                    <Icon name={view.state === "denied" ? "lock" : "shield"} size={12} />
                    {happyAgentPolicyActionText(view)}
                </span>
            ))}
        </>
    );
}

export interface HappyAgentPolicySectionProps {
    /** The policies that apply to the object, their own and their kind's. */
    readonly policies: readonly HappyAgentPolicy[];
    /** The names of the objects a policy targets, by ID, where they are known. */
    readonly names: ReadonlyMap<string, string>;
    /** Opens Settings › Policies at one policy; absent where the reader cannot. */
    onPolicyOpen?: (policyId: string) => void;
}

/**
 * The policies applying to one object, on that object's own page: what each
 * is for, what it covers, and the whole of its rules or its program.
 */
export function HappyAgentPolicySection(props: HappyAgentPolicySectionProps) {
    if (props.policies.length === 0) return null;
    return (
        <Box
            className="happy-agent-policies__section"
            data-happy-desktop-ui="happy-agent-policy-section"
        >
            <span className="happy-agent-policies__heading">
                {t().settingsAccess.policyNotice.applies({ count: props.policies.length })}
            </span>
            {props.policies.map((policy) => (
                <HappyAgentPolicyCard
                    key={policy.id}
                    names={props.names}
                    policy={policy}
                    {...(props.onPolicyOpen
                        ? { onOpen: () => props.onPolicyOpen?.(policy.id) }
                        : {})}
                />
            ))}
        </Box>
    );
}

/** One policy read in full: what it is for, what it covers, and how it decides. */
export function HappyAgentPolicyCard(props: {
    readonly policy: HappyAgentPolicy;
    readonly names: ReadonlyMap<string, string>;
    onOpen?: () => void;
}) {
    const words = t().settingsAccess.policyNotice;
    const policy = props.policy;
    return (
        <Box className="happy-agent-policies__card" data-happy-desktop-ui="happy-agent-policy-card">
            <Box className="happy-agent-policies__card-head">
                <span className="happy-agent-policies__description">{policy.description}</span>
                <HappyAgentPolicyTags policy={policy} />
                {props.onOpen ? (
                    <Button onClick={props.onOpen} size="small" variant="ghost">
                        {t().common.action.open}
                    </Button>
                ) : null}
            </Box>
            <span className="happy-agent-policies__meta">
                {[
                    // The card sits on one object's own page, so its kind goes without saying.
                    "all" in policy.targets
                        ? words.coversKind
                        : happyAgentPolicyTargetsText(policy.targets, props.names, []),
                    policy.enabled ? undefined : t().common.state.off,
                ]
                    .filter(Boolean)
                    .join(" · ")}
            </span>
            <CodeBlock
                lang={policy.body.format === "code" ? "python" : "json"}
                text={
                    policy.body.format === "code"
                        ? policy.body.code
                        : happyAgentPolicyRulesJson(policy.body.rules)
                }
                wrap
            />
        </Box>
    );
}

/** A policy's mode and format, as the two pills every listing shows. */
export function HappyAgentPolicyTags(props: { readonly policy: HappyAgentPolicy }) {
    const words = t().settingsAccess.policyNotice;
    const policy = props.policy;
    return (
        <span className="happy-agent-policies__tags">
            <Badge
                label={policy.mode === "deny" ? words.deny : words.allow}
                variant={policy.mode === "deny" ? "danger" : "success"}
            />
            <Badge
                label={policy.body.format === "code" ? words.code : words.rules}
                variant={policy.body.format === "code" ? "accent" : "outline"}
            />
        </span>
    );
}
