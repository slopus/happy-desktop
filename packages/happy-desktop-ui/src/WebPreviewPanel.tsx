import { t } from "happy-desktop-i18n";
import { useState } from "react";
import {
    browserFailureDescribe,
    type BrowserContentRenderer,
    type BrowserController,
    type BrowserFailure,
} from "./BrowserPanel";
import { Button } from "./Button";
import { EmptyState } from "./EmptyState";
import { PaneHeader, type PaneHeaderChrome } from "./PaneControls";
import { TextField } from "./TextField";
import { Ionicon } from "./vectorIcons/VectorIcon";

export interface WebPreviewPanelProps {
    readonly title: string;
    readonly chrome: PaneHeaderChrome;
    /**
     * The page's fixed origin, such as `http://localhost:5173`. The bar shows
     * its host and port, and only the path and query after it can be changed.
     */
    readonly origin: string;
    /** Where the page opens: a path with its query, starting with `/`. */
    readonly initialPath: string;
    /**
     * The native page. Absent (the blueprint), a frame stands in for it.
     * The host binds it to the preview, whose traffic only it can reach.
     */
    readonly renderContent?: BrowserContentRenderer;
    /** Why the page is closed, when its preview closed; no page is drawn then. */
    readonly closed?: { readonly title: string; readonly description: string };
}

interface WebPreviewView {
    /** The path and query in the field, the reader's draft while `editing`. */
    readonly path: string;
    /** The path and query of the page shown. */
    readonly location: string;
    readonly editing: boolean;
    readonly loading: boolean;
    readonly canGoBack: boolean;
    readonly canGoForward: boolean;
    readonly failure?: BrowserFailure;
}

/** The path, query and fragment of an address on `origin`, or undefined for another origin. */
export function webPreviewPathOf(url: string, origin: string): string | undefined {
    try {
        const parsed = new URL(url);
        return parsed.origin === new URL(origin).origin
            ? `${parsed.pathname}${parsed.search}${parsed.hash}`
            : undefined;
    } catch {
        return undefined;
    }
}

/**
 * The address on `origin` a typed path names. Whatever is typed stays on the
 * origin: a scheme, a host or `//` is read as part of the path, never as
 * another place.
 */
export function webPreviewUrlOf(typed: string, origin: string): string {
    const trimmed = typed.trim();
    const path = trimmed.startsWith("/") ? trimmed.replace(/^\/+/u, "/") : `/${trimmed}`;
    const url = new URL(path, origin);
    return url.origin === new URL(origin).origin ? url.href : new URL("/", origin).href;
}

/**
 * WebPreviewPanel — a web page an agent serves on its computer, shown beside
 * the conversation. Its host and port are the agent's and fixed: the bar names
 * them and lets the reader change only the path and query. Back, forward and
 * reload work as in a browser.
 */
export function WebPreviewPanel(props: WebPreviewPanelProps) {
    const [controller, controllerSet] = useState<BrowserController | undefined>(undefined);
    // The guest's mount address stays put; later navigation goes through the controller.
    const [source] = useState(() => webPreviewUrlOf(props.initialPath, props.origin));
    const [view, viewSet] = useState<WebPreviewView>(() => {
        const path = webPreviewPathOf(source, props.origin) ?? "/";
        return {
            path,
            location: path,
            editing: false,
            loading: true,
            canGoBack: false,
            canGoForward: false,
        };
    });
    const host = new URL(props.origin).host;
    const paused = props.closed !== undefined;
    const load = (url: string) => {
        if (paused) return;
        viewSet((current) => ({ ...current, editing: false, failure: undefined, loading: true }));
        controller?.browserLoad(url);
    };
    const lead = (
        <div className="web-preview-panel__navigation">
            <Button
                aria-label={t().common.action.back}
                disabled={paused || !view.canGoBack}
                iconOnly
                onClick={() => controller?.browserBack()}
                size="small"
                variant="ghost"
            >
                <Ionicon name="arrow-back-outline" size={14} />
            </Button>
            <Button
                aria-label={t().shell.navigation.forward}
                disabled={paused || !view.canGoForward}
                iconOnly
                onClick={() => controller?.browserForward()}
                size="small"
                variant="ghost"
            >
                <Ionicon name="arrow-forward-outline" size={14} />
            </Button>
            <Button
                aria-label={
                    view.loading && !paused
                        ? t().shell.navigation.stopLoading
                        : t().shell.navigation.reload
                }
                disabled={paused}
                iconOnly
                onClick={() => {
                    if (view.loading) controller?.browserStop();
                    else if (view.failure) load(webPreviewUrlOf(view.location, props.origin));
                    else controller?.browserReload();
                }}
                size="small"
                variant="ghost"
            >
                <Ionicon
                    name={view.loading && !paused ? "close-outline" : "reload-outline"}
                    size={14}
                />
            </Button>
            <TextField
                aria-label={t().shell.webPreview.path}
                className="web-preview-panel__address"
                disabled={paused}
                fullWidth
                leadingIcon="globe"
                leadingText={host}
                onBlur={() =>
                    viewSet((current) => ({ ...current, path: current.location, editing: false }))
                }
                onSubmit={() => load(webPreviewUrlOf(view.path, props.origin))}
                onValueChange={(path) =>
                    viewSet((current) => ({ ...current, path, editing: true }))
                }
                placeholder="/"
                size="small"
                value={view.path}
            />
        </div>
    );
    const failure = view.failure && !paused ? browserFailureDescribe(view.failure) : undefined;
    return (
        <section className="web-preview-panel" data-happy-desktop-ui="web-preview-panel">
            <PaneHeader
                chrome={props.chrome}
                className="web-preview-panel__bar"
                label={t().shell.webPreview.title}
                lead={lead}
            >
                <div className="web-preview-panel__content">
                    {props.closed ? (
                        <EmptyState
                            description={props.closed.description}
                            icon="unlink"
                            size="panel"
                            title={props.closed.title}
                        />
                    ) : props.renderContent ? (
                        props.renderContent({
                            source,
                            visible: failure === undefined,
                            browserControllerReady: controllerSet,
                            browserLoadingChanged(loading) {
                                viewSet((current) => ({
                                    ...current,
                                    failure: loading ? undefined : current.failure,
                                    loading,
                                }));
                            },
                            browserLocationChanged(url, canGoBack, canGoForward) {
                                const path = webPreviewPathOf(url, props.origin);
                                viewSet((current) => ({
                                    ...current,
                                    canGoBack,
                                    canGoForward,
                                    ...(path === undefined
                                        ? {}
                                        : {
                                              location: path,
                                              path: current.editing ? current.path : path,
                                          }),
                                }));
                            },
                            browserTitleChanged: () => undefined,
                            browserFailed(next) {
                                viewSet((current) => ({
                                    ...current,
                                    failure: next,
                                    loading: false,
                                }));
                            },
                        })
                    ) : (
                        <iframe
                            className="web-preview-panel__frame"
                            onLoad={() => viewSet((current) => ({ ...current, loading: false }))}
                            referrerPolicy="no-referrer"
                            sandbox="allow-forms allow-scripts"
                            src={source}
                            title={props.title}
                        />
                    )}
                    {failure ? (
                        <div className="web-preview-panel__error" role="alert">
                            <EmptyState
                                action={{
                                    label: t().common.action.tryAgain,
                                    onClick: () =>
                                        load(webPreviewUrlOf(view.location, props.origin)),
                                }}
                                description={failure.description}
                                icon={failure.icon}
                                size="inline"
                                title={failure.title}
                            />
                            <p className="web-preview-panel__error-code">{failure.code}</p>
                        </div>
                    ) : null}
                </div>
            </PaneHeader>
        </section>
    );
}
