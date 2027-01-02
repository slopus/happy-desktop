import type { CSSProperties, ReactNode } from "react";
import { Banner } from "../../Banner";
import { ENTITY_EDIT_MENU_ID, entityEditMenuItem } from "../../EntityEdit";
import type { MenuItem } from "../../Menu";
import { PaneHeader, type PaneHeaderChrome } from "../../PaneControls";
import { PanelHeader } from "../../PanelHeader";
import { t } from "happy-desktop-i18n";

export interface HappyAgentTaskContentPageProps {
    /** What the task is called, or what stands in for it, which its tab shows. */
    name?: string;
    /** The content itself: the editor, or the list. */
    children?: ReactNode;
    /** Said over it once it is no longer the reader's, with its controls gone. */
    gone?: string;
    /** The reader may only look at it, which its `…` says. */
    viewOnly?: boolean;
    /** Opens the picker of its name and picture, from its `…`; absent where there is none. */
    edit?: { readonly disabled: boolean; readonly onOpen: () => void };
    /** The caret was put in the content. */
    onContentFocused?: () => void;
    /** Why the reader's last change was not made. */
    failure?: { readonly message: string; readonly onDismiss: () => void };
    /** What the reader wrote that the server would not take: copying it, or letting it go. */
    unsaved?: { readonly onCopy: () => void; readonly onDismiss: () => void };
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

const STRIP: PaneHeaderChrome = { layout: "strip" };

/**
 * HappyAgentTaskContentPage — what a task holds besides its conversation, as
 * the first tab of that task's side pane: the content alone.
 *
 * It has no header. Its tab names it, and what can be done with it as a whole
 * is behind one `…` at the far end of the strip, where an artifact has its own:
 * Edit, for its name and picture, or, for someone who may not change it, that
 * it is theirs to view only. The strip keeps room for that with `viewLane`.
 * Who else is here and sharing stand over the task's conversation, as any
 * task's do. Only what the reader has lost says so in a bar of its own, where
 * there may be no tab.
 *
 * What goes wrong is said on a card laid over the top of the content, so the
 * page never moves for it.
 */
export function HappyAgentTaskContentPage(props: HappyAgentTaskContentPageProps) {
    const words = t().documents;
    const { edit, gone, onContentFocused } = props;
    const menu: MenuItem[] = [
        ...(edit ? [entityEditMenuItem(edit.disabled)] : []),
        ...(props.viewOnly
            ? [
                  {
                      kind: "item" as const,
                      id: "view-only",
                      label: words.viewOnly,
                      icon: "eye" as const,
                      disabled: true,
                  },
              ]
            : []),
    ];
    return (
        <div
            className={["happy-task-content", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="happy-task-content"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {gone !== undefined ? (
                <PanelHeader
                    className="happy-task-content__header"
                    title={<h1 className="happy-task-content__title">{gone}</h1>}
                />
            ) : menu.length > 0 ? (
                <PaneHeader
                    band
                    chrome={STRIP}
                    label={props.name ?? words.document}
                    menu={menu}
                    onMenuSelect={(id) => {
                        if (id === ENTITY_EDIT_MENU_ID) edit?.onOpen();
                    }}
                    title={props.name ?? words.document}
                />
            ) : null}
            <div
                className="happy-task-content__body"
                {...(onContentFocused ? { onFocus: onContentFocused } : {})}
            >
                {props.children}
                {props.failure || props.unsaved ? (
                    <div className="happy-task-content__notices">
                        {props.unsaved ? (
                            <Banner
                                action={{
                                    label: words.unsaved.copy,
                                    onClick: props.unsaved.onCopy,
                                }}
                                onDismiss={props.unsaved.onDismiss}
                                tone="warning"
                            >
                                {words.unsaved.message}
                            </Banner>
                        ) : null}
                        {props.failure ? (
                            <Banner onDismiss={props.failure.onDismiss} tone="danger">
                                {props.failure.message}
                            </Banner>
                        ) : null}
                    </div>
                ) : null}
            </div>
        </div>
    );
}
