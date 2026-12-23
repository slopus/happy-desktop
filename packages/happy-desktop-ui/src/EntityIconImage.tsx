import { entityAvatarSizedUrl } from "./entityAvatarSizedUrl";

/**
 * The tile an entity's icon is drawn on: a tinted icon's colour (lower-case
 * `#rrggbb`) and, where the server has one, its tone for a dark theme; the
 * neutral chip full-colour icons sit on; or an emoji, drawn as text on that
 * chip in the platform's emoji font instead of any picture.
 */
export type EntityIconTile =
    | { readonly color: string; readonly darkColor?: string }
    | "neutral"
    | { readonly emoji: string };

/**
 * The server's square PNG of an entity's icon, its margin baked in, asked for
 * at the size it is drawn. With a `darkUrl` the window's dark appearance draws
 * that instead, switching with the appearance and fetching only the one shown.
 */
export function EntityIconImage(props: {
    readonly url: string;
    readonly darkUrl?: string | undefined;
    /** The size it is drawn at, in CSS pixels. */
    readonly cssPixels: number;
    readonly className?: string | undefined;
    readonly loading?: "lazy" | undefined;
    readonly "data-happy-desktop-ui"?: string;
}) {
    const image = (
        <img
            alt=""
            className={props.className}
            data-happy-desktop-ui={props["data-happy-desktop-ui"]}
            draggable={false}
            loading={props.loading}
            src={entityAvatarSizedUrl(props.url, props.cssPixels)}
        />
    );
    if (props.darkUrl === undefined) return image;
    return (
        <picture className="happy-entity-icon-image">
            <source
                media="(prefers-color-scheme: dark)"
                srcSet={entityAvatarSizedUrl(props.darkUrl, props.cssPixels)}
            />
            {image}
        </picture>
    );
}

/**
 * An emoji in the platform's emoji font (Apple Color Emoji, Segoe UI Emoji,
 * Noto Color Emoji), centred in its tile with its glyph's box at two thirds of
 * it: the sixth of a margin the server bakes into its icons.
 */
export function EntityEmoji(props: {
    readonly emoji: string;
    /** The tile's size, in CSS pixels. */
    readonly cssPixels: number;
    readonly "data-happy-desktop-ui"?: string;
}) {
    return (
        <span
            className="happy-entity-emoji"
            data-happy-desktop-ui={props["data-happy-desktop-ui"] ?? "entity-emoji"}
            style={{ ["--happy-entity-emoji-tile" as string]: `${props.cssPixels}px` }}
        >
            {props.emoji}
        </span>
    );
}

/** An entity avatar's address in a dark theme, for a tinted icon whose server has dark tones. */
export function entityIconDarkUrl(
    url: string,
    tile: EntityIconTile | undefined,
): string | undefined {
    return tile !== undefined &&
        tile !== "neutral" &&
        "color" in tile &&
        tile.darkColor !== undefined
        ? `${url}${url.includes("?") ? "&" : "?"}theme=dark`
        : undefined;
}
