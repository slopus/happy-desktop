import type {
    ConversationGenUiDocument,
    HappyAgentWidgetMedia,
    HappyAgentWidgetScript,
} from "happy-desktop-state";
import { useCallback, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { t } from "happy-desktop-i18n";
import type { HappyAgentActivityCardActions } from "./HappyAgentActivityCard";
import { Icon } from "./Icon";
import { genUiMessageDocumentParse, genUiMessageLinkSafe } from "./genUi/genUiMessageDocument";
import type { GenUiActionType } from "./genUi/genUiRender";
import { GenUiRenderView, type GenUiActionHandler } from "./genUi/GenUiRenderView";

/**
 * Where a widget card is drawn: `page` on the Widgets page, with its
 * description and controls; `sidebar` as a sidebar entry, its card alone, with
 * no name over it, as narrow as the sidebar; `chat` where an agent presented it.
 */
export type HappyAgentWidgetCardPlacement = "page" | "sidebar" | "chat";

export interface HappyAgentWidgetCardProps {
    readonly name: string;
    /** Shown on the Widgets page only; empty shows nothing. */
    readonly description?: string;
    /** The widget's compiled Gen UI document; absent for one that is code alone. */
    readonly render?: ConversationGenUiDocument;
    /**
     * The widget's running script, shared by every place that draws it. What
     * it draws stands in place of `render`, and it runs while a card is on screen.
     */
    readonly script?: HappyAgentWidgetScript;
    /** The pictures and web pages its documents name; without it each keeps its placeholder. */
    readonly media?: HappyAgentWidgetMedia;
    /** The public address of the widget's server, where its pages are hosted; the window's own when absent. */
    readonly serverUrl?: string;
    readonly placement: HappyAgentWidgetCardPlacement;
    /**
     * Names this card's place among others of the same widget, so its running
     * web pages come back to it when it is drawn anew; its placement when absent.
     */
    readonly frameOwner?: string;
    /** What its buttons can do, from the host; without it every action is drawn unavailable. */
    readonly actions?: HappyAgentActivityCardActions;
    /** Controls under the card, such as the Widgets page's sidebar and delete buttons. */
    readonly footer?: ReactNode;
    /** Opens the widget where it lives; the name is then a control. */
    readonly onOpen?: () => void;
    /** Marks the card as the one the reader came to see. */
    readonly focused?: boolean;
    /** Being deleted: drawn muted, and refusing its controls. */
    readonly deleting?: boolean;
    /** Holds every loop of the card on one frame, for fixtures and screenshots. */
    readonly still?: boolean;
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly style?: CSSProperties;
}

const NO_ACTIONS: ReadonlySet<GenUiActionType> = new Set();
/** The only actions a widget's card may hold: it sends no messages and asks for no secrets. */
const WIDGET_ACTIONS: ReadonlySet<GenUiActionType> = new Set([
    "open",
    "open_link",
    "copy",
    "plugin",
    "billing",
]);

/**
 * What a widget's buttons can do in a host: the host's own actions, narrowed
 * to the ones a widget may hold, and only safe links opened.
 */
export function happyAgentWidgetActions(host: {
    readonly actionsSupported: ReadonlySet<GenUiActionType>;
    readonly onAction: GenUiActionHandler;
}): HappyAgentActivityCardActions {
    const supported = new Set(
        [...host.actionsSupported].filter((type) => WIDGET_ACTIONS.has(type)),
    );
    return {
        actionsSupported: supported,
        onAction: (key, action) => {
            if (!supported.has(action.type)) return;
            if (action.type === "open" && !genUiMessageLinkSafe(action.url)) return;
            return host.onAction(key, action);
        },
    };
}
/* An address that never loads: a picture the card was not given keeps its placeholder. */
const MISSING_FILE = "data:,";

const SUBSCRIBE_NONE = () => () => undefined;
const SCRIPT_NONE = () => undefined;

/** Tells a script whether this card is on screen, for as long as the card is drawn. */
function scriptPlaceFollow(script: HappyAgentWidgetScript, node: HTMLElement): () => void {
    const place = script.placeAdd();
    if (typeof IntersectionObserver === "undefined") {
        place.shownUpdate(true);
        return () => place.remove();
    }
    const observer = new IntersectionObserver((entries) => {
        const last = entries.at(-1);
        if (last) place.shownUpdate(last.isIntersecting);
    });
    observer.observe(node);
    return () => {
        observer.disconnect();
        place.remove();
    };
}

/**
 * HappyAgentWidgetCard — a widget: a named live Gen UI card an agent keeps
 * current. Its name leads, the description follows on the Widgets page, then
 * the agent's own card, drawn as an activity's body is. In the sidebar the card
 * stands alone and its name is only its accessible label.
 *
 * A widget with a script draws its snapshot until the script draws, and keeps
 * the last thing drawn when the script fails.
 */
export function HappyAgentWidgetCard(props: HappyAgentWidgetCardProps) {
    const { script } = props;
    // The script's own store, not the list's: a tick draws this card and nothing around it.
    const drawn = useSyncExternalStore(
        script?.subscribe ?? SUBSCRIBE_NONE,
        script?.get ?? SCRIPT_NONE,
        script?.get ?? SCRIPT_NONE,
    );
    /* Kept by identity: a new ref callback on each render would take the card
       off the screen and put it back, pausing the script every time it draws. */
    const scriptRef = useCallback(
        (node: HTMLElement | null) => {
            if (node && script) return scriptPlaceFollow(script, node);
            return undefined;
        },
        [script],
    );
    // The script draws the sidebar's card apart only while it differs there.
    const scriptRender =
        (props.placement === "sidebar" ? drawn?.sidebar : undefined) ?? drawn?.render;
    const render = scriptRender ?? props.render;
    /** Code alone, and it has not drawn yet; one that cannot says so below. */
    const waiting = render === undefined && drawn !== undefined && drawn.error === null;
    const document = genUiMessageDocumentParse(render);
    /** The card is one web page: it runs to the edges, under the name where that is shown. */
    const { root } = document;
    const flush = root?.type === "box" && root.role === "card" && root.flush;
    const description =
        props.placement === "page" && props.description ? props.description : undefined;
    const title = props.placement !== "sidebar" && (
        <>
            <Icon name="widget" size={14} />
            <span className="happy-agent-widget-card__name">{props.name}</span>
        </>
    );
    return (
        <article
            aria-busy={props.deleting || waiting ? true : undefined}
            aria-label={props.name}
            className={["happy-agent-widget-card", props.className].filter(Boolean).join(" ")}
            data-deleting={props.deleting ? "" : undefined}
            data-flush={flush ? "" : undefined}
            data-focused={props.focused ? "" : undefined}
            data-happy-desktop-ui="happy-agent-widget-card"
            data-placement={props.placement}
            data-testid={props["data-testid"]}
            ref={scriptRef}
            style={props.style}
        >
            {title ? (
                <header className="happy-agent-widget-card__header">
                    {props.onOpen ? (
                        <button
                            aria-label={t().shell.widgetCard.open({ name: props.name })}
                            className="happy-agent-widget-card__title"
                            onClick={props.onOpen}
                            type="button"
                        >
                            {title}
                        </button>
                    ) : (
                        <span className="happy-agent-widget-card__title">{title}</span>
                    )}
                    {description ? (
                        <p className="happy-agent-widget-card__description">{description}</p>
                    ) : null}
                </header>
            ) : null}
            <div
                className="happy-agent-widget-card__body"
                data-happy-desktop-ui="happy-agent-widget-card-body"
            >
                {waiting ? null : (
                    <GenUiRenderView
                        actionsSupported={props.actions?.actionsSupported ?? NO_ACTIONS}
                        document={document}
                        fileUrl={() => MISSING_FILE}
                        frameOwner={props.frameOwner ?? props.placement}
                        inCard
                        {...(props.media ? { media: props.media } : {})}
                        {...(props.serverUrl === undefined ? {} : { serverUrl: props.serverUrl })}
                        {...(props.actions ? { onAction: props.actions.onAction } : {})}
                        {...(script && drawn?.running ? { onWidgetTap: script.tap } : {})}
                        {...(props.still ? { still: true } : {})}
                    />
                )}
            </div>
            {props.footer ? (
                <footer className="happy-agent-widget-card__footer">{props.footer}</footer>
            ) : null}
        </article>
    );
}

export interface HappyAgentWidgetRemovedProps {
    /** The widget's name when it was presented. */
    readonly name: string;
    readonly className?: string;
    readonly "data-testid"?: string;
}

/** HappyAgentWidgetRemoved — where a deleted widget was presented: one quiet line with its name. */
export function HappyAgentWidgetRemoved(props: HappyAgentWidgetRemovedProps) {
    return (
        <div
            className={["happy-agent-widget-removed", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="happy-agent-widget-removed"
            data-testid={props["data-testid"]}
            role="note"
        >
            <Icon name="widget" size={14} />
            <span className="happy-agent-widget-removed__name">{props.name}</span>
            <span className="happy-agent-widget-removed__status">
                {t().shell.widgetCard.removed}
            </span>
        </div>
    );
}

export interface HappyAgentWidgetCreateCardProps {
    readonly onCreate: () => void;
    /** What this server calls its Chief of Staff; the generic name stands while unknown. */
    readonly chiefOfStaffName?: string;
    readonly className?: string;
    readonly "data-testid"?: string;
}

/**
 * HappyAgentWidgetCreateCard — the Widgets page's standing invitation: one
 * dashed card that asks the Chief of Staff for a widget.
 */
export function HappyAgentWidgetCreateCard(props: HappyAgentWidgetCreateCardProps) {
    return (
        <button
            className={["happy-agent-widget-create", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="happy-agent-widget-create"
            data-testid={props["data-testid"]}
            onClick={props.onCreate}
            type="button"
        >
            <span aria-hidden="true" className="happy-agent-widget-create__mark">
                <Icon name="plus" size={16} />
            </span>
            <span className="happy-agent-widget-create__text">
                <span className="happy-agent-widget-create__title">
                    {t().shell.widgetCard.createTitle}
                </span>
                <span className="happy-agent-widget-create__description">
                    {t().shell.widgetCard.createBody({
                        chief: props.chiefOfStaffName ?? t().common.chiefOfStaff,
                    })}
                </span>
            </span>
        </button>
    );
}
