import { Lightbox, type LightboxProps } from "./Lightbox";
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
};

/**
 * ConversationMediaLightbox — the one viewer every conversation opens a
 * picture or a recording in, an agent's and a channel's alike: full window,
 * stepping through the conversation's media with the arrows, copy and
 * download in the header. The owner passes it as the transcript's `overlay`.
 */
export function ConversationMediaLightbox(props: ConversationMediaLightboxProps) {
    const { media, onCopy } = props;
    return (
        <ModalOverlay onDismiss={props.onClose} placement="fill">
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
                onClose={props.onClose}
                onDownload={props.onDownload}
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
