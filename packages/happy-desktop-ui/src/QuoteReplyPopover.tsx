import { useRef } from "react";
import { Button } from "./Button";
import { escapeLayerRegister } from "./escapeLayers";
import {
    quoteOverlayPlace,
    type QuoteAnchor,
    type QuoteOverlaySide,
} from "./quoteOverlayPlacement";
import { Octicon } from "./vectorIcons/VectorIcon";
import { WindowOverlay } from "./WindowOverlay";
import { t } from "happy-desktop-i18n";

export type QuoteReplyPopoverProps = {
    /** The passage, or the quote row, the popover opens beside, in viewport pixels. */
    anchor: QuoteAnchor;
    /** The side it prefers; it takes the other one when it does not fit there. */
    side: QuoteOverlaySide;
    /**
     * `add` replies to a passage still highlighted beside it, so the passage is
     * not repeated. `edit` revises a quote already waiting in the draft, read
     * from wherever the reader has since scrolled to, so it shows the passage.
     */
    mode: "add" | "edit";
    /** The quoted passage, shown in `edit` mode. */
    excerpt?: string;
    /** The reply the editor opens holding. */
    initialComment?: string;
    /** One line under the field, such as why the draft takes no quote now. */
    notice?: string;
    /** Told the reply field, so its owner can hand the caret back to it. */
    fieldRef?: (field: HTMLTextAreaElement | null) => void;
    "data-testid"?: string;
    /** Called with the reply as typed; empty keeps the quote without one. */
    onSubmit: (comment: string) => void;
    /** Closed without a change, by Escape or Cancel. */
    onCancel: () => void;
    /** A press elsewhere while nothing has been typed; `onCancel` without it. */
    onOutside?: () => void;
    /** Removes the quote; offered in `edit` mode. */
    onDelete?: () => void;
    /** Scrolls the transcript to the quoted passage, offered while it is out of view. */
    onReveal?: () => void;
    /** Which way the passage is, for `onReveal`'s arrow. */
    revealSide?: "above" | "below";
    /** Whether the reply differs from what it opened with, as the reader types. */
    onDirtyChange?: (dirty: boolean) => void;
};

/**
 * The compact editor for the reply to one quoted passage. It floats beside its
 * anchor on the window's overlay lane, grows with what is typed up to about
 * seven lines and then scrolls, and keeps its submit control on the last line.
 * Enter submits, Shift+Enter starts a new line, Escape and a press elsewhere
 * close it — a press elsewhere only while nothing has been typed, so a stray
 * click never costs a half-written reply.
 */
export function QuoteReplyPopover(props: QuoteReplyPopoverProps) {
    const initial = props.initialComment ?? "";
    const field = useRef<HTMLTextAreaElement | null>(null);
    const placed = useRef<{ anchor: QuoteAnchor; side: QuoteOverlaySide } | undefined>(undefined);
    const dirty = useRef(false);
    const submit = () => props.onSubmit(field.current?.value ?? initial);

    // The field takes the caret once, when it appears. A ref callback runs
    // again whenever its owner re-renders, and a transcript streaming under an
    // open editor must not take the caret back to the end of the reply.
    const fieldRef = (textarea: HTMLTextAreaElement | null) => {
        props.fieldRef?.(textarea);
        if (!textarea || field.current === textarea) return;
        field.current = textarea;
        textarea.focus();
        textarea.setSelectionRange(textarea.value.length, textarea.value.length);
    };
    // Placed beside its anchor, choosing a side once per anchor and keeping
    // it as the editor grows; closed by Escape and a press elsewhere.
    const rootRef = (node: HTMLDivElement | null) => {
        if (!node) return undefined;
        const place = () => {
            const kept = placed.current?.anchor === props.anchor ? placed.current : undefined;
            const side = quoteOverlayPlace(node, props.anchor, kept?.side ?? props.side, !!kept);
            placed.current = { anchor: props.anchor, side };
        };
        place();
        const resized = new ResizeObserver(place);
        resized.observe(node);
        const outside = (event: PointerEvent) => {
            if (event.target instanceof Node && node.contains(event.target)) return;
            if (!dirty.current) (props.onOutside ?? props.onCancel)();
        };
        const escape = escapeLayerRegister(node, "menu", props.onCancel);
        node.ownerDocument.addEventListener("pointerdown", outside, true);
        return () => {
            resized.disconnect();
            escape();
            node.ownerDocument.removeEventListener("pointerdown", outside, true);
        };
    };

    return (
        <WindowOverlay>
            <div
                aria-label={
                    props.mode === "add"
                        ? t().conversation.quoteReply.replyToQuote
                        : t().conversation.quoteReply.editQuote
                }
                className="happy-quote-reply"
                data-happy-desktop-ui="quote-reply-popover"
                data-happy-quote-overlay=""
                data-mode={props.mode}
                data-testid={props["data-testid"]}
                onKeyDown={(event) => {
                    if (event.key !== "Tab") return;
                    // Focus goes round the popover rather than out of it.
                    const focusable = [
                        ...event.currentTarget.querySelectorAll<HTMLElement>(
                            "textarea, button:not(:disabled)",
                        ),
                    ];
                    const at = focusable.indexOf(document.activeElement as HTMLElement);
                    const next =
                        (at + (event.shiftKey ? -1 : 1) + focusable.length) % focusable.length;
                    event.preventDefault();
                    focusable[next]?.focus();
                }}
                ref={rootRef}
                role="dialog"
            >
                {props.mode === "edit" && props.excerpt !== undefined ? (
                    <div
                        className="happy-quote-reply__excerpt"
                        data-happy-desktop-ui="quote-reply-excerpt"
                    >
                        <span className="happy-quote-reply__excerpt-icon">
                            <Octicon name="quote" size={12} />
                        </span>
                        {/* Scrolls rather than clips, so the whole passage
                            reads here even where the transcript no longer
                            holds it. */}
                        <span className="happy-quote-reply__excerpt-text">{props.excerpt}</span>
                    </div>
                ) : null}
                <div className="happy-quote-reply__field" data-happy-desktop-ui="quote-reply-field">
                    <textarea
                        aria-label={t().conversation.quoteReply.reply}
                        className="happy-quote-reply__textarea"
                        defaultValue={initial}
                        onInput={(event) => {
                            const changed = event.currentTarget.value !== initial;
                            if (changed !== dirty.current) {
                                dirty.current = changed;
                                props.onDirtyChange?.(changed);
                            }
                        }}
                        onKeyDown={(event) => {
                            if (
                                event.key !== "Enter" ||
                                event.shiftKey ||
                                event.nativeEvent.isComposing
                            )
                                return;
                            event.preventDefault();
                            submit();
                        }}
                        placeholder={t().conversation.quoteReply.placeholder}
                        ref={fieldRef}
                        rows={1}
                    />
                    {props.mode === "add" ? (
                        <Button onClick={submit} size="small" variant="primary">
                            {t().conversation.quoteReply.quote}
                        </Button>
                    ) : null}
                </div>
                {props.notice ? (
                    <span
                        className="happy-quote-reply__notice"
                        data-happy-desktop-ui="quote-reply-notice"
                        role="status"
                    >
                        {props.notice}
                    </span>
                ) : null}
                {props.mode === "edit" ? (
                    <div
                        className="happy-quote-reply__actions"
                        data-happy-desktop-ui="quote-reply-actions"
                    >
                        <div className="happy-quote-reply__action-group">
                            {props.onReveal ? (
                                <Button
                                    icon={props.revealSide === "below" ? "arrow-down" : "arrow-up"}
                                    onClick={props.onReveal}
                                    size="small"
                                    variant="ghost"
                                >
                                    {t().conversation.quoteReply.showInChat}
                                </Button>
                            ) : null}
                            {props.onDelete ? (
                                <Button
                                    icon="trash"
                                    onClick={props.onDelete}
                                    size="small"
                                    variant="ghost"
                                >
                                    {t().common.action.delete}
                                </Button>
                            ) : null}
                        </div>
                        <div className="happy-quote-reply__action-group">
                            <Button onClick={props.onCancel} size="small" variant="ghost">
                                {t().common.action.cancel}
                            </Button>
                            <Button onClick={submit} size="small" variant="primary">
                                {t().common.action.save}
                            </Button>
                        </div>
                    </div>
                ) : null}
            </div>
        </WindowOverlay>
    );
}
