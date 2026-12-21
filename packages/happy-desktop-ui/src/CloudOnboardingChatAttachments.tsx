import { t } from "happy-desktop-i18n";
import { useState } from "react";
import type { ConversationMediaItem } from "happy-desktop-state";
import { ConversationMedia } from "./ConversationMedia";
import { ConversationMediaLightbox } from "./ConversationMediaLightbox";
import {
    CloudOnboardingChatYoutube,
    cloudOnboardingChatYoutubeFramable,
    type CloudOnboardingChatYoutubeSource,
} from "./CloudOnboardingChatYoutube";
import { MESSAGE_MEDIA_LIMITS, MESSAGE_MEDIA_MAX_WIDTH } from "./mediaLayout";
import { FileTreeFamilyIcon, fileTreeFamily } from "./FileTree";
import { Icon } from "./Icon";
import { ResultCard } from "./ResultCard";

/**
 * One picture of the onboarding chat, the same wherever it shows one: in a
 * message, on an option's tile, as the Chief of Staff's face. `url` is where
 * this window reads it; absent while it is still being read, or where it
 * cannot be.
 */
export interface CloudOnboardingChatImage {
    readonly url?: string;
    /** Its pixel size, where the server said, so its box is kept before it loads. */
    readonly width?: number;
    readonly height?: number;
}

/**
 * What an agent message shows under its words: a picture or a recording
 * inline, as every other chat shows them; a YouTube video in YouTube's own
 * player; a link or a file as a row that opens it as any other link in the
 * app does.
 */
export type CloudOnboardingChatAttachment =
    | { readonly kind: "image"; readonly image: CloudOnboardingChatImage }
    | { readonly kind: "video"; readonly url: string; readonly title?: string }
    | {
          readonly kind: "youtube";
          /** The video's page, opened as a link where the player cannot be shown. */
          readonly url: string;
          readonly id: string;
          readonly start?: number;
          readonly title?: string;
      }
    | { readonly kind: "link" | "file"; readonly url: string; readonly title?: string };

/** A web address's host, for a row that names where it leads. */
function hostOf(url: string): string {
    try {
        return new URL(url).host;
    } catch {
        return url;
    }
}

/** A file's name, from the last part of its address. */
function fileNameOf(url: string): string {
    try {
        const path = new URL(url).pathname;
        return decodeURIComponent(path.slice(path.lastIndexOf("/") + 1)) || hostOf(url);
    } catch {
        return url;
    }
}

/** A picture or recording as the conversation's own media views read it. */
function mediaItemOf(attachment: CloudOnboardingChatAttachment): ConversationMediaItem | undefined {
    const words = t().conversation.media;
    if (attachment.kind === "image") {
        const { url, width, height } = attachment.image;
        if (url === undefined) return undefined;
        return {
            kind: "image",
            name: words.image,
            mimeType: "image/*",
            size: 0,
            url,
            ...(width !== undefined && height !== undefined ? { width, height } : {}),
        };
    }
    if (attachment.kind !== "video") return undefined;
    return {
        kind: "video",
        name: attachment.title ?? words.video,
        mimeType: "video/*",
        size: 0,
        url: attachment.url,
    };
}

export interface CloudOnboardingChatAttachmentsProps {
    readonly attachments: readonly CloudOnboardingChatAttachment[];
    /** Opens a link or a file, as a link in a message opens. Absent, it opens in a new window. */
    onLinkOpen?(url: string): void;
    /** Saves a picture or recording opened full size. Absent, the viewer offers to save nothing. */
    onMediaDownload?(url: string, name: string): Promise<void>;
    /** A recording was opened to play, or YouTube's player first played one. */
    onVideoPlay?(): void;
    /**
     * The shell's page for YouTube's player, for a `file:` window, which
     * cannot frame it itself: being asked for, or its origin. Absent, such a
     * window shows a YouTube video as a link.
     */
    youtubePage?: CloudOnboardingChatYoutubePage;
}

/** The shell's page for YouTube's player, as far as it is known. */
export type CloudOnboardingChatYoutubePage =
    | { readonly state: "reading" }
    | { readonly state: "ready"; readonly origin: string };

/**
 * C-412 CloudOnboardingChatAttachments — what an agent message of the
 * onboarding chat shows under its words, in the agent's run. Pictures and
 * recordings come first, drawn by `ConversationMedia` at the size a message's
 * photos take in every other chat (`MESSAGE_MEDIA_LIMITS`, up to
 * `MESSAGE_MEDIA_MAX_WIDTH`): one alone takes the message's width, several
 * share it. Each opens full size in `ConversationMediaLightbox`, whose player
 * goes full screen. YouTube videos follow, each in YouTube's own player
 * (`CloudOnboardingChatYoutube`) across the same width. Links and files come
 * last, each a `ResultCard` row naming its title (else its host) over its
 * host, which opens it as any other link in the app opens: in the system's
 * browser. A YouTube video whose player failed, or that this window cannot
 * hold, is such a row too. A picture still being read is left out until it
 * has arrived; its run then glides open to take it.
 */
export function CloudOnboardingChatAttachments(props: CloudOnboardingChatAttachmentsProps) {
    const [opened, setOpened] = useState<number | null>(null);
    // The YouTube videos, by their place among the attachments, whose player failed.
    const [failed, setFailed] = useState<ReadonlySet<number>>(new Set());
    const page = props.youtubePage;
    const source: CloudOnboardingChatYoutubeSource | undefined =
        cloudOnboardingChatYoutubeFramable()
            ? { kind: "direct" }
            : page?.state === "ready"
              ? { kind: "page", origin: page.origin }
              : page?.state === "reading"
                ? { kind: "waiting" }
                : undefined;
    const media = props.attachments.flatMap((attachment) => {
        const item = mediaItemOf(attachment);
        return item ? [item] : [];
    });
    const players = props.attachments.flatMap((attachment, index) =>
        attachment.kind === "youtube" && source && !failed.has(index)
            ? [{ attachment, index, source }]
            : [],
    );
    const rows = props.attachments.flatMap((attachment, index) =>
        attachment.kind === "link" ||
        attachment.kind === "file" ||
        (attachment.kind === "youtube" && (!source || failed.has(index)))
            ? [
                  {
                      kind: attachment.kind === "file" ? ("file" as const) : ("link" as const),
                      url: attachment.url,
                      title: attachment.title,
                  },
              ]
            : [],
    );
    const shown = opened === null ? undefined : media[opened];
    const download = props.onMediaDownload;
    return (
        <div
            className="happy-cloud-chat-attachments"
            data-happy-desktop-ui="cloud-chat-attachments"
        >
            {media.length > 0 ? (
                <ConversationMedia
                    items={media}
                    limits={MESSAGE_MEDIA_LIMITS}
                    maxWidth={MESSAGE_MEDIA_MAX_WIDTH}
                    onItemOpen={(index) => {
                        if (media[index]?.kind === "video") props.onVideoPlay?.();
                        setOpened(index);
                    }}
                />
            ) : null}
            {players.map(({ attachment, index, source: from }) => (
                <CloudOnboardingChatYoutube
                    source={from}
                    id={attachment.id}
                    key={`${attachment.id}:${String(index)}`}
                    onFailed={() => setFailed((current) => new Set(current).add(index))}
                    {...(props.onVideoPlay ? { onPlay: props.onVideoPlay } : {})}
                    {...(attachment.start === undefined ? {} : { start: attachment.start })}
                    title={attachment.title ?? t().conversation.media.video}
                />
            ))}
            {rows.map((row, index) => {
                const host = hostOf(row.url);
                const title = row.title ?? (row.kind === "file" ? fileNameOf(row.url) : host);
                const family = fileTreeFamily({ kind: "file", name: fileNameOf(row.url) });
                return (
                    <ResultCard
                        className="happy-cloud-chat-attachments__row"
                        data-kind={row.kind}
                        detail={host}
                        glyph={
                            row.kind === "file" ? (
                                <span className="happy-file-family-glyph" data-family={family}>
                                    <FileTreeFamilyIcon family={family} size={20} />
                                </span>
                            ) : (
                                <Icon name="globe" size={20} />
                            )
                        }
                        key={`${row.url}:${String(index)}`}
                        onOpen={() =>
                            props.onLinkOpen
                                ? props.onLinkOpen(row.url)
                                : window.open(row.url, "_blank", "noopener,noreferrer")
                        }
                        title={title}
                    />
                );
            })}
            {shown && opened !== null ? (
                <ConversationMediaLightbox
                    media={{
                        kind: shown.kind === "video" ? "video" : "image",
                        alt: shown.name,
                        name: shown.name,
                        url: shown.url,
                        previousUrl: media[opened - 1]?.url,
                        nextUrl: media[opened + 1]?.url,
                        index: opened,
                        total: media.length,
                    }}
                    onClose={() => setOpened(null)}
                    onDownload={() =>
                        download ? download(shown.url, shown.name) : Promise.resolve()
                    }
                    onNext={() => setOpened(Math.min(media.length - 1, opened + 1))}
                    onPrevious={() => setOpened(Math.max(0, opened - 1))}
                />
            ) : null}
        </div>
    );
}
