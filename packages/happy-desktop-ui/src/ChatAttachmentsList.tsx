import type { CSSProperties, ReactNode } from "react";
import { CompactActivityRow } from "./CompactActivityRow";
import { MediaImageTile } from "./ConversationMedia";
import type { ChatAttachmentPreview, ChatAttachmentRow } from "./ChatAttachmentsPanel";
import { Icon } from "./Icon";
import { localAgoTime, type LocalTimeZone } from "./localTime";
import { thumbhashDataUrl } from "./thumbhashDataUrl";

export interface ChatAttachmentsListProps {
    /** Everything sent in the chat, newest first. */
    readonly rows: readonly ChatAttachmentRow[];
    /** The row that is open. */
    readonly selectedId?: string;
    /** The moment every row's time is told against. */
    readonly now: number;
    readonly zone?: LocalTimeZone;
    readonly onRowOpen: (id: string) => void;
    /** Sets the list apart from what leads Activity above it, such as a `HappyAgentActivityHeading`. */
    readonly heading?: ReactNode;
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly style?: CSSProperties;
}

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
 * C-394 ChatAttachmentsList — everything a chat has sent that opens again:
 * artifacts, attached files and pictures, and what tool calls presented. One
 * flat list, newest first, that leads the pinned Activity tab of a channel
 * among people (`HappyAgentActivityPanel`'s `leading`). Its rows are Activity's own rows,
 * a preview in place of their mark, and the open one wears the listing's
 * selected fill.
 *
 * It renders what it is handed and reports each act upward. An empty list
 * draws nothing, so Activity says what it says when nothing happened.
 */
export function ChatAttachmentsList(props: ChatAttachmentsListProps) {
    if (props.rows.length === 0) return null;
    return (
        <section
            aria-label="Sent in this chat"
            className={[
                "happy-agent-activity__section happy-chat-attachments-list",
                props.className,
            ]
                .filter(Boolean)
                .join(" ")}
            data-happy-desktop-ui="chat-attachments"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {props.heading}
            <ul
                className="happy-agent-activity__list"
                data-happy-desktop-ui="chat-attachments-list"
            >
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
        </section>
    );
}
