import type { ReactNode } from "react";
import {
    entryKey,
    type ConversationEntry,
    type HappyAgentArtifactDisplay,
    type HappyAgentArtifactId,
    type HappyAgentArtifactType,
    type HappyAgentArtifactLive,
    type HappyAgentInlineArtifactsSnapshot,
    type HappyAgentPreviewsSnapshot,
} from "happy-desktop-state";
import { Icon } from "./Icon";
import type { InlinePageProps } from "./InlinePage";
import type { InlinePageFit, InlinePageGeometry } from "./inlinePageFit";
import type { MessageReferences } from "./messageReferences";
import {
    ArtifactInlineContent,
    type GenUiInlineHost,
} from "./pages/artifacts/ArtifactInlineContent";
import { ArtifactTypeGlyph } from "./pages/artifacts/artifactPresentation";

/**
 * What a transcript needs from its owner to show artifacts in a reply: the
 * artifacts it follows, as they are now, the host's engines to draw a page,
 * and where an artifact opens beside the conversation.
 */
export interface ConversationInlinePages {
    /** Cloud previews are opened by the owner, which mints a fresh launch URL. */
    readonly previews?: {
        readonly states: HappyAgentPreviewsSnapshot;
        previewOpen(previewId: string): void;
    };
    /** The artifacts the transcript shows, as the owner's store holds them. */
    readonly artifacts: HappyAgentInlineArtifactsSnapshot;
    /** Asks the owner's store for these artifacts; it never publishes in this call. */
    artifactsRequest(artifactIds: readonly HappyAgentArtifactId[]): void;
    /**
     * Asks the owner's store for the content of artifacts shown expanded that
     * are not pages; it never publishes in this call.
     */
    artifactsContentRequest(artifactIds: readonly HappyAgentArtifactId[]): void;
    /** Draws an artifact's page served at `url`; absent where the host has no engine. */
    readonly artifactRender?: (url: string, fit: InlinePageFit) => ReactNode;
    /**
     * Draws a live artifact's page through the network it was made on, in a
     * browser profile of that artifact's own: its cookies and storage are
     * never the workspace browser's or another artifact's.
     */
    readonly liveRender?: (
        artifactId: HappyAgentArtifactId,
        live: HappyAgentArtifactLive,
        fit: InlinePageFit,
    ) => ReactNode;
    /**
     * Opens an artifact beside the conversation: the numbered version a call
     * recorded, or without one its latest version, followed as it changes.
     */
    artifactOpen(artifactId: HappyAgentArtifactId, version?: number): void;
    /** Opens a web page beside the conversation. */
    pageOpen(url: string): void;
    /**
     * Reads and opens the `happy://` links to Happy entities a Markdown
     * artifact carries, as the transcript's own messages do.
     */
    readonly entities?: MessageReferences;
    /**
     * Runs what a Gen UI artifact's controls ask for in this conversation.
     * Absent, its controls report nowhere.
     */
    readonly genUi?: GenUiInlineHost;
}

/** One row's artifact: its geometry for the row model and the props that draw it. */
export interface ConversationInlinePage {
    readonly geometry: InlinePageGeometry;
    readonly props: InlinePageProps;
}

/** What the reader did to an artifact in a reply here; local to this reader and window. */
export interface ConversationInlinePageLocal {
    collapsed(key: string): boolean | undefined;
    collapsedSet(key: string, collapsed: boolean): void;
    height(key: string): number | undefined;
    heightSet(key: string, height: number): void;
}

/**
 * The newest call that shows each artifact. An artifact a conversation shows
 * starts expanded only there, where it was last taken up; the calls before
 * that start folded to its title, and can be expanded the same way.
 */
export function conversationInlineArtifactLeads(
    entries: readonly ConversationEntry[],
): ReadonlyMap<HappyAgentArtifactId, string> {
    const leads = new Map<HappyAgentArtifactId, string>();
    for (const entry of entries) {
        if (entry.kind !== "agentActivity" || entry.activity.kind !== "tool") continue;
        const presentation = entry.activity.tool.presentation;
        if (presentation?.type !== "artifact") continue;
        leads.set(presentation.artifactId, entryKey(entry));
    }
    return leads;
}

/**
 * Whether an artifact starts expanded where it was last taken up. Its author's
 * display preference decides: `inline_expanded` starts open, `inline_compact`
 * and `side` start at their title. Without one, what reads at a glance — a
 * page, a picture, a recording — starts open, and a document someone reads
 * through starts at its title.
 */
function artifactStartsExpanded(
    display: HappyAgentArtifactDisplay | null,
    type: HappyAgentArtifactType,
): boolean {
    if (display !== null) return display === "inline_expanded";
    return (
        type === "html" ||
        type === "image" ||
        type === "image_series" ||
        type === "video" ||
        type === "gen_ui"
    );
}

/**
 * The row a transcript shows for a call's artifact or web page, or `undefined`
 * for any other call. Every artifact is the same row, whatever its type and
 * however often the conversation names it: its title, which opens it beside
 * the conversation, and its content under it once expanded — a page drawn by
 * an engine the host supplies, or a document, picture, or recording drawn
 * here. Only where it starts differs.
 */
export function conversationInlinePage(
    entry: ConversationEntry,
    rowKey: string,
    pages: ConversationInlinePages,
    leads: ReadonlyMap<HappyAgentArtifactId, string>,
    local: ConversationInlinePageLocal,
): ConversationInlinePage | undefined {
    if (entry.kind !== "agentActivity" || entry.activity.kind !== "tool") return undefined;
    const presentation = entry.activity.tool.presentation;
    if (presentation?.type === "preview") {
        const state = pages.previews?.states.get(presentation.previewId);
        const status =
            state?.type === "opening"
                ? "Opening…"
                : state?.type === "missing"
                  ? "Preview no longer available"
                  : state?.type === "error"
                    ? state.error.code === "popup_blocked"
                        ? "Allow pop-ups for Happy"
                        : "Could not open preview"
                    : state?.type === "available"
                      ? state.status === "node_offline"
                          ? "Machine offline"
                          : state.status === "node_upgrade_required"
                            ? "Machine needs an update"
                            : state.status === "no_compute"
                              ? "No compute attached"
                              : undefined
                      : undefined;
        const geometry: InlinePageGeometry = {
            placement: "title",
            collapsed: true,
            statusLine: true,
        };
        return {
            geometry,
            props: {
                title: `Port ${String(presentation.port)}`,
                glyph: <Icon name="globe" size={16} />,
                geometry,
                openLabel: "Open preview",
                openAriaLabel: `Open preview on port ${String(presentation.port)}`,
                openDisabled: state?.type === "opening" || state?.type === "missing",
                ...(pages.previews
                    ? { onOpenSide: () => pages.previews?.previewOpen(presentation.previewId) }
                    : {}),
                ...(status === undefined ? {} : { status }),
                ...(state?.type === "error" ? { statusDescription: state.error.message } : {}),
                onHeightChange: (next) => local.heightSet(rowKey, next),
                "data-testid": "conversation-preview",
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
        const site = artifact?.site;
        // An app is never run in a reply: a game in a chat row would take the
        // scrolling and the keys the transcript needs. It is its title, which
        // opens it beside the conversation, where it fills its own surface.
        const app = type === "html" && live === undefined && artifact?.pageMode === "app";
        const lead = leads.get(artifactId) === entryKey(entry);
        const collapsed =
            local.collapsed(rowKey) ??
            !(lead && artifactStartsExpanded(artifact?.display ?? null, type));
        // What it can be expanded into here. A page needs the host's engine,
        // and a document is read beside the chat, where it has a viewer.
        const expandable =
            !gone &&
            !app &&
            (type === "html"
                ? live
                    ? pages.liveRender !== undefined
                    : pages.artifactRender !== undefined && site?.type !== "unavailable"
                : type === "markdown" ||
                  type === "image" ||
                  type === "image_series" ||
                  type === "video" ||
                  type === "gen_ui");
        const placement = expandable ? "inline" : "title";
        if (placement === "inline" && !collapsed && type !== "html" && artifact)
            pages.artifactsContentRequest([artifactId]);
        const height = local.height(rowKey);
        const geometry: InlinePageGeometry = {
            placement,
            collapsed,
            ...(height === undefined ? {} : { height }),
        };
        const title = artifact?.title || presentation.title || "Untitled artifact";
        // A call that recorded one version names it, and opens that version,
        // once it is no longer the latest; a call that follows the artifact
        // always shows its latest.
        const latest = artifact?.latestVersion;
        const recorded =
            presentation.shows === "version" &&
            latest !== undefined &&
            presentation.version !== latest
                ? presentation.version
                : undefined;
        const status = gone
            ? held?.type === "missing"
                ? "Unavailable"
                : "Deleted"
            : app
              ? recorded === undefined
                  ? "App"
                  : `App · Version ${String(recorded)}`
              : recorded === undefined || latest === undefined
                ? undefined
                : placement === "inline" && !collapsed
                  ? `Version ${String(recorded)} · showing the latest, ${String(latest)}`
                  : `Version ${String(recorded)}`;
        // Opened beside the chat, it stays as it was in the chat: the reader
        // folds it themselves if they no longer want it there.
        const openSide = gone ? undefined : () => pages.artifactOpen(artifactId, recorded);
        const liveRender = pages.liveRender;
        const render = pages.artifactRender;
        const content = artifact?.content;
        const page =
            !expandable || artifact === undefined
                ? undefined
                : live && liveRender
                  ? {
                        key: `${artifactId}:${live.networkId}:${live.url}`,
                        render: (fit: InlinePageFit) => liveRender(artifactId, live, fit),
                    }
                  : type === "html"
                    ? site?.type === "opened" && render
                        ? {
                              key: site.url,
                              render: (fit: InlinePageFit) => render(site.url, fit),
                          }
                        : undefined
                    : content
                      ? {
                            key: `${artifactId}:${String(content.version)}`,
                            render: (fit: InlinePageFit) => (
                                <ArtifactInlineContent
                                    artifactType={type}
                                    content={content}
                                    {...(pages.entities ? { entities: pages.entities } : {})}
                                    fit={fit}
                                    {...(pages.genUi ? { genUi: pages.genUi } : {})}
                                />
                            ),
                        }
                      : undefined;
        return {
            geometry,
            props: {
                title,
                glyph: live ? (
                    <Icon name="globe" size={16} />
                ) : app ? (
                    <Icon name="full-screen" size={16} />
                ) : (
                    <ArtifactTypeGlyph size={16} type={type} />
                ),
                geometry,
                ...(page ? { page } : {}),
                ...(status ? { status } : {}),
                ...(artifact?.background && type === "html"
                    ? { background: artifact.background }
                    : {}),
                ...(expandable
                    ? { onCollapsedChange: (next: boolean) => local.collapsedSet(rowKey, next) }
                    : {}),
                ...(openSide
                    ? {
                          onOpenSide: openSide,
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
                ...(app ? { openLabel: "Open" } : {}),
                onHeightChange: (next) => local.heightSet(rowKey, next),
                "data-testid": "conversation-inline-artifact",
            },
        };
    }
    if (presentation?.type === "page") {
        // A page from the deprecated show_page is not run inline: its network
        // has no rule for where the page may connect, which a live artifact's
        // has. It keeps its title, and the reader may open it beside the chat.
        const url = presentation.url;
        const geometry: InlinePageGeometry = { placement: "title", collapsed: true };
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
