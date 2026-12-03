import {
    happyAgentArtifactReferenceResolve,
    type HappyAgentGenUiActionResult,
    type HappyAgentGenUiSource,
    type HappyAgentArtifactType,
    type HappyAgentInlineArtifactContent,
} from "happy-desktop-state";
import { useState } from "react";
import { ConversationMedia } from "../../ConversationMedia";
import {
    GenUiArtifact,
    type GenUiClusterSecretHost,
    type GenUiHandbookHost,
    type GenUiPluginHost,
    type GenUiSecretHost,
} from "../../genUi/GenUiArtifact";
import type { GenUiActionType } from "../../genUi/genUiRender";
import type { GenUiActionHandler } from "../../genUi/GenUiRenderView";
import type { InlinePageFit } from "../../inlinePageFit";
import { Lightbox } from "../../Lightbox";
import { MarkdownDocument, type MarkdownDocumentReferences } from "../../MarkdownDocument";
import type { MessageReferences } from "../../messageReferences";
import { ModalOverlay } from "../../ModalOverlay";
import { artifactFileName } from "./artifactPresentation";

export interface ArtifactInlineContentProps {
    readonly artifactType: HappyAgentArtifactType;
    readonly content: HappyAgentInlineArtifactContent;
    /** Reads and opens the `happy://` links to Happy entities a document carries. */
    readonly entities?: MessageReferences;
    /** Told every height the content settles on, or that it could not be read. */
    readonly fit: InlinePageFit;
    /** Runs what a Gen UI artifact's controls ask for, in this conversation. */
    readonly genUi?: GenUiInlineHost;
}

/** What a Gen UI artifact in a reply may ask its conversation to do. */
export interface GenUiInlineHost {
    readonly onAction: GenUiActionHandler;
    readonly actionsSupported: ReadonlySet<GenUiActionType>;
    /** Opens and saves a Happy Agent's `secret` forms. */
    readonly secrets?: GenUiSecretHost;
    /** Opens and saves `cluster_secret` forms, on a Happy Cloud server. */
    readonly clusterSecrets?: GenUiClusterSecretHost;
    /** Opens `plugin` elements' pages and submits their setup to the agent that asked. */
    readonly plugins?: GenUiPluginHost;
    readonly handbook?: GenUiHandbookHost;
    /** A version's element states, where the server answers actions with results. */
    readonly results?: (
        source: HappyAgentGenUiSource,
    ) => ReadonlyMap<string, HappyAgentGenUiActionResult>;
}

/**
 * An artifact other than a page, laid into a reply: a Markdown document in the
 * flow of the reply at its full height, or its pictures and recordings the way
 * the chat shows presented files. It measures itself the way a page's engine
 * measures a page, so the transcript reserves exactly what it paints.
 *
 * A picture or recording clicked here opens full screen over the window, the
 * way any picture in the chat does, and steps through the rest of the artifact
 * from there; the artifact itself opens beside the chat only from its title.
 */
export function ArtifactInlineContent(props: ArtifactInlineContentProps) {
    const { content, fit } = props;
    const [viewing, setViewing] = useState<number | null>(null);
    const files = content.type === "files" ? content.files : [];
    const kind = props.artifactType === "video" ? "video" : "image";
    const shownIndex = viewing === null ? undefined : Math.min(viewing, files.length - 1);
    const shown = shownIndex === undefined ? undefined : files[shownIndex];
    const step = (direction: 1 | -1) => {
        if (shownIndex === undefined) return;
        setViewing((shownIndex + direction + files.length) % files.length);
    };
    const measure = (node: HTMLDivElement | null) => {
        if (!node) return;
        if (content.type === "failed") {
            fit.failed(content.error.message);
            return;
        }
        const observer = new ResizeObserver(() =>
            fit.heightChanged(node.getBoundingClientRect().height),
        );
        observer.observe(node);
        return () => observer.disconnect();
    };
    return (
        <div
            className="happy-artifact-inline-content"
            data-happy-desktop-ui="artifact-inline-content"
        >
            <div className="happy-artifact-inline-content__measure" ref={measure}>
                {content.type === "markdown" ? (
                    <MarkdownDocument
                        {...(props.entities ? { entities: props.entities } : {})}
                        flow="inline"
                        references={markdownReferences(content)}
                        text={content.text}
                    />
                ) : content.type === "gen_ui" ? (
                    <GenUiArtifact
                        files={content.files}
                        render={content.render}
                        source={content.source}
                        {...(props.genUi ? genUiArtifactHost(props.genUi) : {})}
                    />
                ) : content.type === "files" ? (
                    <ConversationMedia
                        items={content.files.map((link) => ({
                            kind,
                            name: link.file.path,
                            mimeType: link.file.mimeType,
                            size: link.file.size,
                            url: link.url,
                        }))}
                        onItemOpen={setViewing}
                    />
                ) : null}
            </div>
            {shown !== undefined && shownIndex !== undefined ? (
                <ModalOverlay onDismiss={() => setViewing(null)} placement="fill">
                    <Lightbox
                        alt={artifactFileName(shown.file.path)}
                        caption={artifactFileName(shown.file.path)}
                        {...(kind === "video"
                            ? { videoUrl: shown.url }
                            : {
                                  imageUrl: shown.url,
                                  adjacentImages: {
                                      previous:
                                          files[(shownIndex - 1 + files.length) % files.length]
                                              ?.url,
                                      next: files[(shownIndex + 1) % files.length]?.url,
                                  },
                              })}
                        navigationLabel={kind}
                        onClose={() => setViewing(null)}
                        {...(files.length > 1
                            ? {
                                  onNext: () => step(1),
                                  onPrevious: () => step(-1),
                                  position: { index: shownIndex, total: files.length },
                              }
                            : {})}
                    />
                </ModalOverlay>
            ) : null}
        </div>
    );
}

/** Resolves a document's pictures and links against the other files of its version. */
function markdownReferences(
    content: Extract<HappyAgentInlineArtifactContent, { type: "markdown" }>,
): MarkdownDocumentReferences {
    return {
        image: (src) => {
            const target = happyAgentArtifactReferenceResolve(content.entryPath, src);
            return target.type === "file" ? content.files.get(target.path) : undefined;
        },
        link: () => undefined,
    };
}

/** What a Gen UI artifact takes from the host it is drawn in. */
export function genUiArtifactHost(host: GenUiInlineHost) {
    return {
        actionsSupported: host.actionsSupported,
        onAction: host.onAction,
        ...(host.secrets ? { secrets: host.secrets } : {}),
        ...(host.clusterSecrets ? { clusterSecrets: host.clusterSecrets } : {}),
        ...(host.plugins ? { plugins: host.plugins } : {}),
        ...(host.handbook ? { handbook: host.handbook } : {}),
        ...(host.results ? { results: host.results } : {}),
    };
}
