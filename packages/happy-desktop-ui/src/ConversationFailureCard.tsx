import { useState, type CSSProperties } from "react";
import type { ConversationErrorAssistance, ConversationFailure } from "happy-desktop-state";
import { Button } from "./Button";
import { CopyButton } from "./CopyButton";
import { ConversationSwitchButton } from "./ConversationSwitchButton";
import {
    conversationFailureCardLayout,
    conversationFailureCreditsSpent,
    conversationFailureDetails,
    conversationFailureDetailsText,
    conversationFailureLineAction,
    conversationFailureMessage,
    type ConversationFailureClock,
    type ConversationFailureCredit,
} from "./conversationFailureText";
import { Icon } from "./Icon";
import { useMessageListDisclosureAnchor } from "./messageListDisclosureAnchor";
import type { ConversationSwitchTarget } from "./conversationSwitchTargets";
import { Ionicon, Octicon } from "./vectorIcons/VectorIcon";
import { t } from "happy-desktop-i18n";

/** Without the owner's clock a reset time always carries its date. */
const NO_CLOCK: ConversationFailureClock = {};

/** Which of a failure card's actions its owner can carry out. */
export interface ConversationFailureActions {
    readonly onRetry?: () => void;
    readonly onNewChat?: () => void;
    readonly onSwitch?: (target: ConversationSwitchTarget) => void;
    /** Buys credit, where the team's Happy credits ran out and `credit` is `add`. */
    readonly onAddCredit?: () => void;
    /** Opens where the spending cap is raised, where `credit` is `capped`. */
    readonly onCapRaise?: () => void;
}

export interface ConversationFailureCardProps extends ConversationFailureActions {
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly style?: CSSProperties;
    readonly failure: ConversationFailure;
    /** Absent tells the time on the viewer's clock at render. */
    readonly clock?: ConversationFailureClock;
    /**
     * Whether the card still offers its actions. A failure the conversation has
     * since moved past keeps its message, and offers only Ask Chief of Staff.
     */
    readonly current: boolean;
    /** What a card whose team ran out of Happy credits offers this reader. */
    readonly credit?: ConversationFailureCredit;
    /**
     * Every account the turn can continue on, read live from the model
     * picker's own catalog and usage. Absent or empty offers no switch.
     */
    readonly switchTargets?: readonly ConversationSwitchTarget[];
    /** The picked switch target's key; the first target when absent. */
    readonly target?: string;
    readonly onTargetChange?: (key: string) => void;
    /** The switch list was opened: the moment to read every account's usage again. */
    readonly onSwitchOpen?: () => void;
    /** The moment the switch list tells its usage's age from. */
    readonly usageNow?: number;
    readonly assistance?: ConversationErrorAssistance;
    readonly onAssistanceRequest?: () => void;
    /** Seeds the switch list open, and the row drawn as hovered, for a blueprint or test. */
    readonly previewMenu?: { readonly active?: string };
    /**
     * Whether the request's details are open, for an owner that keeps it, as
     * a transcript does to size the row. The card keeps its own when absent.
     */
    readonly detailsOpen?: boolean;
    readonly onDetailsOpenChange?: (open: boolean) => void;
}

/**
 * A failed turn, written by the client from the failure's kind, as a card of
 * its own after the turn's footer. It is framed like the question card: a
 * neutral hairline that stands out from the text column while its content
 * keeps that column, and the warning icon's tint its only colour. The message
 * is on top; under it one row of small buttons — Add credit when the team's
 * credits ran out or Raise cap when its spending cap stops it, its own action, the switch split button, and Ask Chief of
 * Staff. Once acted on, the card stays in the transcript and records what was
 * done.
 */
export function ConversationFailureCard(props: ConversationFailureCardProps) {
    const clock = props.clock ?? NO_CLOCK;
    const layout = conversationFailureCardLayout(props.failure, {
        current: props.current,
        actions: {
            retry: props.onRetry !== undefined,
            newChat: props.onNewChat !== undefined,
            switch: props.onSwitch !== undefined,
        },
        ...(props.credit ? { credit: props.credit } : {}),
        ...(props.switchTargets ? { targets: props.switchTargets } : {}),
        ...(props.assistance ? { assistance: props.assistance } : {}),
    });
    const lineAction = conversationFailureLineAction(props.failure);
    const details = conversationFailureDetails(props.failure);
    const [ownDetailsOpen, setOwnDetailsOpen] = useState(false);
    const disclosureAnchor = useMessageListDisclosureAnchor();
    const detailsOpen = props.detailsOpen ?? ownDetailsOpen;
    return (
        <div
            className={[
                "happy-conversation-error-card happy-conversation-failure-card",
                props.className,
            ]
                .filter(Boolean)
                .join(" ")}
            data-happy-desktop-ui="conversation-error-card"
            data-credit={
                conversationFailureCreditsSpent(props.failure) && layout.resolution === undefined
                    ? props.credit
                    : undefined
            }
            data-kind={props.failure.kind}
            data-testid={props["data-testid"]}
            data-tone="warning"
            role="alert"
            style={props.style}
        >
            <div
                className="happy-conversation-failure-card__body"
                data-happy-desktop-ui="conversation-failure-body"
                data-resolved={layout.resolution !== undefined ? "" : undefined}
            >
                <div
                    className="happy-conversation-error-card__bubble"
                    data-happy-desktop-ui="conversation-error-bubble"
                >
                    <span
                        aria-hidden="true"
                        className="happy-conversation-error-card__icon"
                        data-happy-desktop-ui="conversation-error-icon"
                    >
                        <Octicon
                            name={layout.lineActionPrimary ? "check-circle-fill" : "alert-fill"}
                            size={14}
                        />
                    </span>
                    <div
                        className="happy-conversation-failure-card__content"
                        data-happy-desktop-ui="conversation-error-content"
                    >
                        <span
                            className="happy-conversation-failure-card__message"
                            data-happy-desktop-ui="conversation-error-reason"
                        >
                            {conversationFailureMessage(props.failure, clock, {
                                ...(props.credit ? { credit: props.credit } : {}),
                                retry: props.onRetry !== undefined,
                            }).map((segment, index) =>
                                segment.kind === "text" ? (
                                    segment.text
                                ) : (
                                    <span
                                        className="happy-conversation-failure-card__code"
                                        data-happy-desktop-ui="conversation-failure-code"
                                        key={`code:${String(index)}`}
                                    >
                                        <code className="happy-conversation-failure-card__code-text">
                                            {segment.text}
                                        </code>
                                        <CopyButton
                                            className="happy-conversation-failure-card__copy"
                                            label={t().conversation.failureCard.copyNamed({
                                                text: segment.text,
                                            })}
                                            text={segment.text}
                                        />
                                    </span>
                                ),
                            )}
                        </span>
                        {layout.assistance?.detail ? (
                            <span className="happy-conversation-failure-card__detail">
                                {layout.assistance.detail}
                            </span>
                        ) : null}
                        {details ? (
                            <div
                                className="happy-conversation-failure-card__request"
                                data-happy-desktop-ui="conversation-failure-request"
                                data-open={detailsOpen ? "" : undefined}
                            >
                                <div className="happy-conversation-failure-card__request-bar">
                                    <button
                                        aria-expanded={detailsOpen}
                                        className="happy-conversation-failure-card__request-toggle"
                                        onClick={(event) => {
                                            disclosureAnchor?.(event.currentTarget);
                                            if (props.detailsOpen === undefined)
                                                setOwnDetailsOpen(!detailsOpen);
                                            props.onDetailsOpenChange?.(!detailsOpen);
                                        }}
                                        type="button"
                                    >
                                        <span>{t().conversation.failureCard.details}</span>
                                        <Icon
                                            name={detailsOpen ? "chevron-down" : "chevron-right"}
                                            size={12}
                                        />
                                    </button>
                                    {detailsOpen ? (
                                        <CopyButton
                                            caption={t().conversation.failureCard.copy}
                                            className="happy-conversation-failure-card__request-copy"
                                            copiedCaption={t().conversation.failureCard.copied}
                                            label={t().conversation.failureCard.copyDetails}
                                            text={conversationFailureDetailsText(details)}
                                        />
                                    ) : null}
                                </div>
                                {detailsOpen ? (
                                    <dl
                                        className="happy-conversation-failure-card__request-list"
                                        data-happy-desktop-ui="conversation-failure-request-list"
                                    >
                                        {details.map((detail) => (
                                            <div
                                                className="happy-conversation-failure-card__request-row"
                                                key={detail.label}
                                            >
                                                <dt className="happy-conversation-failure-card__request-label">
                                                    {detail.label}
                                                </dt>
                                                <dd className="happy-conversation-failure-card__request-value">
                                                    {detail.value}
                                                </dd>
                                            </div>
                                        ))}
                                    </dl>
                                ) : null}
                            </div>
                        ) : null}
                    </div>
                </div>
                {layout.lineAction ||
                layout.switchTargets ||
                layout.addCredit ||
                layout.raiseCap ||
                layout.assistance ? (
                    <div
                        className="happy-conversation-failure-card__actions"
                        data-happy-desktop-ui="conversation-failure-actions"
                        data-held={layout.held ? "" : undefined}
                    >
                        {layout.addCredit ? (
                            <Button
                                className="happy-conversation-failure-card__main-action"
                                onClick={props.onAddCredit}
                                size="small"
                                variant="primary"
                            >
                                {layout.addCredit.label}
                            </Button>
                        ) : null}
                        {layout.raiseCap ? (
                            <Button
                                className="happy-conversation-failure-card__main-action"
                                onClick={props.onCapRaise}
                                size="small"
                                variant="primary"
                            >
                                {layout.raiseCap.label}
                            </Button>
                        ) : null}
                        {layout.lineAction ? (
                            <Button
                                className={
                                    layout.lineActionPrimary
                                        ? "happy-conversation-failure-card__line-action happy-conversation-failure-card__main-action"
                                        : "happy-conversation-failure-card__line-action"
                                }
                                onClick={lineAction === "retry" ? props.onRetry : props.onNewChat}
                                size="small"
                                variant={layout.lineActionPrimary ? "primary" : "secondary"}
                            >
                                {layout.lineAction.label}
                            </Button>
                        ) : null}
                        {layout.switchTargets ? (
                            <ConversationSwitchButton
                                {...(props.previewMenu
                                    ? {
                                          defaultOpen: true,
                                          ...(props.previewMenu.active === undefined
                                              ? {}
                                              : {
                                                    previewActive: props.previewMenu.active,
                                                }),
                                      }
                                    : {})}
                                onOpen={props.onSwitchOpen}
                                onSwitch={props.onSwitch}
                                onTargetChange={props.onTargetChange}
                                target={props.target}
                                targets={layout.switchTargets}
                                usageNow={props.usageNow}
                            />
                        ) : null}
                        {layout.assistance ? (
                            <Button
                                className="happy-conversation-failure-card__ask"
                                disabled={layout.assistance.disabled || !props.onAssistanceRequest}
                                onClick={props.onAssistanceRequest}
                                size="small"
                                variant="ghost"
                            >
                                {layout.assistance.label}
                            </Button>
                        ) : null}
                    </div>
                ) : null}
                {layout.resolution !== undefined ? (
                    <span
                        className="happy-conversation-failure-card__resolution"
                        data-happy-desktop-ui="conversation-failure-resolution"
                    >
                        <span
                            aria-hidden="true"
                            className="happy-conversation-failure-card__resolution-icon"
                        >
                            {props.failure.resolution?.action === "switched" ? (
                                <Octicon name="arrow-switch" size={14} />
                            ) : (
                                <Ionicon name="refresh-outline" size={14} />
                            )}
                        </span>
                        <span className="happy-conversation-failure-card__resolution-text">
                            {layout.resolution}
                        </span>
                    </span>
                ) : null}
            </div>
        </div>
    );
}
