import { t } from "happy-desktop-i18n";
import { useState } from "react";
import type { ConversationMediaItem } from "happy-desktop-state";
import { BrowserPanel, type BrowserContentRenderer } from "./BrowserPanel";
import { ConversationMedia } from "./ConversationMedia";
import { ConversationMediaLightbox } from "./ConversationMediaLightbox";
import { FileTreeFamilyIcon, fileTreeFamily } from "./FileTree";
import { Icon } from "./Icon";
import { PeekSheet } from "./PeekSheet";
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
 * inline, as every other chat shows them; a link or a file as a row that
 * opens it in a sheet inside the app.
 */
export type CloudOnboardingChatAttachment =
    | { readonly kind: "image"; readonly image: CloudOnboardingChatImage }
    | { readonly kind: "video"; readonly url: string; readonly title?: string }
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
    /** Opens a link or a file: the sheet the chat shows it in. */
    onPageOpen(page: CloudOnboardingChatPage): void;
    /** Saves a picture or recording opened full size. Absent, the viewer offers to save nothing. */
    onMediaDownload?(url: string, name: string): Promise<void>;
}

/** A link or a file open in the chat's sheet. */
export interface CloudOnboardingChatPage {
    readonly url: string;
    readonly title: string;
}

/**
 * C-412 CloudOnboardingChatAttachments — what an agent message of the
 * onboarding chat shows under its words, in the agent's run. Pictures and
 * recordings come first, drawn by `ConversationMedia` exactly as every other
 * chat draws them, and open full size in `ConversationMediaLightbox`. Links
 * and files follow, each a `ResultCard` row naming its title (else its
 * host) over its host, which opens it in a sheet inside the app, never
 * the system's browser. A picture still being read is left out until it
 * has arrived; its run then glides open to take it.
 */
export function CloudOnboardingChatAttachments(props: CloudOnboardingChatAttachmentsProps) {
    const [opened, setOpened] = useState<number | null>(null);
    const media = props.attachments.flatMap((attachment) => {
        const item = mediaItemOf(attachment);
        return item ? [item] : [];
    });
    const rows = props.attachments.flatMap((attachment) =>
        attachment.kind === "link" || attachment.kind === "file" ? [attachment] : [],
    );
    const shown = opened === null ? undefined : media[opened];
    const download = props.onMediaDownload;
    return (
        <div
            className="happy-cloud-chat-attachments"
            data-happy-desktop-ui="cloud-chat-attachments"
        >
            {media.length > 0 ? <ConversationMedia items={media} onItemOpen={setOpened} /> : null}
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
                        onOpen={() => props.onPageOpen({ url: row.url, title })}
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

/**
 * The sheet a link or a file of the onboarding chat opens in: the app's own
 * quick look (`PeekSheet`) over the chat, holding the app's browser
 * (`BrowserPanel`) in the person's own profile. Nothing in it leaves the app.
 * Without a host renderer (the blueprint) the browser draws a frame.
 */
export function CloudOnboardingChatPageSheet(props: {
    readonly page: CloudOnboardingChatPage;
    readonly browserContent?: BrowserContentRenderer;
    onClose(): void;
}) {
    const render = props.browserContent;
    return (
        <PeekSheet cover="window" label={props.page.title} onClose={props.onClose}>
            <BrowserPanel
                active
                initialUrl={props.page.url}
                {...(render
                    ? {
                          renderContent: (browserProps) =>
                              render({ ...browserProps, target: { local: true } }),
                      }
                    : {})}
            />
        </PeekSheet>
    );
}
