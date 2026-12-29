import { useState, type CSSProperties } from "react";
import { t } from "happy-desktop-i18n";
import type {
    ConversationGenUiDocument,
    HappyAgentWidgetMedia,
    HappyAgentWidgetScript,
} from "happy-desktop-state";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { ConfirmPopover } from "../../ConfirmPopover";
import type { HappyAgentActivityCardActions } from "../../HappyAgentActivityCard";
import { HappyAgentWidgetCard, HappyAgentWidgetCreateCard } from "../../HappyAgentWidgetCard";
import { ScrollArea } from "../../Scrollbar";
import { ArtifactHeader } from "../artifacts/ArtifactHeader";

/** One widget as the Widgets page draws it. */
export interface HappyAgentWidgetsPageEntry {
    readonly id: string;
    readonly name: string;
    readonly description: string;
    /** Absent for a widget that is code alone. */
    readonly render?: ConversationGenUiDocument;
    /** Its running script, shared with every other place that draws it. */
    readonly script?: HappyAgentWidgetScript;
    /** Its pictures and web pages. */
    readonly media?: HappyAgentWidgetMedia;
    /** Whether the reader's shown sidebar space holds it. */
    readonly inSidebar: boolean;
    /** Whether the reader may delete it: its creator, or a server owner. */
    readonly deletable: boolean;
    /** Its deletion was asked for and is not answered yet. */
    readonly deleting: boolean;
}

export interface HappyAgentWidgetsPageProps {
    /** Every live widget, newest updated first. */
    readonly widgets: readonly HappyAgentWidgetsPageEntry[];
    /** True until the server's list has been read once. */
    readonly loading: boolean;
    /** Why the list may be out of date; `null` while it is current. */
    readonly error: string | null;
    /** Why the last deletion failed, until dismissed. */
    readonly failure: string | null;
    readonly onFailureDismiss: () => void;
    /** The widget the reader came to see, such as one opened from the sidebar. */
    readonly focusedId?: string;
    readonly actions?: HappyAgentActivityCardActions;
    /** The server's public address; the window's own when absent. */
    readonly serverUrl?: string;
    /** Asks the Chief of Staff for a widget. */
    readonly onCreate: () => void;
    /** What this server calls its Chief of Staff; the generic name stands while unknown. */
    readonly chiefOfStaffName?: string;
    /** Pins a widget into the shown sidebar space; absent where the sidebar keeps no layout. */
    readonly onSidebarAdd?: (id: string) => void;
    readonly onSidebarRemove?: (id: string) => void;
    readonly onDelete: (id: string) => void;
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly style?: CSSProperties;
}

/**
 * Brings the focused widget into view. One stable function: React calls it
 * again only when another widget becomes the focused one, never on an update.
 */
function focusedReveal(node: HTMLElement | null): void {
    node?.scrollIntoView({ block: "nearest" });
}

/**
 * HappyAgentWidgetsPage — every widget on the server, each its live card
 * with its name and description, newest updated first, after the one
 * standing card that asks the Chief of Staff for a new one. Each widget goes
 * into the sidebar or out of it, and is deleted by those allowed to.
 */
export function HappyAgentWidgetsPage(props: HappyAgentWidgetsPageProps) {
    const count = props.widgets.length;
    const words = t().surfaces.widgets;
    // The widget whose deletion is being confirmed; local to this page.
    const [confirming, confirmingSet] = useState<string | undefined>(undefined);
    return (
        <div
            className={["happy-widgets", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="happy-agent-widgets"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <ArtifactHeader
                className="happy-widgets__header"
                subtitle={props.loading ? t().common.state.loading : words.count({ count })}
                title={words.title}
            />
            {props.error ? (
                <div className="happy-widgets__banner">
                    <Banner tone="danger" title={words.stale}>
                        {props.error}
                    </Banner>
                </div>
            ) : null}
            {props.failure ? (
                <div className="happy-widgets__banner">
                    <Banner
                        onDismiss={props.onFailureDismiss}
                        title={words.deleteFailed}
                        tone="danger"
                    >
                        {props.failure}
                    </Banner>
                </div>
            ) : null}
            <ScrollArea
                className="happy-widgets__scroll"
                viewportClassName="happy-widgets__viewport"
            >
                <div className="happy-widgets__list" role="list">
                    <div className="happy-widgets__item" role="listitem">
                        <HappyAgentWidgetCreateCard
                            {...(props.chiefOfStaffName === undefined
                                ? {}
                                : { chiefOfStaffName: props.chiefOfStaffName })}
                            onCreate={props.onCreate}
                        />
                    </div>
                    {props.widgets.map((widget) => {
                        const focused = widget.id === props.focusedId;
                        return (
                            <div
                                className="happy-widgets__item"
                                data-widget-id={widget.id}
                                key={widget.id}
                                ref={focused ? focusedReveal : undefined}
                                role="listitem"
                            >
                                <HappyAgentWidgetCard
                                    deleting={widget.deleting}
                                    description={widget.description}
                                    focused={focused}
                                    footer={
                                        <>
                                            {props.onSidebarAdd && props.onSidebarRemove ? (
                                                <Button
                                                    disabled={widget.deleting}
                                                    icon="pin"
                                                    onClick={() =>
                                                        widget.inSidebar
                                                            ? props.onSidebarRemove?.(widget.id)
                                                            : props.onSidebarAdd?.(widget.id)
                                                    }
                                                    size="small"
                                                    variant="secondary"
                                                >
                                                    {widget.inSidebar
                                                        ? words.removeFromSidebar
                                                        : words.addToSidebar}
                                                </Button>
                                            ) : null}
                                            {widget.deletable ? (
                                                <span className="happy-widgets__delete">
                                                    <Button
                                                        icon="trash"
                                                        loading={widget.deleting}
                                                        onClick={() => confirmingSet(widget.id)}
                                                        size="small"
                                                        variant="ghost"
                                                    >
                                                        {t().common.action.delete}
                                                    </Button>
                                                    {confirming === widget.id ? (
                                                        <ConfirmPopover
                                                            className="happy-widgets__confirm"
                                                            confirmLabel={words.deleteWidget}
                                                            message={words.deleteMessage}
                                                            onCancel={() =>
                                                                confirmingSet(undefined)
                                                            }
                                                            onConfirm={() => {
                                                                confirmingSet(undefined);
                                                                props.onDelete(widget.id);
                                                            }}
                                                            title={words.deleteTitle({
                                                                name: widget.name,
                                                            })}
                                                            tone="danger"
                                                        />
                                                    ) : null}
                                                </span>
                                            ) : null}
                                        </>
                                    }
                                    {...(widget.media ? { media: widget.media } : {})}
                                    {...(props.serverUrl === undefined
                                        ? {}
                                        : { serverUrl: props.serverUrl })}
                                    name={widget.name}
                                    placement="page"
                                    {...(widget.render ? { render: widget.render } : {})}
                                    {...(widget.script ? { script: widget.script } : {})}
                                    {...(props.actions ? { actions: props.actions } : {})}
                                />
                            </div>
                        );
                    })}
                </div>
            </ScrollArea>
        </div>
    );
}
