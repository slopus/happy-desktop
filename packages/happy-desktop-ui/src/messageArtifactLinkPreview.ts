import { formatHappyReferenceUrl, type HappyReference } from "happy-desktop-state";
import type { LinkPreviewCardPreview } from "./LinkPreviewCard";
import {
    messageArtifactReference,
    type MessageArtifactPreview,
    type MessageReferences,
} from "./messageReferences";
import { t } from "happy-desktop-i18n";

/** The artifact a message's card shows, and the card's words and picture for it. */
export interface MessageArtifactLinkPreview {
    readonly reference: HappyReference;
    readonly preview: LinkPreviewCardPreview;
}

/** A cover's box by its shape; the card crops it to its square. */
const COVER_SIZE = {
    wide: { width: 16, height: 9 },
    square: { width: 1, height: 1 },
} as const;

/**
 * Cards already made, by the artifact they show, which its owner keeps while
 * it is unchanged: a row is handed the same card on every render.
 */
const held = new WeakMap<MessageArtifactPreview, MessageArtifactLinkPreview>();

/**
 * The card a message closes with for the first artifact on this server it
 * links to (`messageArtifactReference`): its title, its summary, and its
 * cover, as its feed post shows them in brief. Nothing until the artifact has
 * been read, or when the reader may not open it.
 */
export function messageArtifactLinkPreview(
    text: string,
    references: MessageReferences | undefined,
): MessageArtifactLinkPreview | undefined {
    const reference = messageArtifactReference(text, references);
    const artifact = reference && references?.artifactPreview?.(reference);
    if (reference === undefined || artifact === undefined) return undefined;
    const kept = held.get(artifact);
    if (kept?.reference === reference) return kept;
    let url: string;
    try {
        url = formatHappyReferenceUrl(reference);
    } catch {
        return undefined;
    }
    const cover = artifact.cover;
    const made: MessageArtifactLinkPreview = {
        reference,
        preview: {
            url,
            kind: "artifact",
            title: artifact.title.trim() || t().conversation.messageReferences.untitledArtifact,
            ...(artifact.summary === undefined ? {} : { description: artifact.summary }),
            artifactType: artifact.artifactType,
            ...(artifact.background === undefined ? {} : { background: artifact.background }),
            ...(cover === undefined
                ? {}
                : {
                      image: {
                          ...COVER_SIZE[cover.aspect],
                          url: cover.url,
                          ...(cover.thumbhash === undefined ? {} : { thumbhash: cover.thumbhash }),
                      },
                  }),
        },
    };
    held.set(artifact, made);
    return made;
}
