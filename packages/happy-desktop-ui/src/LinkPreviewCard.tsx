import { t } from "happy-desktop-i18n";
import type { HappyAgentArtifactType } from "happy-desktop-state";
import type { CSSProperties, MouseEvent } from "react";
import { Icon, type IconName } from "./Icon";
import { ArtifactTypeGlyph } from "./pages/artifacts/artifactPresentation";
import {
    linkPreviewArtifactTextWidth,
    linkPreviewSiteName,
    linkPreviewText,
    LINK_PREVIEW_PADDING,
    type LinkPreviewCardLayout,
    type LinkPreviewContent,
} from "./linkPreviewLayout";
import { mediaPictureArrived, mediaPictureHeld } from "./mediaPicture";
import type { LinkOpenHandler, LinkOpenPlacement } from "./MessageMarkdown";
import { Avatar } from "./Avatar";
import { thumbhashDataUrl } from "./thumbhashDataUrl";
import type { EntityIconTile } from "./EntityIconImage";

/** A link's preview as the card draws it: its words, and its picture where it can be fetched. */
export type LinkPreviewCardPreview = LinkPreviewContent & {
    readonly image?:
        | {
              readonly width: number;
              readonly height: number;
              /** Where the picture's bytes are; absent, its placeholder stands alone. */
              readonly url?: string | undefined;
              /** Base64 ThumbHash shown in the picture's box until it lands. */
              readonly thumbhash?: string | undefined;
              /** Says it is an entity's icon, art or emoji, drawn on its tile as entity icons are. */
              readonly tile?: EntityIconTile | undefined;
          }
        | undefined;
    /** An artifact's type, whose glyph stands in its square when it has no cover. */
    readonly artifactType?: HappyAgentArtifactType | undefined;
    /** The colour an artifact asks to be shown on, behind its cover. */
    readonly background?: string | undefined;
    /**
     * For an item on this server other than an artifact, such as an agent, a
     * channel, or a person: the glyph that stands in its square without a
     * picture, in place of an artifact type's.
     */
    readonly glyph?: IconName | undefined;
    /** Its picture is a person's face, drawn round. */
    readonly round?: boolean | undefined;
};

export type LinkPreviewCardProps = {
    readonly preview: LinkPreviewCardPreview;
    /** From `linkPreviewCardLayout`, at the width of the text column the card sits in. */
    readonly layout: LinkPreviewCardLayout;
    /**
     * Opens a picture link's picture full size. Absent, the picture opens its
     * link as every other card does.
     */
    readonly onImageOpen?: (() => void) | undefined;
    /**
     * Opens what the card shows in the app, for a link that is the app's own,
     * such as an artifact's: the card is then a button, never a web link.
     */
    readonly onOpen?: (() => void) | undefined;
    /**
     * Opens the link in the place the reader did not make the default, on a
     * Cmd-click (Ctrl-click off macOS), as a link in the message's text does.
     */
    readonly onLinkOpen?: LinkOpenHandler | undefined;
    readonly linkOpenDefault?: LinkOpenPlacement | undefined;
    readonly className?: string;
    readonly style?: CSSProperties;
    readonly "data-testid"?: string;
};

/** The bodies already on screen, so a card that arrives in one later is seen arriving. */
const hostsShown = new WeakSet<Element>();

/**
 * Records a message body as on screen: a ref callback on the element a card
 * closes. Refs attach children first, so a body drawn with its card from its
 * first frame is recorded after the card and the card simply stands there.
 */
export function linkPreviewHostShown(element: HTMLElement | null): void {
    if (element) hostsShown.add(element);
}

/** Whether an element stands in a message body already on screen (`linkPreviewHostShown`). */
export function linkPreviewHostIsShown(element: Element): boolean {
    const host = element.closest(".happy-message__body");
    return host !== null && hostsShown.has(host);
}

/**
 * A card arriving in a bubble already on screen, as the reader's own send's
 * does once its link has been read: the bubble grows down to take it in its
 * reserved room and the card fades in, once (`link-preview-card.css`). A card
 * drawn with its bubble, or brought back into view, does not move.
 */
function linkPreviewCardMounted(card: HTMLElement | null): void {
    const host = card?.parentElement;
    if (!card || !host || !hostsShown.has(host)) return;
    host.dataset.linkPreviewArriving = "";
    card.dataset.arriving = "";
    card.addEventListener(
        "animationend",
        () => {
            delete host.dataset.linkPreviewArriving;
            delete card.dataset.arriving;
        },
        { once: true },
    );
}

function LinkPreviewPicture(props: {
    readonly image: NonNullable<LinkPreviewCardPreview["image"]>;
    readonly width: number;
    readonly height: number;
    readonly video?: boolean;
}) {
    const placeholder = props.image.thumbhash ? thumbhashDataUrl(props.image.thumbhash) : undefined;
    return (
        <span
            className="happy-link-preview-card__image"
            data-happy-desktop-ui="link-preview-card-image"
            style={{
                width: `${String(props.width)}px`,
                height: `${String(props.height)}px`,
                ...(placeholder ? { backgroundImage: `url(${placeholder})` } : {}),
            }}
        >
            {props.image.url ? (
                <img
                    alt=""
                    draggable={false}
                    loading="lazy"
                    onLoad={mediaPictureArrived}
                    ref={mediaPictureHeld}
                    src={props.image.url}
                />
            ) : null}
            {props.video ? (
                <span
                    className="happy-link-preview-card__play"
                    data-happy-desktop-ui="link-preview-card-play"
                >
                    <Icon name="play" size={20} />
                </span>
            ) : null}
        </span>
    );
}

/**
 * LinkPreviewCard — what a link in a person's message points at, under the
 * message's words inside its bubble, as a messenger shows one: the site's
 * name, the page's title and a few words of it, and its picture across the
 * card, or a small square of it beside the words when it is small or square.
 * A link straight to a picture is that picture; a recording's page is its
 * poster with a play badge.
 *
 * Every box is the pixel size `layout` gives it, so the card is as tall from
 * its first frame as the transcript reserved, and its picture's ThumbHash
 * fills its box until the bytes land. Its content keeps the text column's
 * edges and its frame stands out of the column by its padding.
 *
 * The whole card is its link: a click opens it where every link in the
 * message goes, except a picture, which opens full size when the owner says
 * how.
 */
export function LinkPreviewCard(props: LinkPreviewCardProps) {
    const { preview, layout } = props;
    const title = linkPreviewText(preview.title);
    const description = linkPreviewText(preview.description);
    const site = linkPreviewSiteName(preview);
    const label = title ?? site;
    const shared = {
        className: ["happy-link-preview-card", props.className].filter(Boolean).join(" "),
        "data-happy-desktop-ui": "link-preview-card",
        "data-layout": layout.layout,
        "data-kind": preview.kind,
        "data-testid": props["data-testid"],
        ref: linkPreviewCardMounted,
        style: {
            ...props.style,
            width: `${String(layout.width)}px`,
            height: `${String(layout.height)}px`,
        },
    } as const;
    const content =
        layout.layout === "artifact" ? (
            <>
                <span
                    className="happy-link-preview-card__image"
                    data-happy-desktop-ui="link-preview-card-image"
                    data-round={preview.round ? "" : undefined}
                    style={{
                        width: `${String(layout.imageWidth)}px`,
                        height: `${String(layout.imageHeight)}px`,
                        ...(preview.background ? { backgroundColor: preview.background } : {}),
                        ...(preview.image?.thumbhash
                            ? {
                                  backgroundImage: `url(${thumbhashDataUrl(preview.image.thumbhash)})`,
                              }
                            : {}),
                    }}
                >
                    {preview.image?.tile ? (
                        <Avatar
                            imageTile={preview.image.tile}
                            {...(preview.image.url ? { imageUrl: preview.image.url } : {})}
                            initials=""
                            style={{ width: "100%", height: "100%" }}
                            type="agent"
                        />
                    ) : preview.image?.url ? (
                        <img
                            alt=""
                            draggable={false}
                            loading="lazy"
                            onLoad={mediaPictureArrived}
                            ref={mediaPictureHeld}
                            src={preview.image.url}
                        />
                    ) : (
                        <span
                            className="happy-link-preview-card__glyph"
                            data-happy-desktop-ui="link-preview-card-glyph"
                        >
                            {preview.glyph ? (
                                <Icon name={preview.glyph} size={18} />
                            ) : (
                                <ArtifactTypeGlyph
                                    size={18}
                                    type={preview.artifactType ?? "unknown"}
                                />
                            )}
                        </span>
                    )}
                </span>
                <span
                    className="happy-link-preview-card__text"
                    data-happy-desktop-ui="link-preview-card-text"
                    style={{ width: `${String(linkPreviewArtifactTextWidth(layout))}px` }}
                >
                    <span
                        className="happy-link-preview-card__title"
                        data-happy-desktop-ui="link-preview-card-title"
                        style={{ height: `${String(layout.titleHeight)}px` }}
                    >
                        {label}
                    </span>
                    {description && layout.descriptionHeight > 0 ? (
                        <span
                            className="happy-link-preview-card__description"
                            data-happy-desktop-ui="link-preview-card-description"
                            style={{
                                width: `${String(layout.descriptionWidth ?? linkPreviewArtifactTextWidth(layout))}px`,
                                height: `${String(layout.descriptionHeight)}px`,
                            }}
                        >
                            {description}
                        </span>
                    ) : null}
                </span>
            </>
        ) : layout.layout === "image" && preview.image ? (
            <LinkPreviewPicture
                height={layout.imageHeight}
                image={preview.image}
                width={layout.imageWidth}
            />
        ) : (
            <>
                <span
                    className="happy-link-preview-card__text"
                    data-happy-desktop-ui="link-preview-card-text"
                    style={
                        layout.layout === "compact"
                            ? {
                                  width: `${String(layout.width - 2 * LINK_PREVIEW_PADDING - layout.imageWidth - 12)}px`,
                              }
                            : undefined
                    }
                >
                    <span
                        className="happy-link-preview-card__site"
                        data-happy-desktop-ui="link-preview-card-site"
                        style={{ height: `${String(layout.siteHeight)}px` }}
                    >
                        {site}
                    </span>
                    {title && layout.titleHeight > 0 ? (
                        <span
                            className="happy-link-preview-card__title"
                            data-happy-desktop-ui="link-preview-card-title"
                            style={{ height: `${String(layout.titleHeight)}px` }}
                        >
                            {title}
                        </span>
                    ) : null}
                    {description && layout.descriptionHeight > 0 ? (
                        <span
                            className="happy-link-preview-card__description"
                            data-happy-desktop-ui="link-preview-card-description"
                            style={{ height: `${String(layout.descriptionHeight)}px` }}
                        >
                            {description}
                        </span>
                    ) : null}
                </span>
                {preview.image && layout.imageWidth > 0 ? (
                    <LinkPreviewPicture
                        height={layout.imageHeight}
                        image={preview.image}
                        video={preview.kind === "video"}
                        width={layout.imageWidth}
                    />
                ) : null}
            </>
        );
    const onOpen = props.onOpen;
    if (onOpen)
        return (
            <button
                {...shared}
                aria-label={t().shell.linkPreview.openNamed({ name: label })}
                onClick={() => onOpen()}
                type="button"
            >
                {content}
            </button>
        );
    const onImageOpen = props.onImageOpen;
    if (layout.layout === "image" && onImageOpen)
        return (
            <button
                {...shared}
                aria-label={t().shell.linkPreview.openNamed({ name: label })}
                onClick={() => onImageOpen()}
                type="button"
            >
                {content}
            </button>
        );
    const onLinkOpen = props.onLinkOpen;
    const linkOpenDefault = props.linkOpenDefault;
    return (
        <a
            {...shared}
            aria-label={label === site ? site : `${label}, ${site}`}
            draggable={false}
            href={preview.url}
            onClick={
                onLinkOpen && linkOpenDefault
                    ? (event: MouseEvent<HTMLAnchorElement>) => {
                          if (!event.metaKey && !event.ctrlKey) return;
                          event.preventDefault();
                          onLinkOpen(
                              preview.url,
                              linkOpenDefault === "browser" ? "panel" : "browser",
                          );
                      }
                    : undefined
            }
            rel="noopener noreferrer nofollow"
            target="_blank"
        >
            {content}
        </a>
    );
}
