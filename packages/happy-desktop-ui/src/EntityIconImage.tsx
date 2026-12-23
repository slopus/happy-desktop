import { entityAvatarSizedUrl } from "./entityAvatarSizedUrl";

/**
 * The tile an entity's icon is drawn on: a tinted icon's colour (lower-case
 * `#rrggbb`) and, where the server has one, its tone for a dark theme; or the
 * neutral chip full-colour icons and emoji sit on.
 */
export type EntityIconTile = { readonly color: string; readonly darkColor?: string } | "neutral";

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

/** An entity avatar's address in a dark theme, for a tinted icon whose server has dark tones. */
export function entityIconDarkUrl(
    url: string,
    tile: EntityIconTile | undefined,
): string | undefined {
    return tile !== undefined && tile !== "neutral" && tile.darkColor !== undefined
        ? `${url}${url.includes("?") ? "&" : "?"}theme=dark`
        : undefined;
}
