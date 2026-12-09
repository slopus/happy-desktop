import type { CSSProperties, ReactNode } from "react";
import { Button } from "./Button";
import { CompactActivityRow } from "./CompactActivityRow";
import { MediaImageTile } from "./ConversationMedia";
import { Icon, type IconName } from "./Icon";
import { localAgoTime, type LocalTimeZone } from "./localTime";
import { ScrollArea } from "./Scrollbar";
import { TabbedPane } from "./TabbedPane";
import type { TabItem } from "./Tabs";
import { thumbhashDataUrl } from "./thumbhashDataUrl";

/** What leads an attachment's row: its own picture, or its kind's glyph. */
export type ChatAttachmentPreview =
    | { readonly type: "picture"; readonly url: string; readonly thumbhash?: string }
    | { readonly type: "icon"; readonly icon: IconName };

/** One thing sent in the chat, as its row reads. */
export interface ChatAttachmentRow {
    readonly id: string;
    /** Its name or title. */
    readonly title: string;
    /** What it is, in a word or two: "Image", "HTML", "PDF". */
    readonly kind: string;
    readonly preview: ChatAttachmentPreview;
    /** When it was sent, in Unix milliseconds; absent where the chat does not say. */
    readonly at?: number;
    /** One more fact told after its time, such as its size. */
    readonly detail?: string;
}

export interface ChatAttachmentsPanelProps {
    /** Everything sent in the chat, newest first. */
    readonly rows: readonly ChatAttachmentRow[];
    /** The row that is open. */
    readonly selectedId?: string;
    /** The moment every row's time is told against. */
    readonly now: number;
    readonly zone?: LocalTimeZone;
    readonly onRowOpen: (id: string) => void;
    /** Supplying it gives the header its close control. */
    readonly onClose?: () => void;
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly style?: CSSProperties;
}

/** The column's one tab, named and marked as the side pane's Activity is. */
const CHAT_ATTACHMENTS_TAB: TabItem = { id: "activity", icon: "feed", label: "Activity" };

function previewOf(preview: ChatAttachmentPreview) {
    if (preview.type === "icon") return <Icon name={preview.icon} size={16} />;
    return (
        <MediaImageTile
            alt=""
            className="happy-chat-attachments__picture"
            fit="cover"
            height={36}
            {...(preview.thumbhash === undefined
                ? {}
                : { placeholderUrl: thumbhashDataUrl(preview.thumbhash) })}
            still
            url={preview.url}
            width={36}
        />
    );
}

/**
 * C-393 ChatAttachmentsPanel — everything a chat has sent that opens again:
 * artifacts, attached files and pictures, and what tool calls presented. One
 * flat list, newest first, under a strip with one Activity tab laid out as
 * the side pane's own, in a narrow column beside it; the tab's close control
 * closes the column. Its rows are the Activity tab's rows, a preview in
 * place of their mark, and the open one wears the listing's selected fill.
 *
 * It renders what it is handed and reports each act upward.
 */
export function ChatAttachmentsPanel(props: ChatAttachmentsPanelProps) {
    return (
        <aside
            aria-label="Activity"
            className={["happy-chat-attachments", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="chat-attachments"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {/* The side pane's own strip, with its one Activity tab: the same
                height, tab, and close control the pane beside it wears. */}
            <TabbedPane
                activeId={CHAT_ATTACHMENTS_TAB.id}
                closeLabel="Close"
                closePresentation="overlay"
                {...(props.onClose ? { onClose: props.onClose } : {})}
                onSelect={() => undefined}
                overflowFade
                size="medium"
                tabSizing="content"
                tabs={[{ ...CHAT_ATTACHMENTS_TAB, closable: props.onClose !== undefined }]}
            >
                <ScrollArea
                    axes="both"
                    className="happy-agent-activity-panel-scroll"
                    data-happy-desktop-ui="chat-attachments-scroll"
                    viewportClassName="happy-agent-activity-panel-scroll__viewport"
                >
                    <div className="happy-agent-activity-panel-scroll__content">
                        <section
                            className="happy-agent-activity"
                            data-happy-desktop-ui="chat-attachments-list"
                            data-placement="panel"
                        >
                            {props.rows.length === 0 ? (
                                <p className="happy-agent-activity__empty">
                                    Nothing has been sent in this chat yet.
                                </p>
                            ) : (
                                <ul className="happy-agent-activity__list">
                                    {props.rows.map((row) => {
                                        const when =
                                            row.at === undefined
                                                ? undefined
                                                : localAgoTime(row.at, props.now, props.zone);
                                        const meta = [
                                            row.kind,
                                            ...(when === undefined ? [] : [when]),
                                            ...(row.detail === undefined ? [] : [row.detail]),
                                        ];
                                        return (
                                            <li
                                                className="happy-chat-attachments__item"
                                                data-happy-desktop-ui="chat-attachment"
                                                key={row.id}
                                            >
                                                <CompactActivityRow
                                                    accessibleLabel={`${row.kind} ${row.title}`}
                                                    arguments={[row.title]}
                                                    icon="paperclip"
                                                    meta={meta}
                                                    onClick={() => props.onRowOpen(row.id)}
                                                    placement="panel"
                                                    preview={previewOf(row.preview)}
                                                    selected={row.id === props.selectedId}
                                                />
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </section>
                    </div>
                </ScrollArea>
            </TabbedPane>
        </aside>
    );
}

/**
 * A pane with the attachments sidebar standing at its trailing edge: what
 * the pane shows keeps the rest of its width. Without `attachments` the pane
 * takes it all, and its content stays where it is in the tree, so opening
 * and closing the sidebar remounts nothing.
 */
export function ChatAttachmentsBeside(props: {
    readonly children: ReactNode;
    readonly attachments?: ReactNode;
}) {
    return (
        <div
            className="happy-chat-attachments-beside"
            data-happy-desktop-ui="chat-attachments-beside"
            data-open={props.attachments === undefined ? undefined : ""}
        >
            <div className="happy-chat-attachments-beside__main">{props.children}</div>
            {props.attachments}
        </div>
    );
}
