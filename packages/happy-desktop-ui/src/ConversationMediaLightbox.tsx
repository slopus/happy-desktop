import { useRef, useState } from "react";
import { Lightbox, type LightboxProps } from "./Lightbox";
import { mediaVideoHandBack, mediaVideoHandedOver } from "./mediaVideoHandoff";
import { ModalOverlay } from "./ModalOverlay";

/** One picture or recording of a conversation, open full size, and its place among the rest. */
export type ConversationMediaLightboxItem = {
    readonly kind: "image" | "video";
    readonly alt: string;
    readonly name: string;
    readonly url: string;
    /** The picture's existing thumbnail and intrinsic size, shown until it loads. */
    readonly thumbnail?: LightboxProps["imageThumbnail"] | undefined;
    /** The pictures either side of it, fetched ahead so stepping shows them at once. */
    readonly previousUrl?: string | undefined;
    readonly nextUrl?: string | undefined;
    /** Where it stands among everything the conversation can step through, from zero. */
    readonly index: number;
    readonly total: number;
};

export type ConversationMediaLightboxProps = {
    readonly media: ConversationMediaLightboxItem;
    readonly onClose: () => void;
    readonly onPrevious: () => void;
    readonly onNext: () => void;
    /** Puts a picture on the clipboard; absent, the viewer offers no copy. */
    readonly onCopy?: ((url: string) => Promise<void>) | undefined;
    readonly onDownload: () => Promise<void>;
    /** Forwards the message it is in, once the viewer has closed; absent where it can't be. */
    readonly onForward?: (() => void) | undefined;
};

/**
 * ConversationMediaLightbox — the one viewer every conversation opens a
 * picture or a recording in, an agent's and a channel's alike: full window,
 * stepping through the conversation's media with the arrows, copy and
 * download and forward in the header. A recording goes on from where its tile had got to,
 * and the tile goes on from here once this closes. The owner passes it as the transcript's `overlay`.
 */
export function ConversationMediaLightbox(props: ConversationMediaLightboxProps) {
    const { media, onCopy, onForward } = props;
    // Closing carries playback back to the tile; stepping on to other media
    // leaves the tile paused where the recording had got to.
    const closing = useRef(false);
    // The viewer takes the focus as it mounts, before the overlay reads whose it was.
    const [opener] = useState(() =>
        document.activeElement instanceof HTMLElement ? document.activeElement : undefined,
    );
    const close = () => {
        closing.current = true;
        props.onClose();
    };
    return (
        <ModalOverlay onDismiss={close} placement="fill" returnFocusTo={opener}>
            <Lightbox
                alt={media.alt}
                {...(media.kind === "video"
                    ? { videoUrl: media.url, caption: media.name }
                    : {
                          adjacentImages: { previous: media.previousUrl, next: media.nextUrl },
                          imageThumbnail: media.thumbnail,
                          imageUrl: media.url,
                          ...(onCopy ? { onCopy: () => onCopy(media.url) } : {}),
                      })}
                onClose={close}
                onPlaybackLeave={(url, playback) =>
                    mediaVideoHandBack(url, {
                        ...playback,
                        playing: playback.playing && closing.current,
                    })
                }
                playbackStart={mediaVideoHandedOver}
                onDownload={props.onDownload}
                {...(onForward
                    ? {
                          onForward: () => {
                              props.onClose();
                              onForward();
                          },
                      }
                    : {})}
                {...(media.total > 1
                    ? {
                          position: { index: media.index, total: media.total },
                          onNext: props.onNext,
                          onPrevious: props.onPrevious,
                      }
                    : {})}
            />
        </ModalOverlay>
    );
}
