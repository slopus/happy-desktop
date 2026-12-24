import { useState, type MouseEvent } from "react";
import type { ConversationAttachment } from "happy-desktop-state";
import { Icon } from "./Icon";
import { mediaPictureArrived, mediaPictureHeld } from "./mediaPicture";
import { thumbhashDataUrl } from "./thumbhashDataUrl";
import { t } from "happy-desktop-i18n";

type Linked = Extract<ConversationAttachment, { kind: "linked" }>;

export const CONVERSATION_VIDEO_WIDTH = 360;

export function conversationVideoAspect(attachment: Linked): number {
    return attachment.width && attachment.height
        ? Math.min(2.4, Math.max(1.1, attachment.width / attachment.height))
        : 16 / 9;
}

export function ConversationInlineVideo({
    attachment,
    onContextMenu,
}: {
    attachment: Linked;
    /** Asks for the recording's own context menu, such as Save as…. */
    onContextMenu?: (event: MouseEvent<HTMLElement>) => void;
}) {
    const [playing, setPlaying] = useState(false);
    const poster = attachment.thumbnailUrl;
    const hash = attachment.thumbhash && thumbhashDataUrl(attachment.thumbhash);
    const seconds = Math.floor((attachment.durationMs ?? 0) / 1000);
    return (
        <div
            className="happy-conversation-video"
            data-happy-desktop-ui="conversation-video"
            onContextMenu={onContextMenu}
            style={{
                aspectRatio: conversationVideoAspect(attachment),
                width: CONVERSATION_VIDEO_WIDTH,
            }}
        >
            {playing ? (
                <video
                    aria-label={attachment.name}
                    autoPlay
                    controls
                    playsInline
                    poster={poster}
                    preload="metadata"
                    src={attachment.openUrl}
                >
                    <track kind="captions" />
                </video>
            ) : (
                <button
                    aria-label={t().conversation.media.play({ name: attachment.name })}
                    onClick={() => setPlaying(true)}
                    type="button"
                    style={hash ? { backgroundImage: `url(${hash})` } : undefined}
                >
                    {poster ? (
                        <img
                            alt=""
                            loading="lazy"
                            onLoad={mediaPictureArrived}
                            ref={mediaPictureHeld}
                            src={poster}
                        />
                    ) : attachment.openUrl ? (
                        // No poster was made, as for a recording forwarded from an
                        // agent's conversation: its own first frame is the still.
                        <video
                            aria-hidden="true"
                            className="happy-conversation-video__still"
                            muted
                            playsInline
                            preload="metadata"
                            src={attachment.openUrl}
                            tabIndex={-1}
                        />
                    ) : null}
                    <span className="happy-conversation-video__play">
                        <Icon name="play" size={20} />
                    </span>
                    {attachment.durationMs === undefined ? null : (
                        <span className="happy-conversation-video__duration">{`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`}</span>
                    )}
                </button>
            )}
        </div>
    );
}
