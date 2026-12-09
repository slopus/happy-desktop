import type { ReactNode } from "react";
import { Icon } from "./Icon";
import { ARTIFACT_CARD_PREVIEW_HEIGHT, artifactCardHeight } from "./inlinePageFit";
import { mediaPictureArrived, mediaPictureHeld } from "./mediaPicture";
import { useMessageListDisclosureAnchor } from "./messageListDisclosureAnchor";
import { usePeekLink, type PeekLink } from "./peekLinks";
import { thumbhashDataUrl } from "./thumbhashDataUrl";

/** The picture a card leads with: where its bytes are, and its ThumbHash until they land. */
export interface ConversationArtifactCardPreview {
    readonly url: string;
    readonly thumbhash: string | null;
}

export interface ConversationArtifactCardProps {
    readonly title: string;
    /** The artifact's type glyph, or what stands for it, such as an app's. */
    readonly glyph: ReactNode;
    /** A note after the title: that it was deleted, or which version it opens. */
    readonly status?: string;
    /** Its cover or its own picture; absent, the card is its title line alone. */
    readonly preview?: ConversationArtifactCardPreview;
    /** Opens the artifact beside the conversation; absent, the card opens nothing. */
    onOpen?(): void;
    /**
     * What the card is, where the transcript's host peeks at it: then a click
     * peeks, and a right click offers where else it can open.
     */
    readonly peekLink?: PeekLink;
    readonly openAriaLabel?: string;
    readonly "data-testid"?: string;
}

/**
 * An artifact in a reply: a card with its picture across the top, when it has
 * one, over a line of its type's glyph, its title, and its status. The whole
 * card opens it beside the conversation; nothing is ever drawn of the artifact
 * itself in the reply, and there is nothing to expand.
 *
 * Its height is fixed by whether it has a picture (`artifactCardHeight`), so
 * the transcript reserves it before a byte of the picture arrives: the picture
 * fills its box, cropped to it, and fades in over its ThumbHash.
 */
export function ConversationArtifactCard(props: ConversationArtifactCardProps) {
    const preview = props.preview;
    const disclosureAnchor = useMessageListDisclosureAnchor();
    const peek = usePeekLink(props.onOpen ? props.peekLink : undefined);
    const onOpen = props.onOpen;
    const placeholder = preview?.thumbhash ? thumbhashDataUrl(preview.thumbhash) : undefined;
    const content = (
        <>
            {preview ? (
                <span
                    className="happy-artifact-card__preview"
                    data-happy-desktop-ui="artifact-card-preview"
                    style={{
                        height: `${String(ARTIFACT_CARD_PREVIEW_HEIGHT)}px`,
                        ...(placeholder ? { backgroundImage: `url(${placeholder})` } : {}),
                    }}
                >
                    <img
                        alt=""
                        draggable={false}
                        loading="lazy"
                        onLoad={mediaPictureArrived}
                        ref={mediaPictureHeld}
                        src={preview.url}
                    />
                </span>
            ) : null}
            <span className="happy-artifact-card__line" data-happy-desktop-ui="artifact-card-line">
                <span aria-hidden="true" className="happy-artifact-card__glyph">
                    {props.glyph}
                </span>
                <span className="happy-artifact-card__title">{props.title}</span>
                {props.status ? (
                    <span className="happy-artifact-card__status">{props.status}</span>
                ) : null}
                {onOpen ? (
                    <span aria-hidden="true" className="happy-artifact-card__open">
                        <Icon name="open-external" size={16} />
                    </span>
                ) : null}
            </span>
        </>
    );
    const shared = {
        className: "happy-artifact-card",
        "data-happy-desktop-ui": "artifact-card",
        "data-preview": preview ? "" : undefined,
        "data-testid": props["data-testid"],
        style: { height: `${String(artifactCardHeight(preview !== undefined))}px` },
    } as const;
    if (!onOpen) return <div {...shared}>{content}</div>;
    return (
        <>
            <button
                {...shared}
                aria-label={props.openAriaLabel ?? `Open ${props.title} beside the chat`}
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
