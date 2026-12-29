import { useSyncExternalStore } from "react";
import { t } from "happy-desktop-i18n";
import {
    happyAgentSidebarItemsPlaced,
    type HappyAgentSidebarLayoutSnapshot,
    type HappyAgentSidebarLayoutStore,
    type HappyAgentWidget,
    type HappyAgentWidgetsStore,
} from "happy-desktop-state";
import {
    EmptyState,
    HappyAgentWidgetsPage,
    type HappyAgentActivityCardActions,
} from "happy-desktop-ui";

const SUBSCRIBE_NONE = () => () => undefined;
const LAYOUT_NONE = () => undefined;

/** The sidebar entry a widget stands as. */
export function widgetSidebarKey(id: string): `widget:${string}` {
    return `widget:${id}`;
}

/** Whether the shown space holds a widget: pinned in a widget of it, in its recents, or in a split or folder of either. */
export function widgetInSidebar(layout: HappyAgentSidebarLayoutSnapshot, id: string): boolean {
    return happyAgentSidebarItemsPlaced(layout.space, layout.folders).includes(
        widgetSidebarKey(id),
    );
}

/**
 * The Widgets page of one Happy Cloud server: every widget, live, each going
 * into the reader's shown sidebar space or out of it, and deleted by its
 * creator or a server owner. Its one standing card asks the Chief of Staff
 * for a new widget.
 */
export function HappyAgentWidgetsSurface(props: {
    readonly widgets: HappyAgentWidgetsStore;
    /** The reader's sidebar layout, where the server keeps one; widgets are pinned there. */
    readonly sidebarLayout?: HappyAgentSidebarLayoutStore;
    /** Whether the reader may delete this widget. */
    readonly deletable: (widget: HappyAgentWidget) => boolean;
    readonly focusedId?: string;
    readonly actions?: HappyAgentActivityCardActions;
    /** The server's public address; the window's own when absent. */
    readonly serverUrl?: string | undefined;
    /** What the server calls its Chief of Staff; the generic name stands while unknown. */
    readonly chiefOfStaffName?: string | undefined;
    readonly onCreate: () => void;
}) {
    const list = useSyncExternalStore(
        props.widgets.subscribe,
        props.widgets.get,
        props.widgets.get,
    );
    const sidebar = props.sidebarLayout;
    const layout = useSyncExternalStore(
        sidebar?.subscribe ?? SUBSCRIBE_NONE,
        sidebar?.get ?? LAYOUT_NONE,
        sidebar?.get ?? LAYOUT_NONE,
    );
    if (list.availability === "unsupported")
        return (
            <EmptyState
                description={t().app.widgetsHost.noneDescriptionUpdate}
                icon="widget"
                size="panel"
                title={t().app.widgetsHost.noneTitle}
            />
        );
    return (
        <HappyAgentWidgetsPage
            {...(props.actions ? { actions: props.actions } : {})}
            {...(props.serverUrl === undefined ? {} : { serverUrl: props.serverUrl })}
            error={list.error?.message ?? null}
            failure={list.failure?.message ?? null}
            {...(props.focusedId === undefined ? {} : { focusedId: props.focusedId })}
            loading={list.loading}
            {...(props.chiefOfStaffName === undefined
                ? {}
                : { chiefOfStaffName: props.chiefOfStaffName })}
            onCreate={props.onCreate}
            onDelete={(id) => {
                const widget = [...list.items.values()].find((entry) => entry.id === id);
                if (widget) props.widgets.widgetDelete(widget.id);
            }}
            onFailureDismiss={props.widgets.failureDismiss}
            {...(sidebar
                ? {
                      onSidebarAdd: (id: string) => sidebar.itemPin(widgetSidebarKey(id), "list"),
                      onSidebarRemove: (id: string) => sidebar.itemRemove(widgetSidebarKey(id)),
                  }
                : {})}
            widgets={[...list.items.values()].map((widget) => {
                const script = props.widgets.widgetScript(widget);
                return {
                    id: widget.id,
                    name: widget.name,
                    description: widget.description,
                    ...(widget.render ? { render: widget.render } : {}),
                    ...(script ? { script } : {}),
                    media: props.widgets.widgetMedia(widget),
                    inSidebar: layout !== undefined && widgetInSidebar(layout, widget.id),
                    deletable: props.deletable(widget),
                    deleting: list.deleting.has(widget.id),
                };
            })}
        />
    );
}
