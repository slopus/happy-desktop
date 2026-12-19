import { createContext, useContext, type ReactNode } from "react";

/**
 * Keeps a list out of sight, still laid out, until what it first shows has
 * its height. A row whose content can only be measured once drawn holds it
 * while it measures; the call returns its release. Once the list has been
 * shown, holding does nothing: the list is placed once, and never hidden again.
 */
export type MessageListRevealHold = () => () => void;

/** The longest a list stays out of sight for rows still measuring (ms). */
const REVEAL_HOLD_MAX_MS = 1_000;

export type MessageListReveal = {
    readonly hold: MessageListRevealHold;
    /** Whether the list is still out of sight. */
    readonly get: () => boolean;
    readonly subscribe: (notify: () => void) => () => void;
    /** The list's first commit is in; it shows at the next frame nothing holds it. */
    readonly mounted: (view: Window) => void;
};

/**
 * One list's first reveal. A row that holds it in the commit that mounts it
 * hides it before that commit paints; it shows at the first frame after
 * mounting in which no row holds it, or once the longest hold runs out.
 */
export function messageListRevealCreate(): MessageListReveal {
    let holds = 0;
    /* Out of sight from the first hold, so a list nothing holds is never hidden at all. */
    let held = false;
    let shown = false;
    let window: Window | undefined;
    let frame: number | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const listeners = new Set<() => void>();
    const show = () => {
        if (shown) return;
        shown = true;
        if (frame !== undefined) window?.cancelAnimationFrame(frame);
        if (timer !== undefined) clearTimeout(timer);
        for (const listener of listeners) listener();
    };
    /* Checked a frame later, so a row a release brings into view may hold in turn. */
    const check = () => {
        if (shown || window === undefined || frame !== undefined) return;
        frame = window.requestAnimationFrame(() => {
            frame = undefined;
            if (holds === 0) show();
        });
    };
    return {
        hold() {
            if (shown) return () => undefined;
            holds += 1;
            if (!held) {
                held = true;
                for (const listener of listeners) listener();
            }
            let released = false;
            return () => {
                if (released) return;
                released = true;
                holds -= 1;
                if (holds === 0) check();
            };
        },
        get: () => held && !shown,
        subscribe(notify) {
            listeners.add(notify);
            return () => listeners.delete(notify);
        },
        mounted(view) {
            if (window !== undefined) return;
            window = view;
            /* Counted from the first frame the list could have shown in, so
               the work of mounting it is not spent from the wait. */
            view.requestAnimationFrame(() => {
                if (!shown) timer = setTimeout(show, REVEAL_HOLD_MAX_MS);
            });
            check();
        },
    };
}

const MessageListRevealHoldContext = createContext<MessageListRevealHold | undefined>(undefined);

/** Gives transcript rows the list's first reveal to hold while they measure. */
export function MessageListRevealHoldProvider(props: {
    children: ReactNode;
    value: MessageListRevealHold;
}) {
    return (
        <MessageListRevealHoldContext.Provider value={props.value}>
            {props.children}
        </MessageListRevealHoldContext.Provider>
    );
}

/** Optional so the same row remains fully functional outside a MessageList. */
export function useMessageListRevealHold() {
    return useContext(MessageListRevealHoldContext);
}

/**
 * Holds the list's first reveal for as long as it is mounted: for a row whose
 * size depends on something still on its way, such as a link's preview.
 */
export function MessageListRevealHoldMark() {
    const hold = useMessageListRevealHold();
    return (
        <span
            hidden
            ref={(element) => {
                if (!element || !hold) return;
                return hold();
            }}
        />
    );
}
