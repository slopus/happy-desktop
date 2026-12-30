import { Fragment, useContext, useState } from "react";
import {
    happyAgentEntityTile,
    type HappyAgentArtifact,
    type HappyAgentArtifactId,
} from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { Avatar } from "../../Avatar";
import { Badge } from "../../Badge";
import { ContextMenu } from "../../ContextMenu";
import { MediaImageTile } from "../../ConversationMedia";
import type { MenuItem } from "../../Menu";
import { ENTITY_EDIT_MENU_ID, EntityEditContext, entityEditMenuItem } from "../../EntityEdit";
import { LinkCopyContext } from "../../LinkContextMenu";
import { ShareOpenContext } from "../../ShareOpenContext";
import { SHARE_MENU_ID, shareMenuItem } from "../../shareMenu";
import { thumbhashDataUrl } from "../../thumbhashDataUrl";
import { ArtifactTypeGlyph, type HappyAgentArtifactLabels } from "./artifactPresentation";

export interface HappyAgentArtifactRowProps {
    artifact: HappyAgentArtifact;
    labels: HappyAgentArtifactLabels;
    /** `page` is the catalog's full row; `panel` is the narrow one beside a chat. */
    density: "page" | "panel";
    /** The artifact is the one open in the viewer. */
    selected?: boolean;
    onOpen: (artifactId: HappyAgentArtifactId) => void;
}

/** The 16:9 slot a row leads with, by density: its picture, or its type's glyph. */
const THUMBNAIL = {
    page: { width: 80, height: 45, glyph: 18 },
    panel: { width: 64, height: 36, glyph: 16 },
} as const;

/**
 * One artifact in a list: its picture, what it is called, where it was made and
 * by whom, when it last changed, and how many versions it has. The whole row
 * opens it, and its context menu shares it or copies its link, and edits its
 * name and picture. A deleted artifact stays readable as a record of what was there,
 * in secondary type and marked as gone.
 *
 * Every row leads with the same 16:9 slot, so every row is one height: a wide
 * cover fills it, a square one stands whole in its middle on the artifact's
 * background, an image or video without a cover fills it with its own
 * picture, and any other artifact, or a deleted one, wears its type's glyph
 * there instead. The picture is the daemon's still preview where it made one,
 * painted first as its ThumbHash, and never moves: an animated cover read
 * whole shows only its first frame.
 */
export function HappyAgentArtifactRow(props: HappyAgentArtifactRowProps) {
    const artifact = props.artifact;
    // An artifact on a server with no link that leaves the app offers none.
    const link = useContext(LinkCopyContext)(`happy://artifacts/${artifact.id}`);
    const shareOpen = useContext(ShareOpenContext);
    const editFind = useContext(EntityEditContext);
    const [menu, setMenu] = useState<{ readonly x: number; readonly y: number } | undefined>();
    const deleted = artifact.status === "deleted";
    // A deleted artifact is a record of what was there, and changes no more.
    const edit = deleted ? undefined : editFind({ kind: "artifact", artifact });
    const items: MenuItem[] = [
        ...(link === undefined
            ? []
            : shareOpen && !deleted
              ? [shareMenuItem()]
              : [
                    {
                        kind: "item" as const,
                        id: ARTIFACT_LINK_COPY,
                        label: t().content.artifacts.copyLinkToArtifact,
                        icon: "link" as const,
                    },
                ]),
        ...(edit ? [entityEditMenuItem(edit.disabled)] : []),
    ];
    const thumbnail = THUMBNAIL[props.density];
    const picture = deleted ? null : artifact.thumbnail;
    // Without a cover or preview, the artifact's own picture stands whole in
    // the slot's middle, as a square cover does, before its type's glyph.
    const own = deleted || picture !== null ? null : artifact.image;
    const square = picture?.kind === "cover" && picture.aspect === "square";
    const placeholderUrl =
        picture === null || picture.thumbhash === null
            ? undefined
            : thumbhashDataUrl(picture.thumbhash);
    const words = t().content.artifacts;
    const changed =
        deleted && artifact.deletedAt !== null
            ? words.deletedAt({ time: props.labels.time(artifact.deletedAt) })
            : props.labels.time(artifact.updatedAt);
    // The catalog row has the width to say everything; the row beside a chat
    // keeps where and when, since the chat already says most of the rest.
    const place = props.labels.source(artifact.source);
    const author = props.labels.author(artifact.createdBy);
    const meta =
        props.density === "page"
            ? [
                  t().content.artifactType({ type: artifact.type }),
                  ...(place === undefined ? [] : [place]),
                  ...(author === place ? [] : [author]),
              ]
            : [place ?? author];
    return (
        <>
            <button
                aria-current={props.selected ? "true" : undefined}
                className="happy-agent-artifact-row"
                data-artifact-id={artifact.id}
                data-density={props.density}
                data-happy-desktop-ui="happy-agent-artifact-row"
                data-status={artifact.status}
                onClick={() => props.onOpen(artifact.id)}
                onContextMenu={
                    items.length === 0
                        ? undefined
                        : (event) => {
                              event.preventDefault();
                              setMenu({ x: event.clientX, y: event.clientY });
                          }
                }
                type="button"
            >
                <span
                    aria-hidden="true"
                    className="happy-agent-artifact-row__thumbnail"
                    data-aspect={
                        own !== null
                            ? "square"
                            : picture?.kind === "cover"
                              ? picture.aspect
                              : undefined
                    }
                    data-happy-desktop-ui="happy-agent-artifact-row-thumbnail"
                    data-type={artifact.type}
                    style={
                        picture?.kind === "cover" && artifact.background !== null
                            ? { background: artifact.background }
                            : undefined
                    }
                >
                    {own?.icon !== undefined ? (
                        <Avatar
                            imageTile={happyAgentEntityTile(own.icon)}
                            {...(own.url ? { imageUrl: own.url } : {})}
                            initials=""
                            style={{ width: thumbnail.height, height: thumbnail.height }}
                            type="agent"
                        />
                    ) : own !== null ? (
                        <MediaImageTile
                            alt=""
                            className="happy-agent-artifact-row__cover"
                            fit="cover"
                            height={thumbnail.height}
                            placeholderUrl={thumbhashDataUrl(own.thumbhash)}
                            still
                            url={own.url}
                            width={thumbnail.height}
                        />
                    ) : picture === null ? (
                        <ArtifactTypeGlyph size={thumbnail.glyph} type={artifact.type} />
                    ) : (
                        <MediaImageTile
                            alt=""
                            className="happy-agent-artifact-row__cover"
                            fit={square ? "contain" : "cover"}
                            height={thumbnail.height}
                            {...(placeholderUrl === undefined ? {} : { placeholderUrl })}
                            still={picture.kind === "cover" && !picture.preview}
                            url={picture.url}
                            width={square ? thumbnail.height : thumbnail.width}
                        />
                    )}
                </span>
                <span className="happy-agent-artifact-row__text">
                    <span className="happy-agent-artifact-row__headline">
                        <span className="happy-agent-artifact-row__title">
                            {artifact.title || t().content.untitled}
                        </span>
                        {deleted ? <Badge label={words.deleted} variant="danger" /> : null}
                        <span
                            className="happy-agent-artifact-row__version"
                            title={words.version({ number: String(artifact.latestVersion) })}
                        >
                            {words.versionShort({ number: String(artifact.latestVersion) })}
                        </span>
                    </span>
                    <span className="happy-agent-artifact-row__meta">
                        {meta.map((part, index) => (
                            // A fixed sequence of facts, never reordered.
                            <Fragment key={index}>
                                {index > 0 ? (
                                    <span
                                        aria-hidden="true"
                                        className="happy-agent-artifact-row__meta-dot"
                                    >
                                        ·
                                    </span>
                                ) : null}
                                <span className="happy-agent-artifact-row__meta-part">{part}</span>
                            </Fragment>
                        ))}
                        <span aria-hidden="true" className="happy-agent-artifact-row__meta-dot">
                            ·
                        </span>
                        {/* When is the one fact a narrow row must keep whole. */}
                        <span className="happy-agent-artifact-row__meta-time">{changed}</span>
                    </span>
                </span>
            </button>
            {/* Beside the row rather than in it, so a choice in the menu is
                never also a click on the row. */}
            {menu && items.length > 0 ? (
                <ContextMenu
                    data-testid="happy-agent-artifact-row-menu"
                    items={items}
                    onClose={() => setMenu(undefined)}
                    onSelect={(id) => {
                        setMenu(undefined);
                        if (id === SHARE_MENU_ID) {
                            shareOpen?.({
                                kind: "artifact",
                                title: artifact.title,
                                url: `happy://artifacts/${artifact.id}`,
                            });
                            return;
                        }
                        if (id === ENTITY_EDIT_MENU_ID) {
                            edit?.open(menu);
                            return;
                        }
                        if (id !== ARTIFACT_LINK_COPY || link === undefined) return;
                        void navigator.clipboard.writeText(link).catch(() => undefined);
                    }}
                    x={menu.x}
                    y={menu.y}
                />
            ) : null}
        </>
    );
}

const ARTIFACT_LINK_COPY = "artifact-link-copy";
