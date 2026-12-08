import { uiTextHeight, type MessageTextLayoutCache } from "./messageTextLayout";

/** What a link preview card is drawn from, and all its geometry reads. */
export type LinkPreviewContent = {
    readonly url: string;
    readonly kind: "page" | "image" | "video";
    readonly siteName?: string | undefined;
    readonly title?: string | undefined;
    readonly description?: string | undefined;
    /** The picture's intrinsic size, so its box is reserved before its bytes arrive. */
    readonly image?: { readonly width: number; readonly height: number } | undefined;
};

/**
 * Where a card's parts go at one content width, in whole pixels. The card
 * draws exactly these boxes, and a transcript's row model adds exactly this
 * height, so a card arriving never moves anything twice.
 */
export type LinkPreviewCardLayout = {
    /**
     * `image`: a picture link, drawn as the picture alone. `large`: the text,
     * then the picture across the card. `compact`: the text beside a small
     * square picture. `text`: a page with no picture.
     */
    readonly layout: "image" | "large" | "compact" | "text";
    /** The card's border box. */
    readonly width: number;
    readonly height: number;
    readonly siteHeight: number;
    readonly titleHeight: number;
    readonly descriptionHeight: number;
    /** The picture's box, or zero with no picture. */
    readonly imageWidth: number;
    readonly imageHeight: number;
};

/**
 * The frame's padding, by which it stands out from the text column on either
 * side: its content keeps the column's edge. Mirrored in `link-preview-card.css`.
 */
export const LINK_PREVIEW_PADDING = 8;
/** The tallest a card's picture is drawn. */
const IMAGE_MAX_HEIGHT = 320;
const IMAGE_MIN_WIDTH = 64;
const IMAGE_GAP = 8;
const THUMB = 64;
const THUMB_GAP = 12;
const TEXT_GAP = 2;
const SITE_LINE = 16;
const TITLE = { size: 14, line: 20, weight: 600, lines: 2 } as const;
const DESCRIPTION = { size: 13, line: 18, weight: 400, lines: 3 } as const;
/** A page's picture spans the card when it is at least this wide and this much wider than tall. */
const LARGE_MIN_WIDTH = 400;
const LARGE_MIN_ASPECT = 1.2;

/** Runs of white space read as one space, as the card draws them. */
export function linkPreviewText(text: string | undefined): string | undefined {
    const collapsed = text?.replace(/\s+/gu, " ").trim();
    return collapsed ? collapsed : undefined;
}

/** The name a card is headed with: the site's own, or its address's host. */
export function linkPreviewSiteName(content: LinkPreviewContent): string {
    const named = linkPreviewText(content.siteName);
    if (named) return named;
    try {
        return new URL(content.url).hostname.replace(/^www\./u, "");
    } catch {
        return content.url;
    }
}

function clampedHeight(
    text: string | undefined,
    type: { readonly size: number; readonly line: number; readonly weight: number },
    maxLines: number,
    measure: number,
    cache: MessageTextLayoutCache | undefined,
): number {
    if (!text || measure <= 0) return 0;
    const lines = Math.max(
        1,
        Math.round(
            uiTextHeight(text, type.size, type.line, measure, cache, type.weight) / type.line,
        ),
    );
    return Math.min(lines, maxLines) * type.line;
}

/**
 * The card's geometry with its content `measure` wide: the text column it
 * sits in. Its frame is `2 × LINK_PREVIEW_PADDING` wider, standing out of the
 * column by its padding on either side.
 */
export function linkPreviewCardLayout(
    content: LinkPreviewContent,
    measure: number,
    cache?: MessageTextLayoutCache,
    /**
     * Which fonts the lines are measured in (`messageTextLayoutFontGenerationGet`).
     * The cache answers for the current ones whatever is passed; a caller that
     * keeps the result names them, so a font arriving lays the card out again.
     */
    _fontGeneration?: number,
): LinkPreviewCardLayout {
    const frame = Math.max(0, Math.floor(measure)) + 2 * LINK_PREVIEW_PADDING;
    const image = content.image;
    if (content.kind === "image" && image) {
        let width = Math.min(frame, Math.max(IMAGE_MIN_WIDTH, Math.round(image.width)));
        let height = Math.round((width * image.height) / image.width);
        if (height > IMAGE_MAX_HEIGHT) {
            height = IMAGE_MAX_HEIGHT;
            width = Math.max(
                IMAGE_MIN_WIDTH,
                Math.round((IMAGE_MAX_HEIGHT * image.width) / image.height),
            );
        }
        return {
            layout: "image",
            width,
            height,
            siteHeight: 0,
            titleHeight: 0,
            descriptionHeight: 0,
            imageWidth: width,
            imageHeight: height,
        };
    }
    const inner = frame - 2 * LINK_PREVIEW_PADDING;
    const large =
        image !== undefined &&
        (content.kind === "video" ||
            (image.width >= LARGE_MIN_WIDTH && image.width / image.height >= LARGE_MIN_ASPECT));
    const compact = image !== undefined && !large;
    const textMeasure = compact ? inner - THUMB - THUMB_GAP : inner;
    const siteHeight = SITE_LINE;
    const titleHeight = clampedHeight(
        linkPreviewText(content.title),
        TITLE,
        TITLE.lines,
        textMeasure,
        cache,
    );
    const descriptionHeight = clampedHeight(
        linkPreviewText(content.description),
        DESCRIPTION,
        DESCRIPTION.lines,
        textMeasure,
        cache,
    );
    const blocks = [siteHeight, titleHeight, descriptionHeight].filter((height) => height > 0);
    const text =
        blocks.reduce((total, height) => total + height, 0) + (blocks.length - 1) * TEXT_GAP;
    if (large) {
        const imageHeight = Math.min(
            IMAGE_MAX_HEIGHT,
            Math.round((inner * image.height) / image.width),
        );
        return {
            layout: "large",
            width: frame,
            height: 2 * LINK_PREVIEW_PADDING + text + IMAGE_GAP + imageHeight,
            siteHeight,
            titleHeight,
            descriptionHeight,
            imageWidth: inner,
            imageHeight,
        };
    }
    return {
        layout: compact ? "compact" : "text",
        width: frame,
        height: 2 * LINK_PREVIEW_PADDING + (compact ? Math.max(text, THUMB) : text),
        siteHeight,
        titleHeight,
        descriptionHeight,
        imageWidth: compact ? THUMB : 0,
        imageHeight: compact ? THUMB : 0,
    };
}

/** The room above a card in a bubble: the 8px every block of a body keeps from the one before. */
export const LINK_PREVIEW_GAP = 8;

/**
 * How much a card adds to the bubble it closes: the gap above it and its
 * height, less what it takes from the bubble's lower padding so its frame
 * stands as far from the bubble's lower edge as from its sides, which is what
 * lets its corners run parallel to the bubble's. Among people the bubble's
 * padding is 11px beside and 5px below, so 3px each way; elsewhere 12px and
 * 10px, so 4px. Mirrored in `link-preview-card.css`.
 */
export function linkPreviewBlockHeight(layout: LinkPreviewCardLayout, people: boolean): number {
    return LINK_PREVIEW_GAP + layout.height - (people ? 2 : 6);
}

/** What of a card its row's height reads, for the row's cache key. */
export function linkPreviewSignature(content: LinkPreviewContent | undefined): string {
    if (content === undefined) return "";
    const image = content.image
        ? `${String(content.image.width)}x${String(content.image.height)}`
        : "";
    return `${content.kind}|${image}|${content.title ?? ""}|${content.description ?? ""}`;
}
