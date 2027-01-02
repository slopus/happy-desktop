import {
    useCallback,
    useId,
    useRef,
    useState,
    type CSSProperties,
    type KeyboardEvent,
    type ReactNode,
} from "react";
import { t } from "happy-desktop-i18n";
import { escapeLayerRef } from "./escapeLayers";
import { fixedBlockMeasure } from "./fixedBlock";
import { CLOSE_SHORTCUT, commandShortcutMatches } from "./keyboardShortcut";
import { WindowOverlay } from "./WindowOverlay";

/** What a trigger spreads on its own button so it opens, and says it opens, the card. */
export interface PopoverTriggerProps {
    readonly "aria-controls"?: string;
    readonly "aria-expanded": boolean;
    readonly "aria-haspopup": "dialog" | "menu";
    readonly onClick: () => void;
}

export interface PopoverButtonProps {
    /** Names the card for assistive technology. */
    readonly label: string;
    /** The control that opens the card, drawn by its owner. */
    readonly trigger: (props: PopoverTriggerProps) => ReactNode;
    /** The card's content, drawn only while it is open. */
    readonly children: (close: () => void) => ReactNode;
    /** `menu` for a card that is one Menu, which brings its own surface; a `dialog` otherwise. */
    readonly kind?: "dialog" | "menu";
    readonly align?: "start" | "end";
    readonly width?: number;
    /** Makes the card as wide as its trigger, as a field's list of choices is. */
    readonly triggerWidth?: boolean;
    readonly onOpenChange?: (open: boolean) => void;
    /** Drawn open from the start, for a fixture. */
    readonly defaultOpen?: boolean;
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly style?: CSSProperties;
}

/** The card's content, given its way out of the card, which hands the focus back to the trigger. */
function PopoverContent(props: Pick<PopoverButtonProps, "children"> & { close: () => void }) {
    return props.children(props.close);
}

/** How close to the window's edge the card may sit before it is pushed back in. */
const VIEWPORT_MARGIN = 8;
/** The clear space between the trigger and its card. */
const TRIGGER_GAP = 4;
const FOCUSABLE =
    'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Puts the focus on what a card, or a part of it that took another's place, starts with. */
export function popoverFocusFirst(card: HTMLElement): void {
    (
        card.querySelector<HTMLElement>("[data-popover-focus]") ??
        card.querySelector<HTMLElement>(FOCUSABLE) ??
        card
    ).focus();
}

/** Turns Tab round at either end of a card, so it never walks out to what the card covers. */
export function popoverTabHold(event: KeyboardEvent<HTMLElement>): void {
    if (event.key !== "Tab") return;
    const card = event.currentTarget;
    const active = document.activeElement;
    const stops = [...card.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (stop) => stop.getClientRects().length > 0,
    );
    const edge = event.shiftKey ? stops[0] : stops.at(-1);
    if (edge !== undefined && active !== edge && active !== card) return;
    event.preventDefault();
    (event.shiftKey ? stops.at(-1) : stops[0])?.focus();
}

/**
 * PopoverButton — any control that opens a card beside itself, for an editor
 * that is more than a list of choices, such as a people picker or a date.
 *
 * The card hangs off the window's overlay lane, so a virtualized row or a
 * dialog's scrollport cannot clip it, and is placed under the trigger, or over
 * it where there is more room. It takes the focus as it opens, keeps Tab
 * inside, walks a menu's rows with the arrow keys, and hands the focus back to
 * its trigger on Escape or a choice.
 */
export function PopoverButton(props: PopoverButtonProps) {
    const [open, setOpen] = useState(props.defaultOpen === true);
    const root = useRef<HTMLSpanElement>(null);
    const id = useId();
    const kind = props.kind ?? "dialog";
    const alignEnd = props.align === "end";
    const triggerWidth = props.triggerWidth === true;
    const change = (next: boolean): void => {
        setOpen(next);
        props.onOpenChange?.(next);
    };
    const close = (): void => {
        change(false);
        root.current?.querySelector<HTMLElement>("button")?.focus();
    };
    // The card's commit is the moment it has a size, so it is placed and takes
    // the focus then rather than after React's own scheduling.
    const cardRef = useCallback(
        (card: HTMLDivElement | null): (() => void) | undefined => {
            const trigger = root.current?.firstElementChild;
            if (!card || !trigger) return undefined;
            const place = (): void => {
                const at = trigger.getBoundingClientRect();
                if (triggerWidth) card.style.width = `${String(at.width)}px`;
                const block = fixedBlockMeasure(card.parentElement ?? card);
                const below = window.innerHeight - at.bottom - TRIGGER_GAP - VIEWPORT_MARGIN;
                const above = at.top - TRIGGER_GAP - VIEWPORT_MARGIN;
                const height = card.scrollHeight;
                const over = height > below && above > below;
                card.style.maxHeight = `${String(Math.max(120, over ? above : below))}px`;
                const width = card.getBoundingClientRect().width;
                const wanted = alignEnd ? at.right - width : at.left;
                const left = Math.max(
                    VIEWPORT_MARGIN,
                    Math.min(wanted, window.innerWidth - width - VIEWPORT_MARGIN),
                );
                card.style.left = `${String(left - block.left)}px`;
                // Held by the edge beside the trigger, so a card that grows does so away from it.
                if (over) {
                    card.style.top = "auto";
                    card.style.bottom = `${String(block.bottom - at.top + TRIGGER_GAP)}px`;
                } else {
                    card.style.bottom = "auto";
                    card.style.top = `${String(at.bottom + TRIGGER_GAP - block.top)}px`;
                }
            };
            place();
            if (!card.contains(document.activeElement)) popoverFocusFirst(card);
            // Sizes only: once open, a card keeps the side it opened on.
            window.addEventListener("resize", place);
            return () => window.removeEventListener("resize", place);
        },
        [alignEnd, triggerWidth],
    );
    return (
        <span
            className={["happy-popover-button", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="popover-button"
            data-open={open ? "" : undefined}
            data-testid={props["data-testid"]}
            ref={root}
            style={props.style}
        >
            {props.trigger({
                ...(open ? { "aria-controls": id } : {}),
                "aria-expanded": open,
                "aria-haspopup": kind,
                onClick: () => change(!open),
            })}
            {open ? (
                <WindowOverlay>
                    <button
                        aria-label={t().common.action.close}
                        className="happy-popover-button__backdrop"
                        onClick={(event) => {
                            event.stopPropagation();
                            close();
                        }}
                        onContextMenu={(event) => {
                            event.preventDefault();
                            event.stopPropagation();
                            close();
                        }}
                        ref={escapeLayerRef("menu", close)}
                        tabIndex={-1}
                        type="button"
                    />
                    <div
                        aria-label={props.label}
                        className="happy-popover-button__card"
                        data-happy-desktop-ui="popover-card"
                        data-kind={kind}
                        id={id}
                        onKeyDown={(event) => {
                            if (commandShortcutMatches(event.nativeEvent, CLOSE_SHORTCUT)) {
                                event.preventDefault();
                                event.stopPropagation();
                                close();
                                return;
                            }
                            const card = event.currentTarget;
                            const active = document.activeElement;
                            if (event.key === "Tab") {
                                popoverTabHold(event);
                                return;
                            }
                            const step =
                                event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
                            if (step === 0) return;
                            const rows = [
                                ...card.querySelectorAll<HTMLElement>(
                                    '[role^="menuitem"]:not(:disabled)',
                                ),
                            ];
                            const at = active instanceof HTMLElement ? rows.indexOf(active) : -1;
                            // A field above the rows walks into them; one after them keeps its keys.
                            if (
                                rows.length === 0 ||
                                (at < 0 && active instanceof HTMLTextAreaElement)
                            )
                                return;
                            event.preventDefault();
                            rows[
                                at < 0
                                    ? step > 0
                                        ? 0
                                        : rows.length - 1
                                    : (at + step + rows.length) % rows.length
                            ]?.focus();
                        }}
                        ref={cardRef}
                        role={kind === "dialog" ? "dialog" : undefined}
                        style={props.width === undefined ? undefined : { width: props.width }}
                        tabIndex={-1}
                    >
                        <PopoverContent close={close}>{props.children}</PopoverContent>
                    </div>
                </WindowOverlay>
            ) : null}
        </span>
    );
}
