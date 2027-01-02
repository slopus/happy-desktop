import {
    formatHappyReferenceUrl,
    happyAgentEntityTile,
    type HappyLinkPreview,
    type HappyLinkPreviewImage,
    type HappyLinkPreviewType,
    type LinkPreviewsSnapshot,
    type HappyLink,
    type HappyReference,
    type HappyReferenceKind,
} from "happy-desktop-state";
import type { IconName } from "./Icon";
import type { LinkPreviewCardPreview } from "./LinkPreviewCard";
import {
    messageArtifactReference,
    messageCardLink,
    type MessageArtifactPreview,
    type MessageReferences,
    type MessageReferenceView,
} from "./messageReferences";
import { t } from "happy-desktop-i18n";

/**
 * What a message's card shows for the thing on this server it links to, the
 * card's words and picture for it, and where opening the card goes.
 */
export interface MessageArtifactLinkPreview {
    readonly preview: LinkPreviewCardPreview;
    readonly open: () => void;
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
    if (kept !== undefined && heldReference.get(kept) === reference) return kept;
    let url: string;
    try {
        url = formatHappyReferenceUrl(reference);
    } catch {
        return undefined;
    }
    const cover = artifact.cover;
    const made: MessageArtifactLinkPreview = {
        open: () => references?.open(reference),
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
    heldReference.set(made, reference);
    return made;
}

/** The reference each held artifact card was made for. */
const heldReference = new WeakMap<MessageArtifactLinkPreview, HappyReference>();

/** The glyph each kind of thing stands as in its card's square without a picture. */
const KIND_GLYPHS: Record<HappyReferenceKind, IconName> = {
    agent: "agents",
    artifact: "spark",
    workspace: "folder",
    project: "folder",
    quest: "folder",
    service: "globe",
    surface: "list",
    vault: "vault",
    channel: "hash",
    user: "users",
    computer: "computer",
    repository: "repository",
};

/** What a card says a thing is, under its title. */
type CardKind =
    | "agent"
    | "surface"
    | "vault"
    | "user"
    | "artifact"
    | "computer"
    | "repository"
    | "space"
    | "message"
    | "file";

/** Cards already made, by everything they show, so a row is handed the same card while nothing changed. */
const cards = new Map<string, MessageArtifactLinkPreview>();
const CARDS_LIMIT = 2_000;

/**
 * The card a message closes with for the first thing on this server it links
 * to: an artifact's own card (`messageArtifactLinkPreview`) where one has been
 * read; otherwise a card made at once from what the window already holds,
 * which the stores behind `references` read on and keep current: an agent's
 * title and whether it is working, a channel's or Surface's name, a person's
 * name and face, a Space, one message and where it was written, or a file in
 * a vault. One the reader may not open says so, with what kind of thing it is.
 */
export function messageLinkCard(
    text: string,
    references: MessageReferences | undefined,
    /** The server's previews; one it gave for the link is drawn ahead of anything known here. */
    previews?: LinkPreviewsSnapshot,
): MessageArtifactLinkPreview | undefined {
    const found = references && messageCardLink(text, references);
    const said = found && previews?.get(found.written);
    const server =
        said?.status === "happy" && references && found
            ? serverCard(said.preview, found.link, found.href, references)
            : undefined;
    const artifact = server ? undefined : messageArtifactLinkPreview(text, references);
    if (artifact !== undefined || references === undefined) return artifact;
    if (found === undefined) return undefined;
    const card = server ?? cardOf(found.link, found.href, references);
    if (card === undefined) return undefined;
    const key = `${found.href}\u0000${card.glyph}\u0000${card.title}\u0000${card.description ?? ""}\u0000${card.image ?? ""}\u0000${card.picture?.url ?? ""}`;
    const kept = cards.get(key);
    if (kept !== undefined) return kept;
    const made: MessageArtifactLinkPreview = {
        open: card.open,
        preview: {
            url: found.href,
            kind: "artifact",
            title: card.title,
            ...(card.description === undefined ? {} : { description: card.description }),
            glyph: card.glyph,
            ...(card.image === undefined
                ? {}
                : { image: { width: 1, height: 1, url: card.image }, round: true }),
            ...(card.picture === undefined
                ? {}
                : {
                      image: {
                          width: card.picture.width ?? 1,
                          height: card.picture.height ?? 1,
                          url: card.picture.url,
                          ...(card.picture.thumbhash === undefined
                              ? {}
                              : { thumbhash: card.picture.thumbhash }),
                          ...(card.picture.icon === undefined
                              ? {}
                              : { tile: happyAgentEntityTile(card.picture.icon) }),
                      },
                      ...(card.round ? { round: true } : {}),
                  }),
        },
    };
    if (cards.size >= CARDS_LIMIT) cards.clear();
    cards.set(key, made);
    return made;
}

interface Card {
    readonly title: string;
    readonly description?: string;
    readonly glyph: IconName;
    /** A person's face. */
    readonly image?: string;
    /** The picture the server gave, and whether it is a face, drawn round. */
    readonly picture?: HappyLinkPreviewImage;
    readonly round?: boolean;
    readonly open: () => void;
}

/** The glyph each kind of thing the server names stands as without a picture. */
const SERVER_GLYPHS: Record<HappyLinkPreviewType, IconName> = {
    agent: "agents",
    message: "chat",
    channel: "hash",
    surface: "list",
    vault: "vault",
    vaultFile: "doc",
    user: "users",
    artifact: "spark",
    space: "space",
    workspace: "folder",
    project: "folder",
    quest: "folder",
    computer: "computer",
    repository: "repository",
    file: "doc",
    settings: "settings",
};

/** Opens what a card's link names, as its own card would. */
function linkOpen(link: HappyLink, href: string, references: MessageReferences): () => void {
    if (link.type === "reference") return () => references.open(link.reference);
    if (link.type === "space") return () => references.spaceOpen?.(link.spaceId, false);
    return () => references.messageLinkOpen?.call(references, href);
}

/**
 * A card from what the server said of the link, for the reader: its title,
 * what it is (or a message's own words), and its picture; or "No access".
 */
function serverCard(
    preview: HappyLinkPreview,
    link: HappyLink,
    href: string,
    references: MessageReferences,
): Card {
    const words = t().conversation.messageReferences.linkCard;
    const open = linkOpen(link, href, references);
    if (!preview.access) return { title: words.noAccess, glyph: "lock", open };
    const description = preview.snippet ?? preview.subtitle;
    return {
        title: preview.title ?? preview.subtitle ?? href,
        ...(description === undefined ? {} : { description }),
        // The server previews a vault as the Surface it is stored as.
        glyph:
            link.type === "reference" && referenceVault(link.reference, references)
                ? KIND_GLYPHS.vault
                : SERVER_GLYPHS[preview.type],
        ...(preview.image === undefined
            ? {}
            : {
                  picture: preview.image,
                  round: preview.type === "user",
              }),
        open,
    };
}

/** Whether a link names a vault, by its own form or by what the reader's server holds under its id. */
function referenceVault(reference: HappyReference, references: MessageReferences): boolean {
    if (reference.kind === "vault") return true;
    if (reference.kind !== "surface") return false;
    const view = references.view(reference);
    return view.type === "link" && view.vault === true;
}

function cardOf(link: HappyLink, href: string, references: MessageReferences): Card | undefined {
    const words = t().conversation.messageReferences.linkCard;
    const kindWord = (kind: CardKind) => words.kind({ kind });
    const within = (reference: HappyReference): string | undefined => {
        const view = references.view(reference);
        return view.type === "text" || (view.type === "link" && view.reading === true)
            ? undefined
            : words.within({ name: view.type === "person" ? view.name : view.label });
    };
    const opened = () => references.messageLinkOpen?.call(references, href);
    switch (link.type) {
        case "reference": {
            const reference = link.reference;
            const vault = referenceVault(reference, references);
            const kind: CardKind = vault
                ? "vault"
                : reference.kind === "agent" ||
                    reference.kind === "surface" ||
                    reference.kind === "vault" ||
                    reference.kind === "user" ||
                    reference.kind === "artifact" ||
                    reference.kind === "computer" ||
                    reference.kind === "repository"
                  ? reference.kind
                  : "surface";
            const view = references.view(reference);
            // A person is never kept from anyone: one not named yet reads as the words held for them.
            if (reference.kind === "user" && view.type === "text")
                return {
                    title: view.label.replace(/^@/u, ""),
                    description: kindWord("user"),
                    glyph: "users",
                    open: () => references.open(reference),
                };
            const glyph = KIND_GLYPHS[vault ? "vault" : reference.kind];
            return referenceCard(view, kindWord(kind), glyph, () => references.open(reference));
        }
        case "space":
            return {
                title: kindWord("space"),
                glyph: "space",
                open: () => references.spaceOpen?.(link.spaceId, false),
            };
        case "message": {
            const owner: HappyReference =
                link.message.kind === "agent"
                    ? { kind: "agent", id: link.message.ownerId }
                    : { kind: "surface", id: link.message.ownerId };
            const place = within(owner);
            return {
                title: kindWord("message"),
                ...(place === undefined ? {} : { description: place }),
                glyph: "chat",
                open: opened,
            };
        }
        case "vaultFile": {
            const path = link.vaultFile.path;
            const place = within({
                kind: link.vaultFile.host === "vaults" ? "vault" : "surface",
                id: link.vaultFile.vaultId,
            });
            return {
                title: path.slice(path.lastIndexOf("/") + 1),
                description: place ?? kindWord("file"),
                glyph: "doc",
                open: opened,
            };
        }
        case "file":
        case "settings":
            return undefined;
    }
}

/**
 * A thing's card from how its reference reads right now: its live title, and
 * under it what it is, or that it is working; a person's name and face; or,
 * for one the reader may not open, "No access" with what kind of thing it is.
 */
function referenceCard(
    view: MessageReferenceView,
    kind: string,
    glyph: IconName,
    open: () => void,
): Card {
    const words = t().conversation.messageReferences.linkCard;
    switch (view.type) {
        case "person":
            return {
                title: view.name,
                description: kind,
                glyph,
                ...(view.imageUrl === undefined ? {} : { image: view.imageUrl }),
                open,
            };
        case "link":
            return view.reading === true
                ? { title: kind, glyph, open }
                : {
                      title: view.label,
                      description: view.busy ? words.working : kind,
                      glyph,
                      open,
                  };
        case "text":
            return { title: words.noAccess, description: kind, glyph: "lock", open };
    }
}
