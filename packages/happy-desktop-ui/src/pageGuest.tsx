import { useCallback, useContext, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { BrowserGuestHostContext } from "./BrowserGuestFrame";
import { MovableViewInsideContext } from "./movableViews";
import {
    WindowCoverHostContext,
    WindowOverlayHostContext,
    WindowOverlayRetainedContext,
} from "./WindowOverlay";

/**
 * Asked for by a page in a view that can go from one place to another (see
 * `MovableView`). An engine's guest starts over when its node is moved, so the
 * host draws it outside the layout, over the slot that stands in the view.
 */
export interface PageGuestRetention {
    /**
     * The box the page is drawn in, over the layout. Whatever lies over the
     * page is drawn in it, and it is what goes full screen. Undefined once
     * `ended`, the last box, is gone and no other took its place.
     */
    frameReady(frame: HTMLElement | undefined, ended?: HTMLElement): void;
}

/**
 * What a page asks of the host's engine where its view can be moved, and the
 * box it is drawn in once there is one: neither anywhere else.
 */
export function usePageGuest(frameReady?: PageGuestRetention["frameReady"]): {
    readonly guest?: PageGuestRetention;
    readonly frame?: HTMLElement;
} {
    const [frame, frameSet] = useState<HTMLElement | undefined>(undefined);
    if (!useContext(MovableViewInsideContext)) return {};
    return {
        guest: {
            frameReady: (next, ended) => {
                frameSet((current) => (ended && current !== ended ? current : next));
                frameReady?.(next, ended);
            },
        },
        ...(frame ? { frame } : {}),
    };
}

/** Draws `children` over a page: in the page's own box where it has one, else in place. */
export function PageGuestOver(props: {
    readonly frame: HTMLElement | undefined;
    readonly children: ReactNode;
}) {
    return props.frame ? createPortal(props.children, props.frame) : <>{props.children}</>;
}

/**
 * Where a movable page shows, measured by the desktop adapter. `surround`
 * gives what the adapter draws outside this tree the window's lanes back.
 */
export function PageGuestSlot(props: {
    onSlot(
        slot: HTMLDivElement | null,
        host: HTMLElement | null | undefined,
        surround: (children: ReactNode) => ReactNode,
    ): void;
}) {
    const host = useContext(BrowserGuestHostContext);
    const overlay = useContext(WindowOverlayHostContext);
    const retained = useContext(WindowOverlayRetainedContext);
    const cover = useContext(WindowCoverHostContext);
    const onSlot = props.onSlot;
    const slotRef = useCallback(
        (slot: HTMLDivElement | null) =>
            onSlot(slot, host, (children) => (
                <WindowCoverHostContext value={cover}>
                    <WindowOverlayHostContext value={overlay}>
                        <WindowOverlayRetainedContext value={retained}>
                            {children}
                        </WindowOverlayRetainedContext>
                    </WindowOverlayHostContext>
                </WindowCoverHostContext>
            )),
        [onSlot, host, overlay, retained, cover],
    );
    return <div className="happy-browser-guest-slot" ref={slotRef} />;
}
