import type {
    ConversationEntry,
    HappyAgentWidget,
    HappyAgentWidgetId,
    HappyAgentWidgetMedia,
    HappyAgentWidgetScript,
} from "happy-desktop-state";
import type {
    ConversationInlinePage,
    ConversationInlinePageLocal,
} from "./conversationInlinePages";
import type { HappyAgentActivityCardActions } from "./HappyAgentActivityCard";
import { HappyAgentWidgetCard, HappyAgentWidgetRemoved } from "./HappyAgentWidgetCard";
import type { InlinePageFit } from "./inlinePageFit";
import { GenUiMessage, type GenUiMessageHost } from "./genUi/GenUiMessage";

/** The "Widget removed" line over a deleted widget's snapshot: its 16px line and 8px under it. */
const REMOVED_NOTE = 24;

/**
 * What a transcript needs from its owner to draw the widgets agents
 * presented: the server's widgets as they are now, and where one opens.
 */
export interface ConversationWidgets {
    /** The live widgets the owner's store holds, by id. */
    readonly items: ReadonlyMap<HappyAgentWidgetId, HappyAgentWidget>;
    /** Widgets the server says are deleted or unknown. */
    readonly removed: ReadonlySet<HappyAgentWidgetId>;
    /** Asks the owner's store for these widgets; it never publishes in this call. */
    widgetsRequest(ids: readonly HappyAgentWidgetId[]): void;
    /** A widget's running script, shared with every other place that draws it. */
    widgetScript?(widget: HappyAgentWidget): HappyAgentWidgetScript | undefined;
    /** A widget's pictures and web pages. */
    widgetMedia?(widget: HappyAgentWidget): HappyAgentWidgetMedia;
    /** The public address of the widgets' server; the window's own when absent. */
    readonly serverUrl?: string;
    /** What a widget's buttons can do here. */
    readonly actions?: HappyAgentActivityCardActions;
    /** Opens a widget on the Widgets page. */
    widgetOpen?(id: HappyAgentWidgetId): void;
}

/** Reports the measured content's height each time it changes. */
function measureRef(fit: InlinePageFit) {
    return (node: HTMLDivElement | null) => {
        if (!node) return;
        const observer = new ResizeObserver(() =>
            fit.heightChanged(node.getBoundingClientRect().height),
        );
        observer.observe(node);
        return () => observer.disconnect();
    };
}

/**
 * The row a transcript shows for a `widget_present` call, where the server
 * keeps widgets: the widget's current card, live, under its name. Until it is
 * read, and once it is deleted, the card as it was presented stands for it,
 * with a quiet line naming it once it is gone. Undefined for every other
 * call, which keeps its own row.
 */
export function conversationWidget(
    entry: ConversationEntry,
    rowKey: string,
    local: ConversationInlinePageLocal,
    widgets: ConversationWidgets | undefined,
    host: GenUiMessageHost | undefined,
): ConversationInlinePage | undefined {
    if (entry.kind !== "agentActivity" || entry.activity.kind !== "tool") return undefined;
    const presentation = entry.activity.tool.presentation;
    if (presentation?.type !== "gen_ui" || !presentation.widget || widgets === undefined)
        return undefined;
    const { widgetId, name } = presentation.widget;
    const widget = widgets.items.get(widgetId);
    const removed = widget === undefined && widgets.removed.has(widgetId);
    if (widget === undefined && !removed) widgets.widgetsRequest([widgetId]);
    const height = local.height(rowKey);
    const geometry = {
        placement: "content" as const,
        ...(height === undefined ? {} : { height }),
    };
    const open = widgets.widgetOpen;
    const script = widget && widgets.widgetScript?.(widget);
    const media = widget && widgets.widgetMedia?.(widget);
    return {
        geometry,
        props: {
            title: "",
            glyph: null,
            geometry,
            page: {
                key: rowKey,
                render: (fit) =>
                    widget ? (
                        <div className="conversation-widget">
                            {/* The frame holds the outer box at the row's height, so
                                only a box sized by the card itself can measure it. */}
                            <div className="conversation-widget__measure" ref={measureRef(fit)}>
                                <HappyAgentWidgetCard
                                    name={widget.name}
                                    placement="chat"
                                    frameOwner={`chat:${rowKey}`}
                                    {...(widget.render ? { render: widget.render } : {})}
                                    {...(script ? { script } : {})}
                                    {...(media ? { media } : {})}
                                    {...(widgets.serverUrl === undefined
                                        ? {}
                                        : { serverUrl: widgets.serverUrl })}
                                    {...(widgets.actions ? { actions: widgets.actions } : {})}
                                    {...(open ? { onOpen: () => open(widgetId) } : {})}
                                />
                            </div>
                        </div>
                    ) : (
                        // The card as presented, measured by the message itself.
                        <div className="conversation-widget">
                            {removed ? <HappyAgentWidgetRemoved name={name} /> : null}
                            <GenUiMessage
                                document={presentation.document}
                                {...(presentation.images ? { images: presentation.images } : {})}
                                fit={
                                    removed
                                        ? {
                                              // The note above it is part of the row's height.
                                              heightChanged: (next) =>
                                                  fit.heightChanged(next + REMOVED_NOTE),
                                              failed: fit.failed,
                                          }
                                        : fit
                                }
                                {...(host ? { host } : {})}
                            />
                        </div>
                    ),
            },
            onHeightChange: (next) => local.heightSet(rowKey, next),
            "data-testid": "conversation-widget",
        },
    };
}
