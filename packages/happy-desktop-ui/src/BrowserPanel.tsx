import { useState, type ReactNode } from "react";
import { Banner } from "./Banner";
import { Button } from "./Button";
import { EmptyState } from "./EmptyState";
import { Icon, type IconName } from "./Icon";
import { PaneHeader, type PaneHeaderChrome } from "./PaneControls";
import { Ionicon } from "./vectorIcons/VectorIcon";
import type { InlinePageFit } from "./inlinePageFit";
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
    /** Takes the reader to the address field, to name the page to open, instead of reporting it. */
    readonly address?: true;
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
     * What a tab that has not been anywhere yet shows under its address: the
     * tools it can become, then the pages this browser visited.
     */
    start?: {
        readonly tools: readonly BrowserStartTool[];
        readonly recent: readonly BrowserStartPage[];
        /**
         * What a tool was refused, said under everything the tab offers so
         * nothing it offers moves, until it is dismissed or tried again.
         */
        readonly refused?: BrowserStartRefusal;
    };
    /**
     * The pane header the browser stands under. A lone tab's header is its one
     * row, so the toolbar becomes that row: back, forward, reload and the
     * address taking the free width, then the pane's `⋯` and close. Under a
     * strip, and without a pane, the toolbar is its own row under the strip:
     * nothing floats over a page.
     */
    pane?: PaneHeaderChrome;
    /** Opens the browser's settings, from a gear in the toolbar; absent, no gear. */
    onSettingsOpen?(): void;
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
    const [addressAsked, setAddressAsked] = useState(0);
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

    const lone = props.pane?.layout === "lone";
    // A new tab alone in its pane has gone nowhere yet: its one row is the
    // address, with the start page's choices under it.
    const starting = lone && props.start !== undefined && view.fresh;
    const navigation = (
        <>
            {starting ? null : (
                <>
                    <Button
                        aria-label="Back"
                        disabled={paused || !canGoBack}
                        iconOnly
                        onClick={() => (framed ? frameStep(-1) : controller?.browserBack())}
                        size="small"
                        variant="ghost"
                    >
                        <Ionicon name="arrow-back-outline" size={14} />
                    </Button>
                    <Button
                        aria-label="Forward"
                        disabled={paused || !canGoForward}
                        iconOnly
                        onClick={() => (framed ? frameStep(1) : controller?.browserForward())}
                        size="small"
                        variant="ghost"
                    >
                        <Ionicon name="arrow-forward-outline" size={14} />
                    </Button>
                    <Button
                        aria-label={loading ? "Stop loading" : "Reload"}
                        disabled={paused}
                        iconOnly
                        onClick={() => {
                            if (framed) {
                                if (view.loading)
                                    viewSet((current) => ({ ...current, loading: false }));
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
                </>
            )}
            <TextField
                aria-label="Address and search"
                // Asked for from the start page, the field is drawn anew
                // to take the focus, holding what was typed.
                autoFocus={blank || addressAsked > 0}
                key={addressAsked}
                className="happy-browser-panel__address"
                fullWidth
                leadingIcon={view.address.startsWith("https://") ? "lock" : "globe"}
                onBlur={() => viewSet((current) => ({ ...current, editing: false }))}
                onSubmit={navigate}
                onValueChange={(address) =>
                    viewSet((current) => ({ ...current, address, editing: true }))
                }
                placeholder="Search or enter a URL"
                size="small"
                value={view.address}
            />
        </>
    );
    const devTools = props.inspectable ? (
        <Button
            aria-label="Open developer tools"
            disabled={paused || !controller?.browserDevToolsOpen}
            iconOnly
            onClick={() => controller?.browserDevToolsOpen?.()}
            size="small"
            title="Developer tools"
            variant="ghost"
        >
            <Ionicon name="code-slash-outline" size={14} />
        </Button>
    ) : null;
    const settings = props.onSettingsOpen ? (
        <Button
            aria-label="Browser settings"
            iconOnly
            onClick={props.onSettingsOpen}
            size="small"
            title="Browser settings"
            variant="ghost"
        >
            <Ionicon name="settings-outline" size={14} />
        </Button>
    ) : null;
    const tools =
        devTools || settings ? (
            <>
                {devTools}
                {settings}
            </>
        ) : null;
    return (
        <section
            className="happy-browser-panel"
            data-unavailable={props.unavailable === undefined ? undefined : ""}
            data-closed={props.closed === undefined ? undefined : ""}
            data-happy-desktop-ui="browser-panel"
            data-lone={lone ? "" : undefined}
            hidden={!props.active}
        >
            {lone && props.pane ? (
                <PaneHeader
                    chrome={props.pane}
                    label="Browser"
                    lead={<div className="happy-browser-panel__navigation">{navigation}</div>}
                    tools={tools ?? undefined}
                />
            ) : null}
            {lone ? null : (
                <div
                    className="happy-browser-panel__toolbar"
                    data-happy-desktop-ui="browser-toolbar"
                >
                    {navigation}
                    {tools}
                </div>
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
                {props.start && view.fresh && !view.failure && !props.closed ? (
                    <BrowserStart
                        onAddressAsk={() => setAddressAsked(addressAsked + 1)}
                        onPageOpen={load}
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
                                      ? { action: { label: "Try again", onClick: retry } }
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
 * What can be started, on its own row: a button each, as a task's Activity
 * tab heads its listing with and its new tab shows alone. The one that asks
 * for an address trades the row for an address field of the row's own height,
 * so nothing under it moves; leaving the field empty brings the buttons back.
 */
export function BrowserStartChoices(props: {
    tools: readonly BrowserStartTool[];
    refused?: BrowserStartRefusal;
    onPageOpen: (url: string) => void;
}) {
    const [address, setAddress] = useState<string | null>(null);
    return (
        <nav className="happy-browser-panel__choices" data-happy-desktop-ui="browser-start-choices">
            <div className="happy-browser-panel__choices-row">
                {address === null ? (
                    props.tools.map((tool) => (
                        <Button
                            className="happy-browser-panel__choice"
                            icon={tool.icon}
                            key={tool.id}
                            onClick={tool.address ? () => setAddress("") : tool.onSelect}
                            size="small"
                            variant="secondary"
                        >
                            {tool.label}
                        </Button>
                    ))
                ) : (
                    <TextField
                        aria-label="Address and search"
                        autoFocus
                        className="happy-browser-panel__choice-address"
                        fullWidth
                        leadingIcon="globe"
                        onBlur={() => {
                            if (address.trim() === "") setAddress(null);
                        }}
                        onSubmit={() => {
                            const url = browserAddressResolve(address);
                            if (url === undefined) return;
                            setAddress(null);
                            props.onPageOpen(url);
                        }}
                        onValueChange={setAddress}
                        placeholder="Search or enter a URL"
                        size="small"
                        value={address}
                    />
                )}
            </div>
            {props.refused ? (
                <Banner
                    onDismiss={props.refused.onDismiss}
                    tone="danger"
                    title={props.refused.title}
                >
                    {props.refused.message}
                </Banner>
            ) : null}
        </nav>
    );
}

function BrowserStart(props: {
    tools: readonly BrowserStartTool[];
    recent: readonly BrowserStartPage[];
    refused?: BrowserStartRefusal;
    onPageOpen: (url: string) => void;
    onAddressAsk: () => void;
}) {
    return (
        <nav className="happy-browser-panel__start" data-happy-desktop-ui="browser-start">
            <div className="happy-browser-panel__start-list">
                {props.tools.map((tool) => (
                    <button
                        className="happy-browser-panel__start-row"
                        key={tool.id}
                        onClick={tool.address ? props.onAddressAsk : tool.onSelect}
                        type="button"
                    >
                        <span className="happy-browser-panel__start-icon">
                            <Icon name={tool.icon} size={16} />
                        </span>
                        <span className="happy-browser-panel__start-label">{tool.label}</span>
                    </button>
                ))}
                {props.recent.length > 0 ? (
                    <>
                        <h3 className="happy-browser-panel__start-heading">Recent</h3>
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
                    </>
                ) : null}
            </div>
            {props.refused ? (
                <div
                    className="happy-browser-panel__start-refused"
                    data-happy-desktop-ui="browser-start-refused"
                >
                    <Banner
                        onDismiss={props.refused.onDismiss}
                        tone="danger"
                        title={props.refused.title}
                    >
                        {props.refused.message}
                    </Banner>
                </div>
            ) : null}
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
    if (failure.message) return page("This page could not be loaded", failure.message);
    if (failure.status !== undefined)
        return page(
            "This page isn’t working",
            `${host} could not handle this request${failure.description ? ` (${failure.description})` : ""}.`,
        );
    switch (failure.code) {
        case -105: // ERR_NAME_NOT_RESOLVED
            return page(
                "This site can’t be reached",
                `${host}’s server address could not be found.`,
            );
        case -102: // ERR_CONNECTION_REFUSED
            return page("This site can’t be reached", `${host} refused to connect.`);
        case -104: // ERR_CONNECTION_FAILED
        case -109: // ERR_ADDRESS_UNREACHABLE
            return page("This site can’t be reached", `${host} is unreachable.`);
        case -7: // ERR_TIMED_OUT
        case -118: // ERR_CONNECTION_TIMED_OUT
            return page("This site can’t be reached", `${host} took too long to respond.`);
        case -101: // ERR_CONNECTION_RESET
        case -100: // ERR_CONNECTION_CLOSED
            return page("This site can’t be reached", `The connection to ${host} was interrupted.`);
        case -106: // ERR_INTERNET_DISCONNECTED
            return page("No internet connection", "This computer is offline.");
        case -324: // ERR_EMPTY_RESPONSE
            return page("This page isn’t working", `${host} did not send any data.`);
        case -6: // ERR_FILE_NOT_FOUND
            return page("This page could not be found", `Nothing is served at this address.`);
        case -300: // ERR_INVALID_URL
            return page("That address isn’t valid", "Check the address and try again.");
        default:
            break;
    }
    // The certificate range Chromium reserves for a rejected secure connection.
    if (failure.code !== undefined && failure.code <= -200 && failure.code > -220)
        return page(
            "Your connection isn’t private",
            `The security certificate for ${host} could not be verified.`,
            "lock",
        );
    return page("This page could not be loaded", `${host} did not return a page.`);
}

/** Host label for failure copy; a malformed address is described as typed. */
function browserFailureHost(url: string | undefined): string {
    if (!url) return "This site";
    try {
        return new URL(url).host || url;
    } catch {
        return url;
    }
}

/**
 * Chromium-like omnibox resolution: URL/host first, otherwise a web search.
 * An address in another scheme (`happy://…`, `file://…`) is an address this
 * browser does not open, not words to look up: it is never sent to a search
 * engine, which would hand whatever the address carries to a third party.
 */
function browserAddressResolve(value: string): string | undefined {
    const candidate = value.trim();
    if (!candidate) return undefined;
    try {
        const parsed = new URL(candidate);
        if (parsed.protocol === "http:" || parsed.protocol === "https:") return parsed.href;
    } catch {
        // A host name or search query has no scheme yet.
    }
    if (/^[a-z][a-z0-9+.-]*:\/\//iu.test(candidate)) return undefined;
    if (!/\s/u.test(candidate) && browserHostLike(candidate)) {
        const local = /^(?:localhost|127(?:\.\d{1,3}){3}|\[?::1\]?)(?::\d+)?(?:\/|$)/iu.test(
            candidate,
        );
        try {
            return new URL(`${local ? "http" : "https"}://${candidate}`).href;
        } catch {
            // Fall through to search for malformed host-like text.
        }
    }
    return `https://www.google.com/search?q=${encodeURIComponent(candidate)}`;
}

function browserHostLike(value: string): boolean {
    return (
        /^(?:localhost|(?:\d{1,3}\.){3}\d{1,3}|\[?[a-f0-9:]+\]?)(?::\d+)?(?:\/|$)/iu.test(value) ||
        /^[^\s/]+\.[^\s/]+(?::\d+)?(?:\/|$)/u.test(value)
    );
}
