import { useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { ComposerAttachmentContext } from "./Composer";
import { Icon } from "./Icon";
import { Tooltip } from "./Tooltip";

/** Where the card stands in the surface it floats over, and how large it is. */
export type ConversationChatCardPlacement = {
    /** Its left edge from the surface's left edge; absent, it is centred. */
    readonly x?: number;
    /** Its bottom edge from the surface's bottom edge; absent, 16. */
    readonly bottom?: number;
    readonly width?: number;
    /** Its height while the history is open. */
    readonly height?: number;
};

/** How much of the chat is on screen: the input, or the history open over it. */
export type ConversationChatCardState = "input" | "open";

export type ConversationChatCardProps = {
    /** What the chat is called, for assistive technology; the sidebar already shows it. */
    label: string;
    /** The transcript, drawn between the header and the input while the card is open. */
    history: ReactNode;
    /**
     * What the card floats over, when the card brings it. Absent, the card
     * floats over whatever its positioned host holds. Either way, pressing into
     * what is under the card folds the history away, so the reader gets the
     * page back without the chat leaving it.
     */
    beneath?: ReactNode;
    /** The write end: the conversation's own dock, unchanged. */
    dock: ReactNode;
    /** The agent is working; said in the header while the history is folded away. */
    working?: boolean;
    /**
     * What the agent is doing right now, as one line: said in the header in
     * place of "Working…" while the history is folded away.
     */
    activity?: ReactNode;
    /**
     * The agent's last answer, once its turn is over: said in the header in
     * place of the activity while the history is folded away, so a reply that
     * arrives while the reader is in the page is seen without opening anything.
     */
    reply?: ReactNode;
    /** How the card is first drawn, when the card keeps it itself. */
    initialState?: ConversationChatCardState;
    /**
     * Whether the history is open, when the owner keeps it (per viewer, in its
     * store). Given, the card reports every change through `onOpenChange` and
     * draws what it is given.
     */
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    /** Where the card is first drawn; from then on the reader decides. */
    initialPlacement?: ConversationChatCardPlacement;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

const DEFAULT_WIDTH = 440;
const DEFAULT_HEIGHT = 480;
const MIN_WIDTH = 360;
const MIN_HEIGHT = 240;
/** The least room kept between the card and the surface's edges. */
const EDGE = 8;

type ResizeEdge = "left" | "right" | "top" | "top-left" | "top-right";
/** Folded, the card is as tall as its input, so only its width is the reader's. */
const RESIZE_EDGES_FOLDED: readonly ResizeEdge[] = ["left", "right"];
const RESIZE_EDGES_OPEN: readonly ResizeEdge[] = ["left", "right", "top", "top-left", "top-right"];

/** A drag or a resize in progress: where it began, in the surface's own pixels. */
type Gesture = {
    readonly kind: "move" | ResizeEdge;
    readonly pointerX: number;
    readonly pointerY: number;
    /** Rendered pixels per CSS pixel, so a zoomed window moves the card with the pointer. */
    readonly scale: number;
    readonly x: number;
    readonly bottom: number;
    readonly width: number;
    readonly height: number;
    readonly hostWidth: number;
    readonly hostHeight: number;
};

const clamp = (value: number, min: number, max: number): number =>
    Math.min(Math.max(value, min), Math.max(min, max));

/**
 * C-377 ConversationChatCard — a conversation as a card floating over the
 * content it is about.
 *
 * It is a modal-class card on the conversation's own surface, lifted a little:
 * the history while it is open, and under it the conversation's dock. Its one
 * control, the fold, sits in the top right corner, over the history when it is
 * open. Folded, the header over a one-row input says what the agent is doing,
 * or once its turn is over, its last answer.
 *
 * The history opens when the reader asks for it and when they send, so what
 * they sent and the answer are in view; it folds when they ask and when they
 * press into what the card floats over. It never goes further than folded:
 * the input stays on the page.
 *
 * The card is anchored by its bottom edge, so opening and folding the history
 * never moves the input. The reader drags it by its header anywhere on the
 * surface, double-clicks the header to open or fold it, and resizes it by its
 * left, right and top edges. Where it stands is local to this card: it is kept while the card is
 * mounted and is no product state.
 */
export function ConversationChatCard(props: ConversationChatCardProps) {
    const card = useRef<HTMLDivElement>(null);
    const [ownOpen, setOwnOpen] = useState(props.initialState === "open");
    const open = props.open ?? ownOpen;
    const setOpen = (next: boolean | ((current: boolean) => boolean)): void => {
        const value = typeof next === "function" ? next(open) : next;
        if (value === open) return;
        if (props.open === undefined) setOwnOpen(value);
        props.onOpenChange?.(value);
    };
    // Pressing into the host, outside the card, folds the history. The host is
    // the card's positioned ancestor (offsetParent), which holds what the card
    // floats over. The listener is renewed with the callback, so it always
    // folds through the current state.
    const cardRef = (element: HTMLDivElement | null) => {
        card.current = element;
        const host = element?.offsetParent?.parentElement ?? element?.parentElement;
        if (!element || !host) return;
        const press = (event: Event) => {
            if (event.target instanceof Node && element.contains(event.target)) return;
            setOpen(false);
        };
        host.addEventListener("pointerdown", press);
        return () => host.removeEventListener("pointerdown", press);
    };
    const [placement, setPlacement] = useState<ConversationChatCardPlacement>(
        props.initialPlacement ?? {},
    );
    const [moving, setMoving] = useState(false);
    const gesture = useRef<Gesture | undefined>(undefined);

    /** Where the card stands right now, read from the page, in the surface's CSS pixels. */
    const measure = (kind: Gesture["kind"], pointerX = 0, pointerY = 0): Gesture | undefined => {
        const element = card.current;
        const host = element?.offsetParent;
        if (!element || !(host instanceof HTMLElement)) return undefined;
        const rect = element.getBoundingClientRect();
        const hostRect = host.getBoundingClientRect();
        const scale = element.offsetWidth > 0 ? rect.width / element.offsetWidth : 1;
        return {
            kind,
            pointerX,
            pointerY,
            scale,
            x: (rect.left - hostRect.left) / scale,
            bottom: (hostRect.bottom - rect.bottom) / scale,
            width: rect.width / scale,
            height: rect.height / scale,
            hostWidth: hostRect.width / scale,
            hostHeight: hostRect.height / scale,
        };
    };

    const gestureStart = (event: PointerEvent<HTMLElement>, kind: Gesture["kind"]): void => {
        if (event.button !== 0) return;
        // The header's own controls are pressed, not carried.
        if (
            kind === "move" &&
            event.target instanceof Element &&
            event.target.closest("button") !== null
        )
            return;
        const start = measure(kind, event.clientX, event.clientY);
        if (!start) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        gesture.current = start;
        if (kind === "move") setMoving(true);
    };

    const gestureMove = (event: PointerEvent<HTMLElement>): void => {
        const start = gesture.current;
        if (!start) return;
        const dx = (event.clientX - start.pointerX) / start.scale;
        const dy = (event.clientY - start.pointerY) / start.scale;
        if (start.kind === "move") {
            setPlacement((current) => ({
                ...current,
                x: clamp(start.x + dx, EDGE, start.hostWidth - start.width - EDGE),
                bottom: clamp(start.bottom - dy, EDGE, start.hostHeight - start.height - EDGE),
            }));
            return;
        }
        // A resize names where the card stands as well, so the edge not being
        // held stays where it is.
        let x = start.x;
        let width = start.width;
        if (start.kind === "left" || start.kind === "top-left") {
            x = clamp(start.x + dx, EDGE, start.x + start.width - MIN_WIDTH);
            width = start.width + (start.x - x);
        } else if (start.kind === "right" || start.kind === "top-right") {
            width = clamp(start.width + dx, MIN_WIDTH, start.hostWidth - start.x - EDGE);
        }
        const height =
            start.kind === "left" || start.kind === "right"
                ? undefined
                : clamp(start.height - dy, MIN_HEIGHT, start.hostHeight - start.bottom - EDGE);
        setPlacement((current) => ({
            ...current,
            x,
            bottom: start.bottom,
            width,
            ...(height === undefined ? {} : { height }),
        }));
    };

    const gestureEnd = (event: PointerEvent<HTMLElement>): void => {
        if (!gesture.current) return;
        gesture.current = undefined;
        if (event.currentTarget.hasPointerCapture(event.pointerId))
            event.currentTarget.releasePointerCapture(event.pointerId);
        setMoving(false);
    };

    return (
        <>
            {props.beneath === undefined ? null : (
                <div
                    className="happy-conversation-chat-card__beneath"
                    data-happy-desktop-ui="conversation-chat-card-beneath"
                >
                    {props.beneath}
                </div>
            )}
            <div
                aria-label={props.label}
                className={["happy-conversation-chat-card", props.className]
                    .filter(Boolean)
                    .join(" ")}
                data-happy-desktop-ui="conversation-chat-card"
                data-moving={moving ? "" : undefined}
                data-open={open ? "" : undefined}
                data-placed={placement.x === undefined ? undefined : ""}
                data-testid={props["data-testid"]}
                ref={cardRef}
                // A region, not a dialog: the card floats beside the work and
                // never takes the window over, so window shortcuts and
                // focus-on-type, which stand down for a dialog, keep working.
                role="region"
                style={
                    {
                        ...props.style,
                        "--happy-chat-card-width": `${placement.width ?? DEFAULT_WIDTH}px`,
                        "--happy-chat-card-height": `${placement.height ?? DEFAULT_HEIGHT}px`,
                        ...(placement.x === undefined
                            ? {}
                            : { "--happy-chat-card-x": `${placement.x}px` }),
                        ...(placement.bottom === undefined
                            ? {}
                            : { "--happy-chat-card-bottom": `${placement.bottom}px` }),
                    } as CSSProperties
                }
            >
                {/* The header is where the card is held: dragged, it moves the
                    card; double-clicked, it opens or folds the history. */}
                <header
                    className="happy-conversation-chat-card__header"
                    data-happy-desktop-ui="conversation-chat-card-header"
                    onDoubleClick={() => setOpen((current) => !current)}
                    onLostPointerCapture={gestureEnd}
                    onPointerCancel={gestureEnd}
                    onPointerDown={(event) => gestureStart(event, "move")}
                    onPointerMove={gestureMove}
                    onPointerUp={gestureEnd}
                >
                    {open ? (
                        <span className="happy-conversation-chat-card__spacer" />
                    ) : props.working ? (
                        <span
                            className="happy-conversation-chat-card__activity"
                            data-happy-desktop-ui="conversation-chat-card-activity"
                        >
                            {props.activity ?? "Working…"}
                        </span>
                    ) : props.reply ? (
                        <span
                            className="happy-conversation-chat-card__reply"
                            data-happy-desktop-ui="conversation-chat-card-reply"
                        >
                            {props.reply}
                        </span>
                    ) : (
                        <span className="happy-conversation-chat-card__spacer" />
                    )}
                    <Tooltip
                        className="happy-conversation-chat-card__tip"
                        label={open ? "Hide history" : "Show history"}
                        placement="top"
                    >
                        <button
                            aria-expanded={open}
                            aria-label={open ? "Hide chat history" : "Show chat history"}
                            className="happy-conversation-chat-card__control"
                            data-happy-desktop-ui="conversation-chat-card-fold"
                            onClick={() => setOpen((current) => !current)}
                            type="button"
                        >
                            <Icon name={open ? "chevron-down" : "chevron-up"} size={16} />
                        </button>
                    </Tooltip>
                </header>
                {open ? (
                    <div
                        className="happy-conversation-chat-card__history"
                        data-happy-desktop-ui="conversation-chat-card-history"
                        data-scrollbar-always=""
                    >
                        {props.history}
                    </div>
                ) : null}
                <div
                    className="happy-conversation-chat-card__dock"
                    data-happy-desktop-ui="conversation-chat-card-dock"
                >
                    {/* The input is the card's own lower part; folded, it is all
                    there is under the header, so it is drawn as one row. A
                    send opens the history, so the message and its answer show. */}
                    <ComposerAttachmentContext
                        value={{ compact: !open, onSent: () => setOpen(true) }}
                    >
                        {props.dock}
                    </ComposerAttachmentContext>
                </div>
                {(open ? RESIZE_EDGES_OPEN : RESIZE_EDGES_FOLDED).map((edge) => (
                    <span
                        aria-hidden="true"
                        className="happy-conversation-chat-card__resize"
                        data-edge={edge}
                        data-happy-desktop-ui="conversation-chat-card-resize"
                        key={edge}
                        onLostPointerCapture={gestureEnd}
                        onPointerCancel={gestureEnd}
                        onPointerDown={(event) => gestureStart(event, edge)}
                        onPointerMove={gestureMove}
                        onPointerUp={gestureEnd}
                    />
                ))}
            </div>
        </>
    );
}
