import { Component, createElement, Fragment } from "react";
import {
    artifactPageAppCloseWaitScript,
    artifactPagePictureRead,
    artifactPagePictureStyle,
    artifactPagePictureWaitScript,
    Lightbox,
    ModalOverlay,
    type ArtifactPagePicture,
    type HtmlPreviewProps,
} from "happy-desktop-ui";
import type { DesktopPreviewNavigation } from "../shared/desktopContract";
import { guestCaptureOf, type CaptureGuestElement } from "./guestCapture";
import { GUEST_ESCAPE_SCRIPT } from "./guestEscape";
import { GuestPageFit, type FitGuestElement } from "./guestPageFit";
import { GuestPageStyle, type StyleGuestElement } from "./guestPageStyle";

interface HtmlPreviewWebViewElement
    extends FitGuestElement, StyleGuestElement, CaptureGuestElement {
    getWebContentsId(): number;
    reload(): void;
}

/**
 * How many steps are held while this view still has no guest id.
 *
 * The window publishes every preview guest's steps to every preview view, so a
 * view cannot attribute one until it knows its own guest. Attachment is a few
 * messages away at most, and a document's whole life is a handful of steps, so
 * this only has to be larger than that — it exists so a view that never attaches
 * cannot grow a list for as long as the app is open.
 */
const PREVIEW_STEP_BUFFER = 64;

/**
 * Electron adapter for a rendered HTML file: one Chromium guest showing the
 * document exactly as a browser would, over the loopback site the main process
 * serves the file's own directory as.
 *
 * The guest carries no preload, no Node privilege, and a session of its own
 * whose only reachable network is that server, so a workspace page runs its
 * scripts without being able to reach the daemon, the app, or the internet.
 *
 * The class lifecycle is the imperative boundary the guest needs: the page is
 * reloaded when the file behind it changes, which is what keeps a document
 * someone is editing current without a control that asks for it.
 *
 * Whether there is a page is decided entirely by the ordered navigation stream
 * the main process publishes. That process is the only one that sees a guest's
 * response code, and the only one that sees the start, the finish, the failure,
 * and the lost renderer in one order — so this view follows one navigation at a
 * time and reports what that document did, rather than joining independent
 * signals and guessing which reload each belonged to. It writes no copy: the
 * words a reader sees belong to `happy-desktop-ui`.
 */
export interface DesktopHtmlPreviewViewProps extends HtmlPreviewProps {
    /**
     * The in-memory profile the guest runs in: a workspace document's preview
     * or an artifact's. Main admits each partition only for the addresses it
     * serves, and holds every guest in it to that partition's rules.
     */
    readonly partition: string;
    /**
     * Whether the page's `window.open` and `target="_blank"` links reach the
     * main process at all. Main never opens a window from a guest; for an
     * artifact it may hand a clicked web link to the default browser instead,
     * which it can only do for a popup it is asked about.
     */
    readonly popups: boolean;
    /**
     * What is painted under the guest. `paper` is the white a workspace
     * document assumes, already painted by the region around it. `none` is an
     * artifact's slot, which paints nothing: the page is laid on the app's own
     * surface, and given the app's look as its defaults (see `GuestPageStyle`).
     */
    readonly canvas: "paper" | "none";
}

/** The picture from an artifact's page shown full screen over the window, if any. */
interface DesktopHtmlPreviewViewState {
    readonly picture?: ArtifactPagePicture;
}

export class DesktopHtmlPreviewView extends Component<
    DesktopHtmlPreviewViewProps,
    DesktopHtmlPreviewViewState
> {
    state: DesktopHtmlPreviewViewState = {};
    private element?: HtmlPreviewWebViewElement;
    private unsubscribe?: () => void;
    /** This view's guest, once it has attached and can be identified. */
    private guestId?: number;
    /** Steps that arrived before that, kept so an early failure is not lost. */
    private pending: DesktopPreviewNavigation[] = [];
    /**
     * The newest navigation this view has heard of. Every step of an older one
     * is ignored: a reload is a new document, and the answer a previous revision
     * was still owed says nothing about the one now on screen.
     */
    private navigation = 0;
    /**
     * Whether the current navigation committed a refused response. A refused
     * document finishes loading like any other, so this is what separates a
     * finish that is a page from a finish that is the server's refusal.
     */
    private refused = false;
    /** Lays the page inline while the owner asks for that; see `HtmlPreviewProps.fit`. */
    private readonly fitter = new GuestPageFit(() => this.props.fit);
    /** Gives an artifact's page the app's look; see `canvas`. */
    private readonly styler = new GuestPageStyle(() => (this.props.fit ? "inline" : "panel"));
    /** Whether the document now in the guest was styled when it was committed. */
    private styled = false;
    /** Whether the guest has parsed a document, before which it runs no script. */
    private ready = false;
    /** Bumped whenever Escape stops being listened for, retiring every poll before. */
    private escapeGeneration = 0;
    /** The same for `window.happyApp.close()`. */
    private closeGeneration = 0;
    /** The same for a picture clicked in an artifact's page. */
    private pictureGeneration = 0;

    componentDidMount(): void {
        this.unsubscribe = window.happyDesktop?.previewNavigationSubscribe(this.receive);
    }

    componentDidUpdate(before: DesktopHtmlPreviewViewProps): void {
        // A new address remounts the guest through its key; only a new revision
        // of the same file is a reload.
        if (before.revision !== this.props.revision && before.source === this.props.source)
            this.element?.reload();
        if ((before.escapePressed === undefined) !== (this.props.escapePressed === undefined))
            this.escapeFollow();
        if ((before.closeRequested === undefined) !== (this.props.closeRequested === undefined))
            this.closeFollow();
    }

    componentWillUnmount(): void {
        this.unsubscribe?.();
        this.unsubscribe = undefined;
        this.elementApply(null);
        this.pending = [];
        this.fitter.dispose();
        this.styler.stop();
        this.escapeGeneration += 1;
        this.closeGeneration += 1;
        this.pictureGeneration += 1;
    }

    /**
     * Listens for a click on a picture in an artifact's page, and shows that
     * picture full screen over the window, the way a picture in the chat
     * opens. The page is the artifact's own, so its pictures are its files;
     * what it answers is checked to be a picture's bytes before it is shown.
     */
    private pictureFollow(): void {
        const generation = ++this.pictureGeneration;
        const guest = this.element;
        if (this.props.canvas !== "none" || !guest || !this.ready) return;
        // Which pictures open is said with the cursor, beneath the page's own rules.
        guest.insertCSS(artifactPagePictureStyle(), { cssOrigin: "user" }).catch(() => undefined);
        const listen = (): void => {
            guest.executeJavaScript(artifactPagePictureWaitScript()).then(
                (answer) => {
                    if (generation !== this.pictureGeneration) return;
                    const picture = artifactPagePictureRead(answer);
                    if (picture) this.setState({ picture });
                    listen();
                },
                // The document went away; the next one is followed once it is ready.
                () => undefined,
            );
        };
        listen();
    }

    private readonly pictureClose = (): void => this.setState({ picture: undefined });

    /** Listens for Escape in the guest's page while the owner asks to hear it. */
    private escapeFollow(): void {
        const generation = ++this.escapeGeneration;
        this.guestFollow(
            GUEST_ESCAPE_SCRIPT,
            () => generation === this.escapeGeneration,
            () => this.props.escapePressed,
        );
    }

    /**
     * Listens for `window.happyApp.close()` while the owner asks to hear it.
     * Only an artifact's page is given `happyApp`, so only an artifact's guest
     * is listened to.
     */
    private closeFollow(): void {
        const generation = ++this.closeGeneration;
        if (this.props.canvas !== "none") return;
        this.guestFollow(
            artifactPageAppCloseWaitScript(),
            () => generation === this.closeGeneration,
            () => this.props.closeRequested,
        );
    }

    /**
     * Runs `script` in the guest's page as one long poll after another, calling
     * the handler the owner holds at each answer, until `current` says this
     * follow was retired or the owner stops asking.
     */
    private guestFollow(
        script: string,
        current: () => boolean,
        handler: () => (() => void) | undefined,
    ): void {
        const guest = this.element;
        if (!guest || !this.ready || !handler()) return;
        const listen = (): void => {
            guest.executeJavaScript(script).then(
                () => {
                    if (!current()) return;
                    handler()?.();
                    listen();
                },
                // The document went away; the next one is followed once it is ready.
                () => undefined,
            );
        };
        listen();
    }

    private readonly receive = (step: DesktopPreviewNavigation): void => {
        if (this.guestId === undefined) {
            this.identify();
            if (this.guestId === undefined) {
                if (this.pending.length >= PREVIEW_STEP_BUFFER) this.pending.shift();
                this.pending.push(step);
                return;
            }
            this.drain();
        }
        if (step.guestId !== this.guestId) return;
        this.apply(step);
    };

    /**
     * Learns which guest is this view's, once the element has one. A guest is
     * created a few messages after the element is in the document, so this is
     * asked rather than waited for, and answers nothing until it can.
     */
    private identify(): void {
        const view = this.element;
        if (!view) return;
        try {
            this.guestId = view.getWebContentsId();
        } catch {
            // The guest has not attached yet. The step that prompted this is
            // held, so nothing about the page is lost by asking too early.
        }
    }

    /** Replays what arrived before the guest could be identified, in order. */
    private drain(): void {
        const held = this.pending;
        this.pending = [];
        for (const step of held) if (step.guestId === this.guestId) this.apply(step);
    }

    private apply(step: DesktopPreviewNavigation): void {
        // Anything belonging to a document this guest has already left is news
        // about a page that is gone, and must not land on the one after it.
        if (step.navigationId < this.navigation) return;
        if (step.navigationId > this.navigation) {
            this.navigation = step.navigationId;
            this.refused = false;
        }
        switch (step.phase) {
            case "started":
                // The page on screen stays until this document settles, so a
                // reload does not blink through an empty region.
                return;
            case "responded":
                // Everything a preview serves is a local file: a refused status
                // means there is no page, never an error document worth reading.
                this.refused = step.status >= 400;
                if (this.refused)
                    this.props.previewFailed({
                        kind: "load-failed",
                        source: step.url,
                        status: step.status,
                        ...(step.statusText ? { description: step.statusText } : {}),
                    });
                return;
            case "loaded":
                if (this.refused) return;
                this.props.previewLoaded();
                return;
            case "failed":
                this.props.previewFailed({
                    kind: "load-failed",
                    source: step.url || this.props.source,
                    code: step.code,
                    ...(step.description ? { description: step.description } : {}),
                });
                return;
            case "gone":
                this.props.previewFailed({
                    kind: "renderer-gone",
                    source: step.url || this.props.source,
                    ...(step.reason ? { detail: step.reason } : {}),
                });
                return;
        }
    }

    /**
     * The moment the guest exists. Identification is driven from here rather
     * than only from an arriving step, so a document whose whole life is
     * reported before attachment is still applied instead of sitting in the
     * buffer waiting for a step that never comes.
     */
    private readonly attached = (): void => {
        if (this.guestId !== undefined) return;
        this.identify();
        if (this.guestId !== undefined) this.drain();
    };

    /**
     * A document was committed in the guest, before it is parsed: the moment
     * an artifact's page is given the app's look, so it is drawn in it from
     * its first frame.
     */
    private readonly documentCommitted = (): void => {
        if (this.props.canvas !== "none" || !this.element) return;
        this.styled = true;
        this.styler.documentStarted(this.element);
    };

    /**
     * Every document the guest parses, including each reload. A stylesheet
     * inserted into a guest belongs to the document it was inserted into, so
     * each new one is styled again.
     */
    private readonly documentReady = (): void => {
        // A document whose commit was not reported is styled now instead.
        if (this.props.canvas === "none" && this.element && !this.styled)
            this.styler.documentStarted(this.element);
        this.styled = false;
        // A page laid inline is given the conversation's own colour scheme and
        // laid out at its content height.
        if (this.props.fit && this.element) this.fitter.documentReady(this.element);
        this.ready = true;
        this.escapeFollow();
        this.closeFollow();
        this.pictureFollow();
    };

    private readonly elementApply = (view: HtmlPreviewWebViewElement | null): void => {
        if (view === this.element) return;
        this.element?.removeEventListener("did-attach", this.attached);
        this.element?.removeEventListener("did-navigate", this.documentCommitted);
        this.element?.removeEventListener("dom-ready", this.documentReady);
        this.element = view ?? undefined;
        this.fitter.stop();
        this.styler.stop();
        this.styled = false;
        this.ready = false;
        this.escapeGeneration += 1;
        this.closeGeneration += 1;
        this.pictureGeneration += 1;
        this.element?.addEventListener("did-attach", this.attached);
        this.element?.addEventListener("did-navigate", this.documentCommitted);
        this.element?.addEventListener("dom-ready", this.documentReady);
        // The owner may screenshot or record the page once it has a guest.
        this.props.captureReady?.(
            this.element ? guestCaptureOf(() => view ?? undefined) : undefined,
        );
        // A different element is a different guest, and everything this view
        // believed about a page belongs to the one it no longer holds.
        this.guestId = undefined;
        this.pending = [];
        this.navigation = 0;
        this.refused = false;
    };

    render() {
        const picture = this.state.picture;
        return createElement(
            Fragment,
            null,
            createElement("webview", {
                "data-happy-html-preview-guest": "",
                key: this.props.source,
                partition: this.props.partition,
                // React drops `true` from an attribute it does not know, and the
                // guest reads only whether the attribute is present.
                ...(this.props.popups ? { allowpopups: "" } : {}),
                ref: this.elementApply,
                src: this.props.source,
                webpreferences: "contextIsolation=yes,nodeIntegration=no,sandbox=yes",
            }),
            // Hung on the window's cover lane by `ModalOverlay`, never inside the page's slot.
            picture ? (
                <ModalOverlay key="picture" onDismiss={this.pictureClose} placement="fill">
                    <Lightbox
                        alt={picture.name}
                        caption={picture.name}
                        imageUrl={picture.url}
                        onClose={this.pictureClose}
                    />
                </ModalOverlay>
            ) : null,
        );
    }
}
