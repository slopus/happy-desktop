import type { QuestWriteFailure } from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { createContext, useContext, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Banner, type BannerProps } from "../../Banner";
import { questNoticeRoom } from "./questNoticeRoom";

/** Where notices go that stand in somebody else's stack: `null` while that is on its way. */
const Stack = createContext<HTMLElement | null | undefined>(undefined);

/**
 * QuestNoticeStack — what went wrong or may be out of date, over the foot of
 * what it is about: neither its coming nor its going moves anything under it.
 * What it lies over leaves room for it past its end (`questNoticeRoom`), so it
 * stands there while it is empty too. Inside a `QuestNoticeFrame` notices join
 * its stack, so that none lies over another.
 */
export function QuestNoticeStack(props: { children: ReactNode }) {
    const stack = useContext(Stack);
    if (stack !== undefined) return stack && createPortal(props.children, stack);
    return <QuestNoticeColumn>{props.children}</QuestNoticeColumn>;
}

function QuestNoticeColumn(props: { children: ReactNode }) {
    return (
        <div
            className="happy-quest-notices"
            data-happy-desktop-ui="quest-notice-stack"
            ref={questNoticeRoom}
            role="status"
        >
            <div className="happy-quest-notices__list">{props.children}</div>
        </div>
    );
}

/** One stack for a whole and the part of it that is shown: what is said of the part stands first. */
export function QuestNoticeFrame(props: { notices: ReactNode; children: ReactNode }) {
    const [part, setPart] = useState<HTMLElement | null>(null);
    const [whole, setWhole] = useState<HTMLElement | null>(null);
    return (
        <>
            <QuestNoticeColumn>
                <div className="happy-quest-notices__part" ref={setPart} />
                <div className="happy-quest-notices__part" ref={setWhole} />
            </QuestNoticeColumn>
            <Stack value={whole}>{props.notices}</Stack>
            <Stack value={part}>{props.children}</Stack>
        </>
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
