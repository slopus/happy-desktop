import { t } from "happy-desktop-i18n";
import { useState } from "react";
import type {
    HappyAgentPolicy,
    HappyAgentPolicyDocument,
    HappyAgentPolicyStatus,
} from "happy-desktop-state";
import { Badge } from "../../Badge";
import { Box } from "../../Box";
import { CodeBlock } from "../../CodeBlock";
import { Icon } from "../../Icon";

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
 * themselves, described on its page.
 */
export interface HappyAgentPolicyNotice {
    readonly actions: readonly HappyAgentPolicyActionView[];
    readonly policies: readonly HappyAgentPolicy[];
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
    /** The policies that apply to the object. */
    readonly policies: readonly HappyAgentPolicy[];
}

/** The policies applying to one object, on that object's own page: what each is for. */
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
            <Box className="happy-agent-policies__entries">
                {props.policies.map((policy) => (
                    <HappyAgentPolicyEntry effect={policy.mode} key={policy.id} policy={policy} />
                ))}
            </Box>
        </Box>
    );
}

/** What a policy does to what it covers; null draws no mark. */
export type HappyAgentPolicyEffect = "allow" | "deny" | "on_use" | null;

/** One policy by its description, with its JSON a press away. */
export function HappyAgentPolicyEntry(props: {
    readonly policy: HappyAgentPolicy;
    readonly effect: HappyAgentPolicyEffect;
    /** A line under the description, such as that it is about someone else. */
    readonly note?: string;
}) {
    const { policy } = props;
    const note = [props.note, policy.enabled ? undefined : t().common.state.off]
        .filter(Boolean)
        .join(" · ");
    return (
        <Box
            className="happy-agent-policies__entry"
            data-happy-desktop-ui="happy-agent-policy-entry"
        >
            <Box className="happy-agent-policies__entry-head">
                <Box className="happy-agent-policies__text">
                    <span className="happy-agent-policies__description" data-whole="">
                        {policy.description}
                    </span>
                    {note === "" ? null : (
                        <span className="happy-agent-policies__meta">{note}</span>
                    )}
                </Box>
                <HappyAgentPolicyMark effect={props.effect} />
            </Box>
            {policy.document === null ? null : <HappyAgentPolicyJson document={policy.document} />}
        </Box>
    );
}

/** A policy's document, shut until the reader asks for it. */
export function HappyAgentPolicyJson(props: { readonly document: HappyAgentPolicyDocument }) {
    const [open, setOpen] = useState(false);
    const words = t().settingsAccess.policyNotice;
    return (
        <Box className="happy-agent-policies__json" data-happy-desktop-ui="happy-agent-policy-json">
            <button
                aria-expanded={open}
                className="happy-agent-policies__json-toggle"
                onClick={() => setOpen(!open)}
                type="button"
            >
                <Icon name={open ? "chevron-down" : "chevron-right"} size={12} />
                {open ? words.hideJson : words.showJson}
            </button>
            {open ? <CodeBlock lang="json" text={props.document} wrap /> : null}
        </Box>
    );
}

/** What a policy does, as the one small mark beside it. */
export function HappyAgentPolicyMark(props: { readonly effect: HappyAgentPolicyEffect }) {
    const words = t().settingsAccess.policyNotice;
    switch (props.effect) {
        case "deny":
            return <Badge label={words.deny} variant="danger" />;
        case "allow":
            return <Badge label={words.allow} variant="success" />;
        case "on_use":
            return <Badge label={words.decidedOnUse} variant="accent" />;
        case null:
            return null;
    }
}
