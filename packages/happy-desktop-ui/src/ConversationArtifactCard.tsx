import { Fragment, type ReactNode } from "react";
import { MediaImageTile } from "./ConversationMedia";
import { MediaModelTile } from "./MediaModelTile";
import type { ModelFormat } from "./modelViewer/modelFormat";
import {
    ARTIFACT_CARD_COVER_HEIGHT,
    ARTIFACT_CARD_SLOT,
    artifactCardHeight,
} from "./inlinePageFit";
import { useMessageListDisclosureAnchor } from "./messageListDisclosureAnchor";
import { usePeekLink, type PeekLink } from "./peekLinks";
import { thumbhashDataUrl } from "./thumbhashDataUrl";
import { t } from "happy-desktop-i18n";

/** The picture a card leads with: where its bytes are, its ThumbHash until they land, and how it sits. */
export interface ConversationArtifactCardPreview {
    readonly url: string;
    /**
     * The picture's whole file, when `url` is only its small preview: laid
     * over the preview once it has loaded, so the card ends up sharp.
     */
    readonly full?: string;
    readonly thumbhash: string | null;
    /** `cover` fills the box, cropped; `contain` stands whole in it, as a square cover does. */
    readonly fit: "cover" | "contain";
}

/** A 3D model a card draws live where a picture would be: its entry, and the parser that reads it. */
export interface ConversationArtifactCardModel {
    readonly url: string;
    readonly format: ModelFormat;
    readonly name: string;
}

export interface ConversationArtifactCardProps {
    readonly title: string;
    /** The artifact's type glyph, or what stands for it, such as an app's; drawn where it has no picture. */
    readonly glyph: ReactNode;
    /** Its latest version, as the Artifacts list shows it. */
    readonly version?: number;
    /** What it is and where it stands, in order: its type, then that it is an app or which version it opens. */
    readonly meta: readonly string[];
    /** Deleted or unavailable: its title is struck through and it opens nothing. */
    readonly gone?: boolean;
    /** Its cover or its own picture; absent, the card leads with its glyph's slot. */
    readonly preview?: ConversationArtifactCardPreview;
    /** A model artifact's own model, drawn live in the picture's box where it has no cover. */
    readonly model?: ConversationArtifactCardModel;
    /** Opens the artifact beside the conversation; absent, the card opens nothing. */
    onOpen?(): void;
    /**
     * What the card is, where the transcript's host peeks at it: then a click
     * peeks, and a right click offers where else it can open.
     */
    readonly peekLink?: PeekLink;
    /** The action of a compact card, kept visible beside even a long title. */
    readonly openLabel?: string;
    readonly openAriaLabel?: string;
    readonly "data-testid"?: string;
}

/**
 * An artifact in a reply, as the Artifacts list draws one: its title set
 * heavy beside its version, and under it what it is. With a picture, the
 * picture runs across the top of the card in a 16:9 box — a wide cover
 * cropped to it, a square one whole in its middle; without one, the card is
 * the list's row, led by the list's 16:9 slot holding its type's glyph. The
 * whole card opens it beside the conversation; nothing of the artifact itself
 * is drawn in the reply, and there is nothing to expand.
 *
 * Its height is fixed by its shape (`artifactCardHeight`), so the transcript
 * reserves it before a byte of the picture arrives.
 */
export function ConversationArtifactCard(props: ConversationArtifactCardProps) {
    const preview = props.preview;
    const model = preview === undefined ? props.model : undefined;
    const pictured = preview !== undefined || model !== undefined;
    const disclosureAnchor = useMessageListDisclosureAnchor();
    const peek = usePeekLink(props.onOpen ? props.peekLink : undefined);
    const onOpen = props.onOpen;
    const placeholderUrl =
        preview === undefined || preview.thumbhash === null
            ? undefined
            : thumbhashDataUrl(preview.thumbhash);
    const text = (
        <span className="happy-artifact-card__text">
            <span className="happy-artifact-card__headline">
                <span className="happy-artifact-card__title" title={props.title}>
                    {props.title}
                </span>
                {props.version === undefined ? null : (
                    <span
                        className="happy-artifact-card__version"
                        title={t().conversation.artifactCard.version({
                            version: String(props.version),
                        })}
                    >
                        v{props.version}
                    </span>
                )}
            </span>
            <span className="happy-artifact-card__meta">
                {props.meta.map((part, index) => (
                    // A fixed sequence of facts, never reordered.
                    <Fragment key={index}>
                        {index > 0 ? (
                            <span aria-hidden="true" className="happy-artifact-card__meta-dot">
                                ·
                            </span>
                        ) : null}
                        <span className="happy-artifact-card__meta-part">{part}</span>
                    </Fragment>
                ))}
            </span>
        </span>
    );
    const content = model ? (
        <>
            <span
                aria-hidden="true"
                className="happy-artifact-card__cover"
                data-happy-desktop-ui="artifact-card-cover"
                style={{ height: `${String(ARTIFACT_CARD_COVER_HEIGHT)}px` }}
            >
                <MediaModelTile
                    className="happy-artifact-card__picture"
                    format={model.format}
                    name={model.name}
                    style={{ width: "100%", height: "100%" }}
                    url={model.url}
                />
            </span>
            {text}
        </>
    ) : preview ? (
        <>
            <span
                aria-hidden="true"
                className="happy-artifact-card__cover"
                data-happy-desktop-ui="artifact-card-cover"
                style={{ height: `${String(ARTIFACT_CARD_COVER_HEIGHT)}px` }}
            >
                <MediaImageTile
                    alt=""
                    className="happy-artifact-card__picture"
                    fit={preview.fit}
                    {...(placeholderUrl === undefined ? {} : { placeholderUrl })}
                    still
                    style={{ width: "100%", height: "100%" }}
                    url={preview.url}
                />
                {preview.full === undefined ? null : (
                    // Over the preview, with no placeholder of its own: it
                    // stays clear until its bytes land, then fades in.
                    <MediaImageTile
                        alt=""
                        className="happy-artifact-card__picture happy-artifact-card__picture--full"
                        fit={preview.fit}
                        still
                        style={{ width: "100%", height: "100%" }}
                        url={preview.full}
                    />
                )}
            </span>
            {text}
        </>
    ) : (
        <span className="happy-artifact-card__row">
            <span
                aria-hidden="true"
                className="happy-artifact-card__slot"
                data-happy-desktop-ui="artifact-card-slot"
                style={{
                    width: `${String(ARTIFACT_CARD_SLOT.width)}px`,
                    height: `${String(ARTIFACT_CARD_SLOT.height)}px`,
                }}
            >
                {props.glyph}
            </span>
            {text}
            {onOpen && props.openLabel ? (
                <span
                    className="happy-artifact-card__action"
                    data-happy-desktop-ui="artifact-card-action"
                >
                    {props.openLabel}
                </span>
            ) : null}
        </span>
    );
    const shared = {
        className: "happy-artifact-card",
        "data-happy-desktop-ui": "artifact-card",
        "data-action": props.openLabel && onOpen ? "" : undefined,
        "data-preview": pictured ? "" : undefined,
        "data-gone": props.gone ? "" : undefined,
        "data-testid": props["data-testid"],
        style: { height: `${String(artifactCardHeight(pictured))}px` },
    } as const;
    if (!onOpen) return <div {...shared}>{content}</div>;
    return (
        <>
            <button
                {...shared}
                aria-label={
                    props.openAriaLabel ??
                    t().conversation.artifactCard.openBeside({ title: props.title })
                }
                onClick={(event) => {
                    disclosureAnchor?.(event.currentTarget);
                    if (peek) peek.onClick(event);
                    else onOpen();
                }}
                onContextMenu={peek?.onContextMenu}
                type="button"
            >
                {content}
            </button>
            {peek?.menu}
        </>
    );
}
