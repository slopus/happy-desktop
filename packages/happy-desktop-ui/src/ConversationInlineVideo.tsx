import type { ConversationAttachment } from "happy-desktop-state";
import { MediaVideoTile, type MediaVideoTileProps } from "./MediaVideoTile";
import { thumbhashDataUrl } from "./thumbhashDataUrl";

type Linked = Extract<ConversationAttachment, { kind: "linked" }>;

export const CONVERSATION_VIDEO_WIDTH = 360;

export function conversationVideoAspect(attachment: Linked): number {
    return attachment.width && attachment.height
        ? Math.min(2.4, Math.max(1.1, attachment.width / attachment.height))
        : 16 / 9;
}

export function ConversationInlineVideo({
    attachment,
    ...actions
}: Pick<MediaVideoTileProps, "onOpen" | "onContextMenu"> & { attachment: Linked }) {
    if (!attachment.openUrl) return null;
    const posterUrl =
        attachment.thumbnailUrl ?? (attachment.thumbhash && thumbhashDataUrl(attachment.thumbhash));
    return (
        <div
            className="happy-conversation-video"
            data-happy-desktop-ui="conversation-video"
            style={{
                aspectRatio: conversationVideoAspect(attachment),
                width: CONVERSATION_VIDEO_WIDTH,
            }}
        >
            <MediaVideoTile
                {...actions}
                name={attachment.name}
                url={attachment.openUrl}
                {...(posterUrl ? { posterUrl } : {})}
                style={{ width: "100%", height: "100%", borderRadius: "inherit" }}
            />
        </div>
    );
}
