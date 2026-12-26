import { useState } from "react";
import type {
    HappyAgentPolicyApplicable,
    HappyAgentPolicyCheck,
    HappyAgentPolicyOutcome,
} from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Icon } from "../../Icon";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { Spinner } from "../../Spinner";
import { TextField } from "../../TextField";
import { HappyAgentPolicyEntry } from "./HappyAgentPolicyNotices";

export interface HappyAgentPolicyCheckDialogProps {
    readonly check: HappyAgentPolicyCheck;
    /** Asks about one tool, or about the whole installation with null. */
    onToolSelect: (tool: string | null) => void;
    onClose: () => void;
}

/**
 * Which policies apply to one plugin installation and to each of its tools.
 * Everything in it is the server's answer. The tools lead, then the policies
 * that apply to the installation; for one tool, what calling it comes to for
 * the reader leads, then the policies that can cover it.
 */
export function HappyAgentPolicyCheckDialog(props: HappyAgentPolicyCheckDialogProps) {
    const { check } = props;
    const [query, setQuery] = useState("");
    const words = t().settingsAccess.policyCheck;
    const needle = query.trim().toLowerCase();
    const tools = check.tools.filter((tool) => tool.name.toLowerCase().includes(needle));
    const toolClass = check.tools.find((tool) => tool.name === check.tool)?.toolClass;
    return (
        <ModalOverlay onDismiss={props.onClose}>
            <Modal
                description={check.name}
                icon="shield"
                {...(check.tool === null ? {} : { onBack: () => props.onToolSelect(null) })}
                onClose={props.onClose}
                size="sheet"
                subheader={
                    <Box className="happy-agent-policies__check-head">
                        {check.tool === null ? (
                            <TextField
                                aria-label={words.search}
                                autoFocus
                                fullWidth
                                leadingIcon="search"
                                onValueChange={setQuery}
                                placeholder={words.search}
                                size="small"
                                type="search"
                                value={query}
                            />
                        ) : (
                            <>
                                <code className="happy-agent-policies__tool-name">
                                    {check.tool}
                                </code>
                                <span className="happy-agent-policies__state">{toolClass}</span>
                            </>
                        )}
                    </Box>
                }
                title={t().settingsAccess.policies.title}
            >
                <Box
                    className="happy-agent-policies__form"
                    data-happy-desktop-ui="happy-agent-policy-check"
                >
                    {check.answer.phase === "reading" ? (
                        <Box className="happy-agent-settings__pending">
                            <Spinner size={16} />
                            <span>{t().settingsAccess.policies.reading}</span>
                        </Box>
                    ) : check.answer.phase === "refused" ? (
                        <Banner tone="danger" title={t().settingsAccess.policies.unavailable}>
                            {check.answer.message}
                        </Banner>
                    ) : (
                        <>
                            {check.answer.phase === "unlisted" ? (
                                <Banner tone="warning" title={words.unlisted}>
                                    {words.unlistedNote}
                                </Banner>
                            ) : check.tool === null ? (
                                <Box className="happy-agent-policies__field">
                                    <span className="happy-agent-policies__heading">
                                        {words.tools}
                                    </span>
                                    {tools.length === 0 ? (
                                        <span className="happy-agent-policies__meta">
                                            {check.tools.length === 0
                                                ? words.noTools
                                                : words.noMatch}
                                        </span>
                                    ) : (
                                        <Box className="happy-agent-policies__entries">
                                            {tools.map((tool) => (
                                                <button
                                                    className="happy-agent-policies__tool"
                                                    data-happy-desktop-ui="happy-agent-policy-tool"
                                                    key={tool.name}
                                                    onClick={() => props.onToolSelect(tool.name)}
                                                    type="button"
                                                >
                                                    <code className="happy-agent-policies__tool-name">
                                                        {tool.name}
                                                    </code>
                                                    <span className="happy-agent-policies__state">
                                                        {tool.toolClass}
                                                    </span>
                                                    <Icon name="chevron-right" size={14} />
                                                </button>
                                            ))}
                                        </Box>
                                    )}
                                </Box>
                            ) : (
                                <Box className="happy-agent-policies__entries">
                                    {check.answer.outcomes.map((outcome) => (
                                        <OutcomeRow key={outcome.id} outcome={outcome} />
                                    ))}
                                </Box>
                            )}
                            {/* Always last: the tools, or what calling one comes to, lead. */}
                            <ApplicablePolicies policies={check.answer.policies} />
                        </>
                    )}
                </Box>
            </Modal>
        </ModalOverlay>
    );
}

/** The policies that can cover what was asked about, each by its description. */
function ApplicablePolicies(props: { readonly policies: readonly HappyAgentPolicyApplicable[] }) {
    const words = t().settingsAccess.policyCheck;
    return (
        <Box
            className="happy-agent-policies__field"
            data-happy-desktop-ui="happy-agent-policy-applicable"
        >
            <span className="happy-agent-policies__heading">
                {props.policies.length === 0
                    ? words.noPolicies
                    : t().settingsAccess.policyNotice.applies({ count: props.policies.length })}
            </span>
            <Box className="happy-agent-policies__entries">
                {props.policies.map((applicable) => (
                    <HappyAgentPolicyEntry
                        effect={applicable.effect}
                        key={applicable.policy.id}
                        {...(applicable.appliesToYou ? {} : { note: words.notYours })}
                        policy={applicable.policy}
                    />
                ))}
            </Box>
        </Box>
    );
}

/** What the policies say of one caller: never that the tool itself works. */
function OutcomeRow(props: { readonly outcome: HappyAgentPolicyOutcome }) {
    const { label, decided } = props.outcome;
    const words = t().settingsAccess.policyCheck;
    return (
        <Box
            className="happy-agent-policies__outcome"
            data-happy-desktop-ui="happy-agent-policy-outcome"
            data-state={decided.status}
        >
            <Box className="happy-agent-policies__text">
                <span className="happy-agent-policies__description" data-whole="">
                    {label}
                </span>
                {decided.status === "denied" && decided.message !== null ? (
                    <span className="happy-agent-policies__meta" data-whole="">
                        {decided.message}
                    </span>
                ) : null}
            </Box>
            <span className="happy-agent-policies__badge" data-state={decided.status}>
                <Icon
                    name={
                        decided.status === "denied"
                            ? "lock"
                            : decided.status === "allowed"
                              ? "check"
                              : "shield"
                    }
                    size={12}
                />
                {decided.status === "denied"
                    ? words.denied
                    : decided.status === "allowed"
                      ? words.allowed
                      : t().settingsAccess.policyNotice.decidedOnUse}
            </span>
        </Box>
    );
}
