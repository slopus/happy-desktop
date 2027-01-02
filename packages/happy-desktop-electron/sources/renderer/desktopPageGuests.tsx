import { Component, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { PageGuestSlot, type PageGuestRetention } from "happy-desktop-ui";
import { guestFocusRelease, guestSlotBounds, guestSlotFollow } from "./guestSlot";

type Surround = (children: ReactNode) => ReactNode;

/**
 * A page in a view that can go from one place to another. Moving a
 * `<webview>`'s node ends its guest, so the page is drawn outside the layout,
 * in a box of its own over the slot that stands in the view, and the box goes
 * where the slot is.
 *
 * The page lives as long as its slot is in the document: a view kept mounted
 * out of sight keeps it, hidden, and one unmounted ends it.
 */
export class DesktopPageGuest extends Component<{
    readonly guest: PageGuestRetention;
    readonly page: ReactNode;
}> {
    private box?: {
        readonly container: HTMLDivElement;
        readonly host: HTMLElement;
        readonly root: Root;
    };
    private slot: HTMLElement | undefined;
    private surround: Surround = (children) => children;
    private followStop?: () => void;
    /** Ends the wait for a slot out of sight to leave the document. */
    private waitStop?: () => void;

    private readonly slotApply = (
        slot: HTMLDivElement | null,
        host: HTMLElement | null | undefined,
        surround: Surround,
    ): void => {
        const left = this.slot;
        this.followStop?.();
        this.followStop = undefined;
        this.slot = slot ?? undefined;
        if (!slot) {
            this.place();
            if (left) this.wait(left);
            return;
        }
        this.waitStop?.();
        this.waitStop = undefined;
        // The connection surface is there from the next commit on.
        if (host === null) return;
        this.surround = surround;
        const over = host ?? slot.ownerDocument.body;
        if (this.box?.host !== over) this.end();
        this.box ??= pageBoxCreate(over);
        this.followStop = guestSlotFollow(slot, over, () => this.place());
        this.place();
        this.draw();
        this.props.guest.frameReady(this.box.container);
    };

    componentDidUpdate(): void {
        if (this.slot) this.draw();
    }

    /** Decides, once React is done with the slot, whether the page ends with it. */
    private wait(slot: HTMLElement): void {
        const host = this.box?.host;
        if (!host) return;
        let watch: MutationObserver | undefined;
        let stopped = false;
        this.waitStop = () => {
            stopped = true;
            watch?.disconnect();
        };
        const gone = () => {
            if (stopped || slot.isConnected) return;
            this.waitStop?.();
            this.end();
        };
        queueMicrotask(() => {
            gone();
            if (stopped) return;
            // Its view is kept out of sight: React says nothing when that view
            // goes for good, but the slot leaves the document with it.
            watch = new MutationObserver(gone);
            watch.observe(host, { childList: true, subtree: true });
        });
    }

    private end(): void {
        const box = this.box;
        if (!box) return;
        this.box = undefined;
        box.container.hidden = true;
        // This can run while React commits the slot's own tree.
        queueMicrotask(() => {
            box.root.unmount();
            box.container.remove();
            this.props.guest.frameReady(undefined, box.container);
        });
    }

    private place(): void {
        if (!this.box) return;
        const { container, host } = this.box;
        const bounds = guestSlotBounds(this.slot, host);
        if (!this.slot || !bounds) {
            guestFocusRelease(container);
            container.hidden = true;
            return;
        }
        const peek = this.slot.closest<HTMLElement>(".happy-peek-sheet");
        if (peek) container.dataset.peek = peek.dataset.cover ?? "pane";
        else delete container.dataset.peek;
        container.style.left = `${String(bounds.x)}px`;
        container.style.top = `${String(bounds.y)}px`;
        container.style.width = `${String(bounds.width)}px`;
        container.style.height = `${String(bounds.height)}px`;
        container.hidden = false;
    }

    private draw(): void {
        this.box?.root.render(this.surround(this.props.page));
    }

    render() {
        return <PageGuestSlot onSlot={this.slotApply} />;
    }
}

function pageBoxCreate(host: HTMLElement) {
    const container = host.ownerDocument.createElement("div");
    container.className = "happy-page-guest";
    // React owns this box alone; what lies over the page stands beside it.
    const mount = host.ownerDocument.createElement("div");
    mount.className = "happy-page-guest__page";
    container.append(mount);
    host.append(container);
    return { container, host, root: createRoot(mount) };
}
