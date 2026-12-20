import { useState } from "react";
import { escapeLayerRef } from "./escapeLayers";
import { Icon } from "./Icon";
import { Tooltip } from "./Tooltip";
import { WindowOverlay } from "./WindowOverlay";
import { t } from "happy-desktop-i18n";

/** One pinned message as its list shows it. */
export interface PinnedMessage {
    readonly messageId: string;
    /** Who wrote it. */
    readonly authorName: string;
    /** Its first 200 characters, as it was when pinned. */
    readonly text: string;
    /** When it was written, already said in the reader's words: "Today 9:41 AM". */
    readonly time: string;
}

export interface PinnedMessagesProps {
    readonly pins: readonly PinnedMessage[];
    /** Takes the reader to the message in the conversation; the list closes. */
    readonly onOpen: (messageId: string) => void;
    /** Absent where the reader may not change the pins. */
    readonly onUnpin?: (messageId: string) => void;
    /** Moves a pin right after another, or first for `null`. */
    readonly onMove?: (messageId: string, afterMessageId: string | null) => void;
}

/** How far below its button the list opens, and how close to the window's edge it may sit. */
const LIST_GAP = 6;
const VIEWPORT_MARGIN = 8;

/**
 * The header button that counts a conversation's pinned messages and opens
 * their list under it: each opens the conversation at its message, and,
 * where the reader may change them, moves up or down or is unpinned, from
 * the keyboard as well as the pointer. The list stays open through those
 * changes and closes on a choice of message, Escape or a click elsewhere.
 */
export function PinnedMessages(props: PinnedMessagesProps) {
    const [open, setOpen] = useState<{ readonly right: number; readonly top: number }>();
    const count = props.pins.length;
    const label = t().conversation.pinnedMessages.count({ count });
    const close = () => setOpen(undefined);
    return (
        <>
            <Tooltip label={label}>
                <button
                    aria-expanded={open !== undefined}
                    aria-haspopup="dialog"
                    aria-label={label}
                    className="happy-pinned-messages__button"
                    data-happy-desktop-ui="pinned-messages-button"
                    onClick={(event) => {
                        if (open !== undefined) return close();
                        const bounds = event.currentTarget.getBoundingClientRect();
                        setOpen({
                            right: Math.max(VIEWPORT_MARGIN, window.innerWidth - bounds.right),
                            top: bounds.bottom + LIST_GAP,
                        });
                    }}
                    type="button"
                >
                    <Icon name="pushpin" size={14} />
                    <span className="happy-pinned-messages__count">{count}</span>
                </button>
            </Tooltip>
            {open !== undefined ? (
                <WindowOverlay>
                    <button
                        aria-label={t().conversation.pinnedMessages.close}
                        className="happy-context-menu__backdrop"
                        data-happy-desktop-ui="pinned-messages-backdrop"
                        onClick={close}
                        ref={escapeLayerRef("menu", close)}
                        tabIndex={-1}
                        type="button"
                    />
                    <div
                        aria-label={t().conversation.pinnedMessages.label}
                        className="happy-pinned-messages__list"
                        data-happy-desktop-ui="pinned-messages"
                        role="dialog"
                        style={{ right: open.right, top: open.top }}
                    >
                        <div className="happy-pinned-messages__heading">{label}</div>
                        {count === 0 ? (
                            <div className="happy-pinned-messages__empty">
                                {t().conversation.pinnedMessages.empty}
                            </div>
                        ) : (
                            <ol className="happy-pinned-messages__items">
                                {props.pins.map((pin, index) => (
                                    <li
                                        className="happy-pinned-messages__item"
                                        data-happy-desktop-ui="pinned-message"
                                        key={pin.messageId}
                                    >
                                        <button
                                            className="happy-pinned-messages__open"
                                            data-happy-desktop-ui="pinned-message-open"
                                            onClick={() => {
                                                close();
                                                props.onOpen(pin.messageId);
                                            }}
                                            type="button"
                                        >
                                            <span className="happy-pinned-messages__meta">
                                                <span className="happy-pinned-messages__author">
                                                    {pin.authorName}
                                                </span>
                                                <span className="happy-pinned-messages__time">
                                                    {pin.time}
                                                </span>
                                            </span>
                                            <span className="happy-pinned-messages__text">
                                                {pin.text || t().conversation.pinnedMessages.noText}
                                            </span>
                                        </button>
                                        {props.onUnpin || props.onMove ? (
                                            <span className="happy-pinned-messages__actions">
                                                {props.onMove ? (
                                                    <>
                                                        <button
                                                            aria-label={
                                                                t().conversation.pinnedMessages
                                                                    .moveUp
                                                            }
                                                            className="happy-pinned-messages__action"
                                                            disabled={index === 0}
                                                            onClick={() =>
                                                                props.onMove?.(
                                                                    pin.messageId,
                                                                    index < 2
                                                                        ? null
                                                                        : props.pins[index - 2]!
                                                                              .messageId,
                                                                )
                                                            }
                                                            type="button"
                                                        >
                                                            <Icon name="chevron-up" size={12} />
                                                        </button>
                                                        <button
                                                            aria-label={
                                                                t().conversation.pinnedMessages
                                                                    .moveDown
                                                            }
                                                            className="happy-pinned-messages__action"
                                                            disabled={index === count - 1}
                                                            onClick={() =>
                                                                props.onMove?.(
                                                                    pin.messageId,
                                                                    props.pins[index + 1]!
                                                                        .messageId,
                                                                )
                                                            }
                                                            type="button"
                                                        >
                                                            <Icon name="chevron-down" size={12} />
                                                        </button>
                                                    </>
                                                ) : null}
                                                {props.onUnpin ? (
                                                    <button
                                                        aria-label={
                                                            t().conversation.pinnedMessages.unpin
                                                        }
                                                        className="happy-pinned-messages__action"
                                                        data-happy-desktop-ui="pinned-message-unpin"
                                                        onClick={() =>
                                                            props.onUnpin?.(pin.messageId)
                                                        }
                                                        type="button"
                                                    >
                                                        <Icon name="close" size={12} />
                                                    </button>
                                                ) : null}
                                            </span>
                                        ) : null}
                                    </li>
                                ))}
                            </ol>
                        )}
                    </div>
                </WindowOverlay>
            ) : null}
        </>
    );
}
