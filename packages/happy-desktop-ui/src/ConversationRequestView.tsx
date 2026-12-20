import { useState, type CSSProperties } from "react";
import type { ConversationRequest, UserError } from "happy-desktop-state";
import { ApprovalCard, type ApprovalRequest, type ApprovalResolution } from "./ApprovalCard";
import {
    HappyAgentUserInputPrompt,
    type HappyAgentUserInputAnswerMap,
    type HappyAgentUserInputPromptVariant,
} from "./HappyAgentUserInputPrompt";
import { t } from "happy-desktop-i18n";

export type ConversationRequestDecision = "approve" | "deny";

export type ConversationRequestViewProps = {
    request: ConversationRequest;
    /** Answers a structured question request. */
    onAnswer?: (requestId: string, answers: HappyAgentUserInputAnswerMap) => void;
    /** Options ticked into this question so far, when the owner keeps them. */
    selection?: Readonly<Record<string, readonly string[]>>;
    /** Reports each tick to an owner that keeps the selection. */
    onSelectionChange?: (requestId: string, answers: HappyAgentUserInputAnswerMap) => void;
    /** Approves or denies a permission review. */
    onDecide?: (requestId: string, decision: ConversationRequestDecision) => void;
    /** Disables controls while a prior submission for this surface is in flight. */
    pending?: boolean;
    /** Request-scoped submission failure shown with an in-place retry. */
    error?: UserError;
    retryAnswers?: Readonly<Record<string, readonly string[]>>;
    /** Where a question is drawn; see `HappyAgentUserInputPromptVariant`. */
    variant?: HappyAgentUserInputPromptVariant;
    /** Renders the gate body expanded from the first paint (blueprint/tests). */
    defaultExpanded?: boolean;
    /** Controlled gate disclosure state for a virtualized transcript row. */
    expanded?: boolean;
    /** Reports gate disclosure changes so modeled row geometry can rebuild. */
    onExpandedChange?: (expanded: boolean) => void;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

/**
 * ConversationRequestView — renders anything a conversation is waiting on a
 * human for. Structured questions get the input prompt; a paused tool review
 * uses the shared `ApprovalCard`.
 */
export function ConversationRequestView(props: ConversationRequestViewProps) {
    const request = props.request;
    if (request.kind === "userInput") {
        const answered = request.status === "answered";
        return (
            <HappyAgentUserInputPrompt
                className={props.className}
                data-testid={props["data-testid"]}
                {...(!answered && props.error ? { error: props.error } : {})}
                {...(!answered && props.retryAnswers ? { retryAnswers: props.retryAnswers } : {})}
                {...(!answered && props.onAnswer ? { onAnswer: props.onAnswer } : {})}
                {...(!answered && props.onSelectionChange
                    ? { onSelectionChange: props.onSelectionChange }
                    : {})}
                pending={!answered && props.pending}
                request={request}
                {...(answered
                    ? { resolvedAnswers: request.answers ?? {} }
                    : props.selection
                      ? { selection: props.selection }
                      : {})}
                style={props.style}
                {...(props.variant ? { variant: props.variant } : {})}
            />
        );
    }
    return (
        <ConversationGate
            className={props.className}
            data-testid={props["data-testid"]}
            defaultExpanded={props.defaultExpanded}
            expanded={props.expanded}
            onDecide={props.onDecide}
            onExpandedChange={props.onExpandedChange}
            pending={props.pending}
            request={request}
            style={props.style}
        />
    );
}

type GateRequest = Exclude<ConversationRequest, { kind: "userInput" }>;

function ConversationGate(props: {
    request: GateRequest;
    onDecide?: (requestId: string, decision: ConversationRequestDecision) => void;
    pending?: boolean;
    defaultExpanded?: boolean;
    expanded?: boolean;
    onExpandedChange?: (expanded: boolean) => void;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}) {
    // Expansion is this card's own presentation, not product state: it must not
    // survive in a store, and collapsing one gate never affects another.
    const [ownExpanded, setOwnExpanded] = useState(props.defaultExpanded ?? false);
    const expanded = props.expanded ?? ownExpanded;
    const setExpanded = (next: boolean) => {
        if (props.expanded === undefined) setOwnExpanded(next);
        props.onExpandedChange?.(next);
    };
    const request = props.request;
    return (
        <ApprovalCard
            className={props.className}
            data-testid={props["data-testid"]}
            decisionDisabled={props.pending || props.onDecide === undefined}
            expanded={expanded}
            onExpandedChange={setExpanded}
            onResolutionChange={(resolution) => {
                if (props.pending || resolution === "pending") return;
                props.onDecide?.(request.requestId, resolution === "approved" ? "approve" : "deny");
            }}
            request={approvalRequestOf(request)}
            resolution={resolutionOf(request)}
            style={props.style}
        />
    );
}

function resolutionOf(_request: GateRequest): ApprovalResolution {
    return "pending";
}

function approvalRequestOf(request: GateRequest): ApprovalRequest {
    const words = t().conversation.requestView;
    if (request.kind === "permissionReview")
        return {
            action: request.tool.display ?? request.tool.toolName,
            agent: words.agent,
            impact: t().conversation.risk.impact({ risk: request.review.risk }),
            initials: words.initials,
            reason: request.review.reason,
            resources: [request.tool.toolName],
            title: request.review.action,
            tone: request.review.risk === "high" ? "rose" : "amber",
            typeLabel: words.permission,
        };
    return {
        action: request.tool.display ?? request.tool.toolName,
        agent: words.agent,
        impact: t().conversation.risk.impact({ risk: request.review.risk }),
        initials: words.initials,
        reason: request.review.reason,
        resources: [request.tool.toolName],
        title: request.review.action,
        tone: request.review.risk === "high" ? "rose" : "amber",
        typeLabel: words.permission,
    };
}
