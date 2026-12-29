import { happyAgentArtifactTypeLabel } from "happy-desktop-state";
import type {
    ConversationEntry,
    HappyAgentArtifactId,
    HappyAgentInlineArtifactsSnapshot,
    HappyAgentLink,
} from "happy-desktop-state";
import { Icon } from "./Icon";
import type { InlinePageProps } from "./InlinePage";
import type { InlinePageGeometry } from "./inlinePageFit";
import { modelFormatOf } from "./modelViewer/modelFormat";
import { ArtifactTypeGlyph } from "./pages/artifacts/artifactPresentation";
import { Ionicon } from "./vectorIcons/VectorIcon";
import { t } from "happy-desktop-i18n";

/**
 * What a transcript needs from its owner to show artifacts in a reply: the
 * artifacts it follows, as they are now, and where an artifact opens beside
 * the conversation.
 */
export interface ConversationInlinePages {
    /** The artifacts the transcript shows, as the owner's store holds them. */
    readonly artifacts: HappyAgentInlineArtifactsSnapshot;
    /** Asks the owner's store for these artifacts; it never publishes in this call. */
    artifactsRequest(artifactIds: readonly HappyAgentArtifactId[]): void;
    /**
     * Opens an artifact beside the conversation: the numbered version a call
     * recorded, or without one its latest version, followed as it changes.
     */
    artifactOpen(artifactId: HappyAgentArtifactId, version?: number): void;
    /** Opens the Space on this server, live or in its draft preview. */
    spaceOpen?(spaceId: string, preview: boolean): void;
    /** Opens a web page beside the conversation. */
    pageOpen(url: string): void;
    /** Opens a link the conversation showed. `computerName` is what its card calls the computer. */
    linkOpen?(link: Exclude<HappyAgentLink, { type: "other" }>, computerName?: string): void;
}

/** One row's artifact: its geometry for the row model and the props that draw it. */
export interface ConversationInlinePage {
    readonly geometry: InlinePageGeometry;
    readonly props: InlinePageProps;
}

/** The height a reply's inline content settled on; local to this reader and window. */
export interface ConversationInlinePageLocal {
    height(key: string): number | undefined;
    heightSet(key: string, height: number): void;
}

/**
 * The row a transcript shows for a call's artifact or web page, or `undefined`
 * for any other call. Every artifact is the same card, whatever its type, its
 * display preference, and however often the conversation names it: its
 * picture when it has one, over its title, and the whole card opens it beside
 * the conversation. An artifact is never drawn in the reply itself.
 */
export function conversationInlinePage(
    entry: ConversationEntry,
    rowKey: string,
    pages: ConversationInlinePages,
    local: ConversationInlinePageLocal,
): ConversationInlinePage | undefined {
    if (entry.kind !== "agentActivity" || entry.activity.kind !== "tool") return undefined;
    const presentation = entry.activity.tool.presentation;
    if (presentation?.type === "space") {
        const open = pages.spaceOpen;
        if (!open) return undefined;
        const { space } = presentation;
        const words = t().conversation.inlinePages;
        const title = "title" in space ? space.title.trim() || words.untitledSpace : words.space;
        const action = space.preview ? words.preview : words.open;
        const meta =
            "joined" in space
                ? [
                      space.joined === null
                          ? words.membership
                          : space.joined
                            ? words.joined
                            : words.left,
                  ]
                : space.version === null
                  ? [words.space]
                  : [
                        words.space,
                        space.preview
                            ? words.draftVersion({ version: String(space.version) })
                            : words.publishedVersion({ version: String(space.version) }),
                    ];
        const glyph = <Ionicon name="layers-outline" size={20} />;
        const geometry: InlinePageGeometry = {
            placement: "card",
            ...(entry.shownAlone ? { alone: true } : {}),
        };
        return {
            geometry,
            props: {
                title,
                glyph,
                geometry,
                card: {
                    title,
                    glyph,
                    meta,
                    openLabel: action,
                    openAriaLabel: words.actionTitle({ action, title }),
                    onOpen: () => open(space.spaceId, space.preview),
                    "data-testid": "conversation-inline-space",
                },
                onHeightChange: (next) => local.heightSet(rowKey, next),
            },
        };
    }
    if (presentation?.type === "link") {
        const { link, computerName } = presentation;
        const open = pages.linkOpen;
        const words = t().app.links;
        const action = t().common.action.open;
        const title = presentation.title.trim() || words.untitled;
        const glyph = <Icon name={link.type === "computer" ? "computer" : "globe"} size={20} />;
        const geometry: InlinePageGeometry = {
            placement: "card",
            ...(entry.shownAlone ? { alone: true } : {}),
        };
        return {
            geometry,
            props: {
                title,
                glyph,
                geometry,
                card: {
                    title,
                    glyph,
                    // The agent wrote the title, so the card itself says where it goes.
                    meta:
                        link.type === "other"
                            ? [words.unsupported]
                            : link.type === "computer"
                              ? [
                                    words.onComputer({
                                        computer: computerName ?? words.unknownComputer,
                                    }),
                                    link.url,
                                ]
                              : [link.url],
                    ...(link.type === "other" || !open
                        ? {}
                        : {
                              openLabel: action,
                              openAriaLabel: t().conversation.inlinePages.actionTitle({
                                  action,
                                  title,
                              }),
                              onOpen: () => open(link, computerName),
                          }),
                    "data-testid": "conversation-inline-link",
                },
                onHeightChange: (next) => local.heightSet(rowKey, next),
            },
        };
    }
    if (presentation?.type === "artifact") {
        const artifactId = presentation.artifactId;
        const held = pages.artifacts.get(artifactId);
        if (held === undefined) pages.artifactsRequest([artifactId]);
        const artifact = held?.type === "ready" ? held : undefined;
        const gone = held?.type === "missing" || artifact?.status === "deleted";
        const type = artifact?.artifactType ?? presentation.artifactType;
        const live = artifact?.live;
        // An app fills its own surface beside the conversation, so its card
        // says it is one.
        const app = type === "html" && live === undefined && artifact?.pageMode === "app";
        const thumbnail = gone ? null : (artifact?.thumbnail ?? null);
        // A model with no cover is drawn live in the picture's box.
        const modelEntry = gone || thumbnail !== null ? undefined : artifact?.model;
        const modelFormat =
            modelEntry === undefined
                ? undefined
                : modelFormatOf({
                      mimeType: modelEntry.mimeType,
                      name: modelEntry.path,
                  });
        const model =
            modelEntry === undefined || modelFormat === undefined
                ? undefined
                : {
                      url: modelEntry.url,
                      format: modelFormat,
                      name: modelEntry.path.slice(modelEntry.path.lastIndexOf("/") + 1),
                  };
        const geometry: InlinePageGeometry = {
            placement: "card",
            preview: thumbnail !== null || model !== undefined,
            ...(entry.shownAlone ? { alone: true } : {}),
        };
        const words = t().conversation.inlinePages;
        const title = artifact?.title || presentation.title || words.untitledArtifact;
        // A call that recorded one version names it, and opens that version,
        // once it is no longer the latest; a call that follows the artifact
        // always opens its latest.
        const latest = artifact?.latestVersion;
        const recorded =
            presentation.shows === "version" &&
            latest !== undefined &&
            presentation.version !== latest
                ? presentation.version
                : undefined;
        const status = gone
            ? held?.type === "missing"
                ? words.unavailable
                : words.deleted
            : app
              ? words.app
              : undefined;
        const meta = [
            happyAgentArtifactTypeLabel(type),
            ...(status === undefined ? [] : [status]),
            ...(recorded === undefined ? [] : [words.opensVersion({ version: String(recorded) })]),
        ];
        const openSide = gone ? undefined : () => pages.artifactOpen(artifactId, recorded);
        const glyph = live ? (
            <Icon name="globe" size={18} />
        ) : app ? (
            <Icon name="full-screen" size={18} />
        ) : (
            <ArtifactTypeGlyph size={18} type={type} />
        );
        return {
            geometry,
            props: {
                title,
                glyph,
                geometry,
                card: {
                    title,
                    glyph,
                    meta,
                    ...(latest === undefined ? {} : { version: latest }),
                    ...(gone ? { gone: true } : {}),
                    ...(model === undefined ? {} : { model }),
                    ...(thumbnail === null
                        ? {}
                        : {
                              preview: {
                                  url: thumbnail.url,
                                  ...(thumbnail.full === null ? {} : { full: thumbnail.full }),
                                  thumbhash: thumbnail.thumbhash,
                                  fit:
                                      thumbnail.kind === "cover" && thumbnail.aspect === "square"
                                          ? "contain"
                                          : "cover",
                              },
                          }),
                    ...(openSide
                        ? {
                              onOpen: openSide,
                              peekLink: {
                                  kind: "reference",
                                  reference: {
                                      kind: "artifact",
                                      id: artifactId,
                                      ...(recorded === undefined ? {} : { version: recorded }),
                                  },
                              } as const,
                          }
                        : {}),
                    "data-testid": "conversation-inline-artifact",
                },
                onHeightChange: (next) => local.heightSet(rowKey, next),
            },
        };
    }
    if (presentation?.type === "page") {
        // A page from the deprecated show_page is not run inline: its network
        // has no rule for where the page may connect, which a live artifact's
        // has. It keeps its title, and the reader may open it beside the chat.
        const url = presentation.url;
        const geometry: InlinePageGeometry = { placement: "title" };
        return {
            geometry,
            props: {
                title: presentation.title,
                glyph: <Icon name="globe" size={16} />,
                geometry,
                onOpenSide: () => pages.pageOpen(url),
                onHeightChange: (next) => local.heightSet(rowKey, next),
                "data-testid": "conversation-inline-page",
            },
        };
    }
    return undefined;
}
