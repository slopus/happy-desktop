import { useRef, useState, type KeyboardEvent } from "react";
import { escapeLayerRef } from "./escapeLayers";
import { Icon } from "./Icon";
import { Tooltip } from "./Tooltip";
import { WindowOverlay } from "./WindowOverlay";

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
 * Opened, it takes the focus and Tab stays in it; closed, the focus goes back
 * to the button.
 */
export function PinnedMessages(props: PinnedMessagesProps) {
    const [open, setOpen] = useState<{ readonly right: number; readonly top: number }>();
    const count = props.pins.length;
    const label = `${String(count)} pinned ${count === 1 ? "message" : "messages"}`;
    const trigger = useRef<HTMLButtonElement | null>(null);
    /* Set by a person opening the list, so their focus moves into it once it
       is drawn. */
    const focusOnOpen = useRef(false);
    const close = () => {
        setOpen(undefined);
        trigger.current?.focus({ preventScroll: true });
    };
    const controls = (list: HTMLElement): HTMLElement[] => [
        ...list.querySelectorAll<HTMLElement>("button:not(:disabled)"),
    ];
    const keyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key !== "Tab") return;
        const all = controls(event.currentTarget);
        const first = all[0];
        const last = all.at(-1);
        event.preventDefault();
        if (first === undefined || last === undefined) return;
        const at = all.indexOf(document.activeElement as HTMLElement);
        if (event.shiftKey) (at <= 0 ? last : all[at - 1]!).focus();
        else (at === -1 || at === all.length - 1 ? first : all[at + 1]!).focus();
    };
    /**
     * A move that takes a pin to the end its arrow points to disables that
     * arrow, so the focus goes over to the other one first.
     */
    const move = (
        arrow: HTMLElement,
        edge: boolean,
        messageId: string,
        afterMessageId: string | null,
    ) => {
        if (edge)
            ((arrow.previousElementSibling ?? arrow.nextElementSibling) as HTMLElement).focus();
        props.onMove?.(messageId, afterMessageId);
    };
    /** Before a pin's row goes, the focus moves to the row that takes its place. */
    const unpin = (item: HTMLElement | null, messageId: string) => {
        const row = item?.closest("li");
        const next = (
            row?.nextElementSibling ?? row?.previousElementSibling
        )?.querySelector<HTMLElement>('[data-happy-desktop-ui="pinned-message-unpin"]');
        next?.focus();
        props.onUnpin?.(messageId);
    };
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
                        focusOnOpen.current = true;
                        const bounds = event.currentTarget.getBoundingClientRect();
                        setOpen({
                            right: Math.max(VIEWPORT_MARGIN, window.innerWidth - bounds.right),
                            top: bounds.bottom + LIST_GAP,
                        });
                    }}
                    ref={trigger}
                    type="button"
                >
                    <Icon name="pushpin" size={14} />
                    <span className="happy-pinned-messages__count">{count}</span>
                </button>
            </Tooltip>
            {open !== undefined ? (
                <WindowOverlay>
                    <button
                        aria-label="Close pinned messages"
                        className="happy-context-menu__backdrop"
                        data-happy-desktop-ui="pinned-messages-backdrop"
                        onClick={close}
                        ref={escapeLayerRef("menu", close)}
                        tabIndex={-1}
                        type="button"
                    />
                    <div
                        aria-label="Pinned messages"
                        className="happy-pinned-messages__list"
                        data-happy-desktop-ui="pinned-messages"
                        onKeyDown={keyDown}
                        ref={(node) => {
                            if (!node || !focusOnOpen.current) return;
                            focusOnOpen.current = false;
                            (controls(node)[0] ?? node).focus({ preventScroll: true });
                        }}
                        role="dialog"
                        style={{ right: open.right, top: open.top }}
                        tabIndex={-1}
                    >
                        <div className="happy-pinned-messages__heading">{label}</div>
                        {count === 0 ? (
                            <div className="happy-pinned-messages__empty">
                                Nothing is pinned here yet. Pin a message from its menu.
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
                                                {pin.text || "No text"}
                                            </span>
                                        </button>
                                        {props.onUnpin || props.onMove ? (
                                            <span className="happy-pinned-messages__actions">
                                                {props.onMove ? (
                                                    <>
                                                        <button
                                                            aria-label="Move up"
                                                            className="happy-pinned-messages__action"
                                                            disabled={index === 0}
                                                            onClick={(event) =>
                                                                move(
                                                                    event.currentTarget,
                                                                    index === 1,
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
                                                            aria-label="Move down"
                                                            className="happy-pinned-messages__action"
                                                            disabled={index === count - 1}
                                                            onClick={(event) =>
                                                                move(
                                                                    event.currentTarget,
                                                                    index === count - 2,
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
                                                        aria-label="Unpin"
                                                        className="happy-pinned-messages__action"
                                                        data-happy-desktop-ui="pinned-message-unpin"
                                                        onClick={(event) =>
                                                            unpin(
                                                                event.currentTarget,
                                                                pin.messageId,
                                                            )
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
