import { t } from "happy-desktop-i18n";
import { useState, type ReactNode } from "react";
import { Banner } from "./Banner";
import { Button } from "./Button";
import { EmptyState } from "./EmptyState";
import { Icon, type IconName } from "./Icon";
import { MenuButton } from "./MenuButton";
import { PaneHeader, type PaneHeaderChrome } from "./PaneControls";
import { Tooltip } from "./Tooltip";
import { Ionicon } from "./vectorIcons/VectorIcon";
import type { InlinePageFit } from "./inlinePageFit";
import type { PageCapture } from "./pageCapture";
import type { PageGuestRetention } from "./pageGuest";
import { PageCaptureButtons } from "./PageCaptureButtons";
import { TextField } from "./TextField";

export interface BrowserController {
    browserBack(): void;
    browserForward(): void;
    browserLoad(url: string): void;
    browserReload(): void;
    browserStop(): void;
    /** Opens developer tools for the page alone, where the host allows inspecting it. */
    browserDevToolsOpen?(): void;
    /**
     * Offers the host an address the reader submitted, before the browser
     * loads it or searches for it. The host answers `true` for one that is
     * the app's own rather than a page's, such as a link the app opens on a
     * screen of its own; nothing is loaded or searched for then, and the
     * address never reaches the page, its history or a search engine.
     */
    browserAddressTake?(address: string): boolean;
    /** Screenshots and recordings of the page, where the host's engine can take them. */
    readonly browserCapture?: PageCapture;
}

/**
 * One failed navigation, described by the host in the terms its engine reports.
 * The panel turns this into the page a person reads; the host writes no copy.
 */
export interface BrowserFailure {
    /** Chromium network error code, when the network stack refused the load. */
    readonly code?: number;
    /** Engine failure name (`ERR_NAME_NOT_RESOLVED`) or HTTP status text. */
    readonly description?: string;
    /** HTTP status of a committed response that rendered nothing readable. */
    readonly status?: number;
    /** Host-level explanation when the failure is not the page's own network result. */
    readonly message?: string;
    /** Address that failed, so a commit elsewhere can retire this failure. */
    readonly url?: string;
}

/**
 * Why the page's server refused its traffic: the agent's compute was detached,
 * or the computer it runs on went offline. The tab closes until it is back.
 */
export type BrowserRefusal = "computeDetached" | "computeOffline";

export interface BrowserContentProps {
    /** A host can retain a guest beyond the displaying component's lifetime. */
    readonly retention?: {
        readonly id: string;
        readonly owner: BrowserGuestOwner;
    };
    /** The browser's own start/error page covers the native guest. */
    readonly visible?: boolean;
    /** Where the page's traffic leaves from, and whose profile it runs in. */
    readonly target?: BrowserContentTarget;
    /** Initial location for the Chromium guest. Further navigation uses the controller. */
    readonly source: string;
    browserControllerReady(controller: BrowserController | undefined): void;
    browserLoadingChanged(loading: boolean): void;
    browserLocationChanged(url: string, canGoBack: boolean, canGoForward: boolean): void;
    browserTitleChanged(title: string): void;
    browserFailed(failure: BrowserFailure): void;
    /** The agent's server refused the page because its compute is away. */
    browserRefused?(refusal: BrowserRefusal): void;
    /** The tab's agent named its network; the tab is bound to it from now on. */
    browserNetworkResolved?(networkId: string): void;
    /** The page asked to open another page, which belongs on the same network. */
    browserPopupRequested?(url: string): void;
    /**
     * The page is laid inline into a conversation: the engine lays it out at its
     * content height in the chat's colour scheme, never scrolls inside it, and
     * reports each height. Absent, the page fills the region it is given.
     */
    readonly fit?: InlinePageFit;
    /** A live artifact's page in a view that can go to another place; see `PageGuestRetention`. */
    readonly guest?: PageGuestRetention;
}

/** Where a browser page's traffic leaves from, and whose profile it runs in. */
export type BrowserContentTarget =
    /**
     * A workspace browser tab: owning workspace, host-published Happy Agent
     * route, the agent the tab was opened for, and the network it is bound to
     * once that has been named. Every tab on one network shares its profile.
     */
    | {
          readonly connectionId: string | null;
          readonly workspaceId: string;
          readonly agentId: string;
          readonly networkId?: string;
          readonly artifactId?: undefined;
          readonly local?: undefined;
          readonly computerId?: undefined;
      }
    /**
     * A page a link opened on one computer, through whichever network reaches
     * that computer now. `networkResolve` asks for it, on every open and again
     * once it is gone; it rejects with words for the person. `watch.moved` says
     * that network now leads to another computer or none, until the signal ends.
     */
    | {
          readonly connectionId: string | null;
          readonly computerId: string;
          networkResolve(watch: {
              readonly signal: AbortSignal;
              readonly moved: () => void;
          }): Promise<string>;
          readonly networkId?: undefined;
          readonly artifactId?: undefined;
          readonly local?: undefined;
      }
    /**
     * A page in the person's own profile: loaded directly from this computer,
     * on no agent's network, its cookies and sign-ins kept between visits. A
     * web link opened from Happy itself, such as one clicked in a message,
     * opens here, whatever compute the conversation's agent has.
     */
    | {
          readonly local: true;
          readonly artifactId?: undefined;
          readonly networkId?: undefined;
          readonly computerId?: undefined;
      }
    /**
     * A live artifact's page, on the network the artifact was made on, through
     * that artifact's own restricted proxy, in a browser profile of the
     * artifact's own, shared with no tab, page, or other artifact.
     */
    | {
          readonly connectionId: string | null;
          readonly artifactId: string;
          readonly networkId: string;
          readonly local?: undefined;
          readonly computerId?: undefined;
          /**
           * The agent asked again for the network when Happy Agent no longer
           * knows it; the page is retried only if that agent names the same
           * network. Absent, a missing network fails closed.
           */
          readonly recovery?: { readonly workspaceId: string; readonly agentId: string };
      };

/** One authoritative subscription for all browser lifetimes in a workspace. */
export interface BrowserGuestOwner {
    get(): {
        readonly browserTabs: readonly {
            readonly id: string;
            readonly networkId?: string;
            /** Present while the tab's page is closed; its guest is released. */
            readonly closed?: string;
            /** A reopened page is a new page, never the guest of an earlier one. */
            readonly reopenings: number;
        }[];
    };
    subscribe(listener: () => void): () => void;
}

/** Native browser-content adapter supplied by the host (Electron in production). */
export type BrowserContentRenderer = (props: BrowserContentProps) => ReactNode;

/** One thing a new tab can become instead of a page. */
export interface BrowserStartTool {
    readonly id: string;
    readonly icon: IconName;
    readonly label: string;
    onSelect(): void;
}

/** A tool on a new tab that the host refused: what was not made, and why. */
export interface BrowserStartRefusal {
    readonly title: string;
    readonly message: string;
    onDismiss(): void;
}

/** A page this browser visited, offered again on a new tab. */
export interface BrowserStartPage {
    readonly url: string;
    readonly label: string;
}

export interface BrowserPanelProps {
    /** Keeps inactive browser guests mounted so page/history state survives tab switches. */
    active: boolean;
    initialUrl: string;
    renderContent?: BrowserContentRenderer;
    onLocationChange?(url: string): void;
    onTitleChange?(title: string): void;
    /** Why Happy Agent-bound browser navigation is unavailable while the guest remains mounted. */
    unavailable?: string;
    /**
     * The page is closed, for this reason, and no guest is drawn: what served
     * it went away. The owner opens it again when the reason passes, as a new
     * panel on the address the tab last committed.
     */
    closed?: BrowserClosure;
    /**
     * The page may be inspected — a live artifact's page — so the toolbar
     * keeps a place for developer tools, usable once the host offers them.
     */
    inspectable?: boolean;
    /**
     * Makes a tab that has not been anywhere yet a new tab: a search field over
     * what it can become — a web page first, then these tools — and the pages
     * this browser visited. It has no bar until it is a web page.
     */
    start?: {
        readonly tools: readonly BrowserStartTool[];
        readonly recent: readonly BrowserStartPage[];
        /**
         * Searches for what was typed into the new tab that is not an address,
         * the way the window's own search does. Absent, it is searched for on
         * the web.
         */
        readonly onSearch?: (query: string) => void;
        /**
         * What a tool was refused, said under everything the tab offers so
         * nothing it offers moves, until it is dismissed or tried again.
         */
        readonly refused?: BrowserStartRefusal;
    };
    /**
     * Where the page's traffic leaves from, said quietly at the bar's trailing
     * end: the reader's own profile, or the computer an agent browses from.
     */
    context?: BrowserContext;
    /**
     * The places the page can be browsed from. Given, the context is a menu of
     * them, and choosing one hands it to the owner with the page's address,
     * which opens the page there. Absent, the context only says where it is.
     */
    places?: {
        readonly items: readonly BrowserContext[];
        onSelect(kind: BrowserContext["kind"], url: string | undefined): void;
    };
    /** Opens the page's address in the system's browser. Absent, nothing offers it. */
    onExternalOpen?(url: string): void;
    /**
     * Where a screenshot or recording of the page goes, such as the draft of
     * the conversation beside it. Absent, the bar offers neither.
     */
    capture?: {
        onCaptured(file: File): void;
        /** Where that is, said after "Take a screenshot", such as "for the chat". */
        readonly destination?: string;
    };
    /** Opens the browser's settings. Absent, the bar has no gear. */
    onSettingsOpen?(): void;
    /**
     * A tab that has not been anywhere hands the page it is asked for to its
     * owner instead of loading it, as a new tab whose page the owner opens
     * where it belongs. Absent, the tab loads the page itself.
     */
    onPageOpen?(url: string): void;
}

/** Where a browser tab's pages are browsed from, in the reader's words. */
export interface BrowserContext {
    /** `local` is the reader's own profile on this device; `computer`, an agent's network. */
    readonly kind: "local" | "computer";
    /** "Local", or the computer's name. */
    readonly label: string;
    /** What browsing there means for the page, said by the tag's tooltip. */
    readonly description: string;
    /** The page is a computer link's: its bar keeps the computer's name legible in any width. */
    readonly link?: true;
    /** The computer cannot be reached now: it is offline, or none is attached. */
    readonly away?: true;
    /** A quiet word on its row in the menu of places, such as "Offline". */
    readonly status?: string;
    /** There is no such place to go to now, so its row cannot be chosen. */
    readonly disabled?: true;
}

/** A place's glyph: the reader's own device, an agent's computer, or one that is away. */
function browserPlaceIcon(place: BrowserContext): IconName {
    if (place.away) return "unlink";
    return place.kind === "local" ? "laptop" : "computer";
}

/** Why a browser tab has no page right now, in the reader's words. */
export interface BrowserClosure {
    readonly title: string;
    readonly description: string;
}

interface BrowserViewState {
    readonly address: string;
    /** Where the page is, whatever the address field holds: what a draft gives way to. */
    readonly location: string;
    /**
     * Whether the address is the reader's draft rather than the page's
     * location. A page that commits a redirect or a hash change while the
     * reader is halfway through typing must not replace what they typed; the
     * location is written back once the draft is submitted or abandoned.
     */
    readonly editing: boolean;
    readonly canGoBack: boolean;
    readonly canGoForward: boolean;
    readonly failure?: BrowserFailure;
    readonly loading: boolean;
    /** Whether the tab has not navigated anywhere yet, so it is still a new tab. */
    readonly fresh: boolean;
}

/**
 * The page history of a tab drawn without a host renderer, where an iframe
 * stands in for the guest. A frame does not report a cross-origin page's own
 * navigations, so this history holds the addresses the reader loaded.
 */
interface BrowserFrameHistory {
    readonly entries: readonly string[];
    readonly index: number;
    /** Bumped to load the current entry again. */
    readonly reloads: number;
}

/**
 * The browser's bar is a pane header under a strip: the same bar, with the
 * same hairline under it, every view's header under a strip is. It carries no
 * pane rows or close; the tab in the strip above has those.
 */
const BROWSER_BAR_CHROME: PaneHeaderChrome = { layout: "strip" };

/**
 * Browser panel — compact desktop browser chrome around a host-supplied page
 * renderer. The visual component knows no Electron or IPC API: the host receives
 * a narrow controller/events contract, while Blueprint can supply inert content.
 *
 * The address draft and live navigation affordances are local UI state owned by
 * this reusable surface. Cookies, storage, history, redirects, downloads, and
 * page execution remain entirely inside the host's Chromium guest.
 */
export function BrowserPanel(props: BrowserPanelProps) {
    const [controller, controllerSet] = useState<BrowserController | undefined>(undefined);
    // Keep the guest's mount source stable. Main-frame navigation is imperative;
    // rewriting `src` after every redirect would restart the page.
    const [source] = useState(props.initialUrl);
    // Whether a new tab was made a web page, which brings its bar.
    const [webPicked, webPickedSet] = useState(false);
    // A tab opened on nothing has nothing to read, so the address is the one
    // thing on it worth typing into, and it takes the caret as the tab opens —
    // the way a browser's new tab hands its omnibox to the reader.
    const blank = props.initialUrl === "about:blank";
    const [view, viewSet] = useState<BrowserViewState>({
        address: blank ? "" : props.initialUrl,
        location: blank ? "" : props.initialUrl,
        editing: false,
        canGoBack: false,
        canGoForward: false,
        loading: !blank,
        fresh: blank,
    });
    const [frame, frameSet] = useState<BrowserFrameHistory>({
        entries: blank ? [] : [props.initialUrl],
        index: blank ? -1 : 0,
        reloads: 0,
    });
    const framed = props.renderContent === undefined;
    // A closed page and an unavailable Happy Agent both leave nothing to navigate.
    const paused = props.unavailable !== undefined || props.closed !== undefined;
    // A closed page has no guest, so nothing it started is still loading.
    const loading = view.loading && props.closed === undefined;
    const canGoBack = framed ? frame.index > 0 : view.canGoBack;
    const canGoForward = framed ? frame.index < frame.entries.length - 1 : view.canGoForward;

    const load = (url: string) => {
        if (paused) return;
        if (view.fresh && props.onPageOpen) {
            props.onPageOpen(url);
            return;
        }
        viewSet((current) => ({
            ...current,
            address: url,
            editing: false,
            failure: undefined,
            loading: true,
            fresh: false,
        }));
        if (!framed) {
            controller?.browserLoad(url);
            return;
        }
        frameSet((current) => ({
            entries: [...current.entries.slice(0, current.index + 1), url],
            index: current.index + 1,
            reloads: current.reloads,
        }));
        viewSet((current) => ({ ...current, location: url }));
        props.onLocationChange?.(url);
    };

    const frameStep = (step: number) => {
        const url = frame.entries[frame.index + step];
        if (url === undefined) return;
        frameSet((current) => ({ ...current, index: current.index + step }));
        viewSet((current) => ({
            ...current,
            address: url,
            location: url,
            editing: false,
            loading: true,
        }));
        props.onLocationChange?.(url);
    };

    const navigate = () => {
        const typed = view.address.trim();
        const url = browserAddressResolve(view.address);
        // An address that is the app's own goes to the host as it was typed,
        // and as the browser would have read it, before anything is loaded or
        // searched for. The field returns to the page's location, so what was
        // typed is not left in it.
        const take = controller?.browserAddressTake;
        if (take && typed && (take(typed) || (url !== undefined && take(url)))) {
            viewSet((current) => ({ ...current, address: current.location, editing: false }));
            return;
        }
        if (url) load(url);
    };

    const retry = () => {
        const url = view.failure?.url ?? browserAddressResolve(view.address);
        if (url) load(url);
    };

    // A new tab offers what it can become, and has no bar until it is a page.
    const starting =
        props.start !== undefined && view.fresh && !webPicked && props.closed === undefined;
    const location = view.location;
    const navigation = (
        <div className="happy-browser-panel__navigation">
            {props.context ? (
                <Tooltip align="start" label={props.context.description} placement="bottom">
                    {props.places ? (
                        <MenuButton
                            className="happy-browser-panel__places"
                            data-testid="browser-places"
                            icon={browserPlaceIcon(props.context)}
                            items={props.places.items.map((place) => ({
                                kind: "item",
                                id: place.kind,
                                label: place.label,
                                icon: browserPlaceIcon(place),
                                checked: place.kind === props.context?.kind,
                                ...(place.status === undefined ? {} : { detail: place.status }),
                                ...(place.disabled && place.kind !== props.context?.kind
                                    ? { disabled: true }
                                    : {}),
                            }))}
                            label={t().shell.browser.browsedFrom({ place: props.context.label })}
                            menuLabel={t().shell.browser.browseFrom}
                            onSelect={(id) => {
                                const place = props.places?.items.find((item) => item.kind === id);
                                if (!place || place.kind === props.context?.kind) return;
                                // A page that failed never became the location.
                                props.places?.onSelect(
                                    place.kind,
                                    (view.failure?.url ?? view.location) || undefined,
                                );
                            }}
                            overlay
                            text={props.context.label}
                            trailingIcon="chevron-down"
                        />
                    ) : (
                        <span
                            className="happy-browser-panel__context"
                            data-happy-desktop-ui="browser-context"
                            data-kind={props.context.kind}
                        >
                            <Icon name={browserPlaceIcon(props.context)} size={12} />
                            <span className="happy-browser-panel__context-label">
                                {props.context.label}
                            </span>
                        </span>
                    )}
                </Tooltip>
            ) : null}

            <Button
                aria-label={t().common.action.back}
                disabled={paused || !canGoBack}
                iconOnly
                onClick={() => (framed ? frameStep(-1) : controller?.browserBack())}
                size="small"
                variant="ghost"
            >
                <Ionicon name="arrow-back-outline" size={14} />
            </Button>
            <Button
                aria-label={t().shell.navigation.forward}
                disabled={paused || !canGoForward}
                iconOnly
                onClick={() => (framed ? frameStep(1) : controller?.browserForward())}
                size="small"
                variant="ghost"
            >
                <Ionicon name="arrow-forward-outline" size={14} />
            </Button>
            <Button
                aria-label={
                    loading ? t().shell.navigation.stopLoading : t().shell.navigation.reload
                }
                disabled={paused || view.fresh}
                iconOnly
                onClick={() => {
                    if (framed) {
                        if (view.loading) viewSet((current) => ({ ...current, loading: false }));
                        else if (frame.index >= 0) {
                            frameSet((current) => ({
                                ...current,
                                reloads: current.reloads + 1,
                            }));
                            viewSet((current) => ({ ...current, loading: true }));
                        }
                    } else if (view.loading) controller?.browserStop();
                    // A failed navigation may never have committed, so its
                    // history entry cannot be reloaded — load the address again.
                    else if (view.failure) retry();
                    else controller?.browserReload();
                }}
                size="small"
                variant="ghost"
            >
                <Ionicon name={loading ? "close-outline" : "reload-outline"} size={14} />
            </Button>
            <TextField
                aria-label={t().shell.browser.addressAndSearch}
                // A tab opened on nothing has only its address to offer, which
                // takes the caret as the bar appears, the way a browser's new
                // tab hands its omnibox to the reader.
                autoFocus={blank && view.fresh}
                className="happy-browser-panel__address"
                fullWidth
                leadingIcon={view.address.startsWith("https://") ? "lock" : "globe"}
                onBlur={() => viewSet((current) => ({ ...current, editing: false }))}
                onSubmit={navigate}
                onValueChange={(address) =>
                    viewSet((current) => ({ ...current, address, editing: true }))
                }
                placeholder={t().shell.browser.searchOrUrl}
                size="small"
                value={view.address}
            />
        </div>
    );
    const tools = (
        <>
            {props.capture && !framed ? (
                <PageCaptureButtons
                    {...(controller?.browserCapture ? { capture: controller.browserCapture } : {})}
                    {...(props.capture.destination
                        ? { destination: props.capture.destination }
                        : {})}
                    disabled={paused || view.fresh || view.failure !== undefined}
                    onCaptured={props.capture.onCaptured}
                />
            ) : null}
            {props.inspectable ? (
                <Tooltip label={t().shell.browser.developerTools} placement="bottom">
                    <Button
                        aria-label={t().shell.browser.openDeveloperTools}
                        disabled={paused || !controller?.browserDevToolsOpen}
                        iconOnly
                        onClick={() => controller?.browserDevToolsOpen?.()}
                        size="small"
                        variant="ghost"
                    >
                        <Ionicon name="code-slash-outline" size={14} />
                    </Button>
                </Tooltip>
            ) : null}
            {props.onExternalOpen ? (
                <Tooltip align="end" label={t().shell.browser.openInYourBrowser} placement="bottom">
                    <Button
                        aria-label={t().shell.browser.openInYourBrowser}
                        disabled={location === ""}
                        iconOnly
                        onClick={() => props.onExternalOpen?.(location)}
                        size="small"
                        variant="ghost"
                    >
                        <Ionicon name="open-outline" size={14} />
                    </Button>
                </Tooltip>
            ) : null}
            {props.onSettingsOpen ? (
                <Tooltip align="end" label={t().shell.browser.settings} placement="bottom">
                    <Button
                        aria-label={t().shell.browser.settings}
                        iconOnly
                        onClick={() => props.onSettingsOpen?.()}
                        size="small"
                        variant="ghost"
                    >
                        <Ionicon name="settings-outline" size={14} />
                    </Button>
                </Tooltip>
            ) : null}
        </>
    );
    return (
        <section
            className="happy-browser-panel"
            data-unavailable={props.unavailable === undefined ? undefined : ""}
            data-closed={props.closed === undefined ? undefined : ""}
            data-computer-link={props.context?.link ? "" : undefined}
            data-happy-desktop-ui="browser-panel"
            hidden={!props.active}
        >
            {/* The browser's own bar: the row under the tab, the bar every
                view's header under a strip is. */}
            {starting ? null : (
                <PaneHeader
                    chrome={BROWSER_BAR_CHROME}
                    className="happy-browser-panel__bar"
                    label={t().shell.browser.title}
                    lead={navigation}
                    tools={tools}
                />
            )}
            {props.unavailable ? (
                <div
                    className="happy-browser-panel__unavailable"
                    data-happy-desktop-ui="browser-unavailable"
                    role="status"
                >
                    {props.unavailable}
                </div>
            ) : null}
            <div className="happy-browser-panel__content" data-happy-desktop-ui="browser-content">
                {props.closed ? (
                    // Nothing is drawn for a page whose server went away: the
                    // reason takes the whole region until the owner reopens it.
                    <div
                        className="happy-browser-panel__error"
                        data-happy-desktop-ui="browser-closed"
                        role="status"
                    >
                        <EmptyState
                            description={props.closed.description}
                            icon="unlink"
                            size="inline"
                            title={props.closed.title}
                        />
                    </div>
                ) : props.renderContent ? (
                    props.renderContent({
                        source,
                        visible: !view.failure && !view.fresh,
                        browserControllerReady(next) {
                            controllerSet(next);
                        },
                        browserLoadingChanged(loading) {
                            // A new navigation retires the previous error page;
                            // finishing one must not, because the failure that
                            // produced it is reported before loading stops.
                            viewSet((current) => ({
                                ...current,
                                failure: loading ? undefined : current.failure,
                                loading,
                            }));
                        },
                        browserLocationChanged(url, canGoBack, canGoForward) {
                            viewSet((current) => ({
                                ...current,
                                // The page's location, unless the reader is in
                                // the middle of typing over it.
                                address: current.editing
                                    ? current.address
                                    : url === "about:blank"
                                      ? ""
                                      : url,
                                location: url === "about:blank" ? "" : url,
                                canGoBack,
                                canGoForward,
                                // The guest keeps reporting the failed address
                                // after a failure; only a different document
                                // means there is something to show again.
                                failure:
                                    current.failure?.url && current.failure.url !== url
                                        ? undefined
                                        : current.failure,
                            }));
                            props.onLocationChange?.(url);
                        },
                        browserTitleChanged(title) {
                            props.onTitleChange?.(title);
                        },
                        browserFailed(failure) {
                            if (props.unavailable !== undefined) return;
                            viewSet((current) => ({
                                ...current,
                                failure,
                                loading: false,
                            }));
                        },
                    })
                ) : frame.entries[frame.index] !== undefined ? (
                    // Without the host's guest the page is framed instead, which
                    // a site may refuse; the frame then stays blank.
                    <iframe
                        className="happy-browser-panel__frame"
                        key={`${String(frame.index)}:${String(frame.reloads)}`}
                        onLoad={() => viewSet((current) => ({ ...current, loading: false }))}
                        referrerPolicy="no-referrer"
                        sandbox="allow-forms allow-popups allow-scripts"
                        src={frame.entries[frame.index]}
                        title={view.address}
                    />
                ) : null}
                {starting && props.start && !view.failure ? (
                    <BrowserStart
                        onPageOpen={load}
                        onSubmit={(typed) => {
                            const value = typed.trim();
                            const url = browserAddressUrl(value);
                            // An address that is the app's own goes to the
                            // host, as in the bar.
                            const take = controller?.browserAddressTake;
                            if (take && (take(value) || (url !== undefined && take(url)))) return;
                            if (url !== undefined) load(url);
                            else if (BROWSER_SCHEME.test(value)) return;
                            else if (props.start?.onSearch) props.start.onSearch(value);
                            else load(browserSearchUrl(value));
                        }}
                        onWebPick={() => webPickedSet(true)}
                        recent={props.start.recent}
                        {...(props.start.refused ? { refused: props.start.refused } : {})}
                        tools={props.start.tools}
                    />
                ) : null}
                {view.failure && !props.closed
                    ? ((page) => (
                          <div
                              className="happy-browser-panel__error"
                              data-happy-desktop-ui="browser-error"
                              role="alert"
                          >
                              <EmptyState
                                  {...(props.unavailable === undefined
                                      ? {
                                            action: {
                                                label: t().common.action.tryAgain,
                                                onClick: retry,
                                            },
                                        }
                                      : {})}
                                  description={page.description}
                                  icon={page.icon}
                                  // Content-sized, so the raw engine code stays
                                  // grouped under the action instead of being
                                  // pushed to the bottom of a filled region.
                                  size="inline"
                                  title={page.title}
                              />
                              <p
                                  className="happy-browser-panel__error-code"
                                  data-happy-desktop-ui="browser-error-code"
                              >
                                  {page.code}
                              </p>
                          </div>
                      ))(browserFailureDescribe(view.failure))
                    : null}
            </div>
        </section>
    );
}

/**
 * A new tab: a search field that also takes an address, then what the tab can
 * become — a web page, which brings the bar, and the host's tools — then the
 * pages this browser visited. It sits a little above the middle of the region,
 * where a reader's eye lands on a blank page, and scrolls when the pane is short.
 */
function BrowserStart(props: {
    tools: readonly BrowserStartTool[];
    recent: readonly BrowserStartPage[];
    refused?: BrowserStartRefusal;
    onPageOpen: (url: string) => void;
    onSubmit: (typed: string) => void;
    onWebPick: () => void;
}) {
    const [query, querySet] = useState("");
    const tiles: readonly BrowserStartTool[] = [
        { id: "page", icon: "globe", label: t().shell.browser.webPage, onSelect: props.onWebPick },
        ...props.tools,
    ];
    return (
        <nav className="happy-browser-panel__start" data-happy-desktop-ui="browser-start">
            <div className="happy-browser-panel__start-column">
                <TextField
                    aria-label={t().shell.browser.searchOrUrl}
                    autoFocus
                    className="happy-browser-panel__start-search"
                    fullWidth
                    leadingIcon="search"
                    onSubmit={() => {
                        if (query.trim() !== "") props.onSubmit(query);
                    }}
                    onValueChange={querySet}
                    placeholder={t().shell.browser.searchOrUrl}
                    size="large"
                    value={query}
                />
                <section className="happy-browser-panel__start-section">
                    <h3 className="happy-browser-panel__start-heading">{t().common.action.open}</h3>
                    <div className="happy-browser-panel__start-tiles">
                        {tiles.map((tool) => (
                            <button
                                className="happy-browser-panel__start-tile"
                                data-happy-desktop-ui="browser-start-tile"
                                key={tool.id}
                                onClick={tool.onSelect}
                                type="button"
                            >
                                <Icon name={tool.icon} size={16} />
                                <span className="happy-browser-panel__start-label">
                                    {tool.label}
                                </span>
                            </button>
                        ))}
                    </div>
                </section>
                {props.recent.length > 0 ? (
                    <section className="happy-browser-panel__start-section">
                        <h3 className="happy-browser-panel__start-heading">
                            {t().shell.browser.recent}
                        </h3>
                        <div className="happy-browser-panel__start-list">
                            {props.recent.map((page) => (
                                <button
                                    className="happy-browser-panel__start-row"
                                    key={page.url}
                                    onClick={() => props.onPageOpen(page.url)}
                                    title={page.url}
                                    type="button"
                                >
                                    <span className="happy-browser-panel__start-icon">
                                        <Icon name="globe" size={16} />
                                    </span>
                                    <span className="happy-browser-panel__start-label">
                                        {page.label}
                                    </span>
                                </button>
                            ))}
                        </div>
                    </section>
                ) : null}
                {props.refused ? (
                    <Banner
                        onDismiss={props.refused.onDismiss}
                        tone="danger"
                        title={props.refused.title}
                    >
                        {props.refused.message}
                    </Banner>
                ) : null}
            </div>
        </nav>
    );
}

export interface BrowserFailurePage {
    readonly code: string;
    readonly description: string;
    readonly icon: IconName;
    readonly title: string;
}

/**
 * Turn one engine-level failure into the page a person reads. The wording
 * follows the browser conventions people already know, names the host that
 * failed, and always ends with the raw engine code so a developer debugging a
 * local service still sees exactly what Chromium reported.
 */
export function browserFailureDescribe(failure: BrowserFailure): BrowserFailurePage {
    const host = browserFailureHost(failure.url);
    const code =
        failure.status !== undefined
            ? `HTTP ERROR ${failure.status}`
            : (failure.description ?? (failure.code !== undefined ? `ERROR ${failure.code}` : ""));
    const page = (title: string, description: string, icon: IconName = "globe") => ({
        code,
        description,
        icon,
        title,
    });
    const words = t().shell.browserError;
    if (failure.message) return page(words.notLoaded, failure.message);
    if (failure.status !== undefined)
        return page(
            words.notWorking,
            failure.description
                ? words.requestFailedWith({ host, detail: failure.description })
                : words.requestFailed({ host }),
        );
    switch (failure.code) {
        case -105: // ERR_NAME_NOT_RESOLVED
            return page(words.unreachable, words.nameNotResolved({ host }));
        case -102: // ERR_CONNECTION_REFUSED
            return page(words.unreachable, words.refused({ host }));
        case -104: // ERR_CONNECTION_FAILED
        case -109: // ERR_ADDRESS_UNREACHABLE
            return page(words.unreachable, words.addressUnreachable({ host }));
        case -7: // ERR_TIMED_OUT
        case -118: // ERR_CONNECTION_TIMED_OUT
            return page(words.unreachable, words.timedOut({ host }));
        case -101: // ERR_CONNECTION_RESET
        case -100: // ERR_CONNECTION_CLOSED
            return page(words.unreachable, words.interrupted({ host }));
        case -106: // ERR_INTERNET_DISCONNECTED
            return page(words.offlineTitle, words.offline);
        case -324: // ERR_EMPTY_RESPONSE
            return page(words.notWorking, words.emptyResponse({ host }));
        case -6: // ERR_FILE_NOT_FOUND
            return page(words.notFound, words.nothingServed);
        case -300: // ERR_INVALID_URL
            return page(words.invalidAddress, words.checkAddress);
        default:
            break;
    }
    // The certificate range Chromium reserves for a rejected secure connection.
    if (failure.code !== undefined && failure.code <= -200 && failure.code > -220)
        return page(words.notPrivate, words.certificate({ host }), "lock");
    return page(words.notLoaded, words.noPage({ host }));
}

/** Host label for failure copy; a malformed address is described as typed. */
function browserFailureHost(url: string | undefined): string {
    if (!url) return t().shell.browserError.thisSite;
    try {
        return new URL(url).host || url;
    } catch {
        return url;
    }
}

/** An address in a scheme of its own (`happy://…`, `file://…`). */
const BROWSER_SCHEME = /^[a-z][a-z0-9+.-]*:\/\//iu;

/**
 * Chromium-like omnibox resolution: URL/host first, otherwise a web search.
 * An address in another scheme (`happy://…`, `file://…`) is an address this
 * browser does not open, not words to look up: it is never sent to a search
 * engine, which would hand whatever the address carries to a third party.
 */
function browserAddressResolve(value: string): string | undefined {
    const candidate = value.trim();
    if (!candidate) return undefined;
    const url = browserAddressUrl(candidate);
    if (url !== undefined) return url;
    if (BROWSER_SCHEME.test(candidate)) return undefined;
    return browserSearchUrl(candidate);
}

/** The web page an address names, when it names one: a web URL or a host. */
function browserAddressUrl(candidate: string): string | undefined {
    if (!candidate) return undefined;
    try {
        const parsed = new URL(candidate);
        if (parsed.protocol === "http:" || parsed.protocol === "https:") return parsed.href;
    } catch {
        // A host name or search query has no scheme yet.
    }
    if (BROWSER_SCHEME.test(candidate)) return undefined;
    if (!/\s/u.test(candidate) && browserHostLike(candidate)) {
        const local = /^(?:localhost|127(?:\.\d{1,3}){3}|\[?::1\]?)(?::\d+)?(?:\/|$)/iu.test(
            candidate,
        );
        try {
            return new URL(`${local ? "http" : "https"}://${candidate}`).href;
        } catch {
            // Malformed host-like text is not an address.
        }
    }
    return undefined;
}

/** Words looked up on the web. */
function browserSearchUrl(query: string): string {
    return `https://www.google.com/search?q=${encodeURIComponent(query)}`;
}

function browserHostLike(value: string): boolean {
    return (
        /^(?:localhost|(?:\d{1,3}\.){3}\d{1,3}|\[?[a-f0-9:]+\]?)(?::\d+)?(?:\/|$)/iu.test(value) ||
        /^[^\s/]+\.[^\s/]+(?::\d+)?(?:\/|$)/u.test(value)
    );
}
