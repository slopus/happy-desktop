import type { QuestWriteFailure } from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import type { ReactNode } from "react";
import { Banner, type BannerProps } from "../../Banner";

/**
 * QuestNoticeStack — what went wrong or may be out of date, over the foot of
 * what it is about: neither its coming nor its going moves anything under it.
 * It is put before what it lies over, which makes room for it by that.
 */
export function QuestNoticeStack(props: { children: ReactNode }) {
    return (
        <div
            className="happy-quest-notices"
            data-happy-desktop-ui="quest-notice-stack"
            role="status"
        >
            {props.children}
        </div>
    );
}

export function QuestNotice(
    props: Pick<BannerProps, "tone" | "action" | "onDismiss" | "children">,
) {
    const { children, ...banner } = props;
    return (
        <div className="happy-quest-notices__one">
            <Banner {...banner} icon="alert">
                {children}
            </Banner>
        </div>
    );
}

/**
 * A change of the reader's that was undone, as `undone` says, or that nobody
 * knows the outcome of. That one is not called undone, and can be sent again.
 */
export function QuestFailureNotice(props: {
    failure: QuestWriteFailure;
    undone: string;
    /** What says that it could not be confirmed, where its own words are not enough. */
    unconfirmed?: string;
    onRetry: () => void;
    onDismiss: () => void;
}) {
    const { failure, onDismiss } = props;
    if (!failure.unconfirmed)
        return (
            <QuestNotice onDismiss={onDismiss} tone="danger">
                {props.undone}
            </QuestNotice>
        );
    return (
        <QuestNotice
            {...(failure.unconfirmed.retry
                ? { action: { label: t().common.action.tryAgain, onClick: props.onRetry } }
                : {})}
            onDismiss={onDismiss}
            tone="warning"
        >
            {props.unconfirmed ?? failure.error.message}
        </QuestNotice>
    );
}
