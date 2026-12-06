import {
    happyReferencePlaceholder,
    type ConversationAttachment,
    type ConversationEntry,
    type ConversationMessageAction,
    type HappyMessagingChannelSnapshot,
    type HappyMessagingFile,
} from "happy-desktop-state";
import type { MessageReferences } from "../../messageReferences";
import type { HappyMessagingMediaSource } from "./HappyMessagingAttachments";

const MESSAGE_ACTIONS = ["markUnread"] as const satisfies readonly ConversationMessageAction[];
const OWN_ACTIONS = [
    "markUnread",
    "edit",
    "delete",
] as const satisfies readonly ConversationMessageAction[];

export function messagingConversationReferences(
    people: HappyMessagingChannelSnapshot["people"],
    viewerId?: string,
): MessageReferences {
    return {
        view(reference) {
            if (reference.kind !== "user")
                return { type: "text", label: happyReferencePlaceholder(reference) };
            const person = people.get(reference.id);
            if (!person) return { type: "text", label: "@Someone" };
            return {
                type: "person",
                label: `@${person.name}`,
                name: person.name,
                self: reference.id === viewerId,
                ...(person.imageUrl === undefined ? {} : { imageUrl: person.imageUrl }),
            };
        },
        open: () => undefined,
    };
}

function attachmentOf(
    file: HappyMessagingFile,
    index: number,
    source?: HappyMessagingMediaSource,
): ConversationAttachment {
    const common = {
        kind: "linked" as const,
        id: `${file.digest}:${index}`,
        name: file.name,
        source: file.digest,
        mediaType: file.mime,
        bytes: file.size,
    };
    if (file.kind === "document")
        return {
            ...common,
            attachmentKind: "file",
            ...(file.document.pages === null ? {} : { pages: file.document.pages }),
        };
    const openUrl = source?.(file.digest);
    const thumbnailUrl =
        file.kind === "photo" && file.photo.preview
            ? source?.(file.digest, "preview")
            : file.kind === "video" && file.video.poster
              ? source?.(file.digest, "poster")
              : undefined;
    const { width, height } = file.kind === "photo" ? file.photo : file.video;
    const thumbhash =
        file.kind === "photo"
            ? (file.photo.preview?.thumbhash ?? file.photo.thumbhash)
            : file.video.poster?.thumbhash;
    return {
        ...common,
        attachmentKind: file.kind === "photo" ? "image" : "video",
        width,
        height,
        ...(openUrl ? { openUrl } : {}),
        ...(thumbnailUrl
            ? file.kind === "photo"
                ? { imagePreviewUrl: thumbnailUrl }
                : { thumbnailUrl }
            : {}),
        ...(thumbhash ? { thumbhash } : {}),
        ...(file.kind === "video"
            ? { inlinePlayback: true, durationMs: file.video.durationMs }
            : {}),
    };
}

type ChannelTranscript = Pick<
    HappyMessagingChannelSnapshot,
    "channelId" | "messages" | "sending" | "viewerId" | "people" | "unreadFromSeq"
>;

/** Project authoritative or optimistic messages without making any of them agent turns. */
export function messagingConversationEntries(
    snapshot: ChannelTranscript,
    source?: HappyMessagingMediaSource,
): readonly ConversationEntry[] {
    const entries: ConversationEntry[] = [];
    const author = (id: string) => {
        const person = snapshot.people.get(id);
        return {
            id,
            userId: id,
            username: id,
            kind: "human" as const,
            displayName: person?.name ?? "Someone",
            ...(person?.imageUrl ? { imageUrl: person.imageUrl } : {}),
        };
    };
    let divided = false;
    for (const message of snapshot.messages) {
        const deleted = message.status === "deleted";
        const own = message.authorUserId === snapshot.viewerId;
        if (
            !divided &&
            snapshot.unreadFromSeq !== undefined &&
            message.seq >= snapshot.unreadFromSeq &&
            !deleted &&
            !own
        ) {
            entries.push({
                kind: "unreadDivider",
                id: "unread-divider",
                sequence: String(message.seq),
            });
            divided = true;
        }
        entries.push({
            kind: "message",
            source: "server",
            delivery: "sent",
            ...(deleted ? {} : { actions: own ? OWN_ACTIONS : MESSAGE_ACTIONS }),
            message: {
                id: message.id,
                chatId: snapshot.channelId,
                sequence: String(message.seq),
                changePts: message.version,
                createdAt: new Date(message.createdAt).toISOString(),
                sender: author(message.authorUserId),
                text: deleted ? "" : message.text,
                bodyFormat: "markdown",
                mentionUserIds: message.mentions,
                reactions: [],
                attachments: deleted
                    ? []
                    : message.attachments.map((file, index) => attachmentOf(file, index, source)),
                ...(deleted
                    ? { deleted: true }
                    : message.editedAt !== null
                      ? { edited: true }
                      : {}),
            },
        });
    }
    const viewer = snapshot.viewerId === undefined ? undefined : author(snapshot.viewerId);
    for (const message of snapshot.sending)
        entries.push({
            kind: "message",
            source: "local",
            delivery: "sending",
            message: {
                id: message.id,
                chatId: snapshot.channelId,
                sequence: message.id,
                changePts: message.id,
                createdAt: new Date(message.createdAt).toISOString(),
                ...(viewer ? { sender: viewer } : {}),
                text: message.text,
                bodyFormat: "markdown",
                mentionUserIds: message.mentions,
                reactions: [],
                attachments: message.attachments.map((file, index) =>
                    attachmentOf(file, index, source),
                ),
            },
        });
    return entries;
}
