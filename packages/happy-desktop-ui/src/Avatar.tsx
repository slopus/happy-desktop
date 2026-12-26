import { partitionComponentProps } from "./componentProps";
import { type CSSProperties, type HTMLAttributes } from "react";
import { AvatarPlaceholder } from "./AvatarPlaceholder";
import {
    EntityEmoji,
    EntityIconImage,
    entityIconDarkUrl,
    type EntityIconTile,
} from "./EntityIconImage";
import { Icon, type IconName } from "./Icon";
export type AvatarSize = "xxs" | "xs" | "sm" | "md" | "lg";
export type AvatarType = "human" | "agent";
export type ToneName = "violet" | "ember" | "mint" | "ocean" | "rose" | "amber" | "slate" | "brand";
/**
 * The hue of a glyph mark's soft tile: the glyph in the hue, on the same hue
 * very light. One hue per kind of thing, as the phone's home list draws its
 * rows' marks.
 */
export type AvatarTint = "blue" | "green" | "orange" | "indigo" | "purple" | "red" | "teal";
export type AvatarProps = Omit<HTMLAttributes<HTMLSpanElement>, "style"> & {
    /**
     * Draws the face in black and white, for one that stands for someone no
     * longer there — a task whose owner left it. Only the colour changes; the
     * box, and everything beside it, stays exactly where it was.
     */
    grayscale?: boolean;
    /**
     * Marks an entity that is named by a symbol rather than by a person or a
     * picture — the home project, say. It replaces the initials, and an
     * `imageUrl` still wins over it.
     */
    icon?: IconName;
    /** Uses the Happy brand image selected by the surrounding theme. */
    imageTheme?: "brand";
    imageUrl?: string;
    /**
     * Says `imageUrl` is an entity's icon: the server's square PNG with its
     * margin baked in, drawn over the whole box on this tile — a tinted icon's
     * own colour, softly, as a glyph mark is, in its dark tone and with its
     * dark rendition in a dark appearance where the server has them; or the
     * neutral chip for a full-colour icon or an emoji. The tile stands in while
     * the picture loads, and the picture is asked for at the box's device
     * pixels (`entityAvatarSizedUrl`).
     */
    imageTile?: EntityIconTile;
    initials: string;
    online?: boolean;
    /**
     * The ID of whatever this avatar stands for, when it has no picture of its
     * own: it then wears the placeholder that ID picks, the same one the phone
     * shows for it, instead of initials: its still, or its live shader under
     * Animated avatars (`AvatarsAnimatedContext`). An `imageUrl` or an `icon`
     * still wins over it.
     */
    placeholderSeed?: string;
    size?: AvatarSize;
    style?: CSSProperties;
    /**
     * Draws an `icon` mark as a coloured glyph on a softly tinted tile instead
     * of the neutral chip. A picture or a placeholder ignores it.
     */
    tint?: AvatarTint;
    tone?: ToneName;
    type?: AvatarType;
};
/** Glyph size per avatar box, leaving the tile's ink inset on every size. */
const iconSize = { xxs: 12, xs: 12, sm: 16, md: 18, lg: 20 } as const satisfies Record<
    AvatarSize,
    number
>;
/** Each size's box in CSS pixels, as avatar.css draws it. */
const boxSize = { xxs: 16, xs: 20, sm: 28, md: 36, lg: 44 } as const satisfies Record<
    AvatarSize,
    number
>;
export function Avatar(props: AvatarProps) {
    const [local, rest] = partitionComponentProps(props, [
        "children",
        "className",
        "grayscale",
        "icon",
        "imageTile",
        "imageTheme",
        "imageUrl",
        "initials",
        "online",
        "placeholderSeed",
        "size",
        "style",
        "tint",
        "tone",
        "type",
    ]);
    const size = () => local.size ?? "md";
    const type = () => local.type ?? "human";
    const tone = () => local.tone ?? "slate";
    // An emoji is text in the platform's emoji font, never its server picture.
    const emoji =
        local.imageTile !== undefined && local.imageTile !== "neutral" && "emoji" in local.imageTile
            ? local.imageTile.emoji
            : undefined;
    const tint =
        local.imageUrl &&
        local.imageTile !== undefined &&
        local.imageTile !== "neutral" &&
        "color" in local.imageTile
            ? local.imageTile
            : undefined;
    const placeholder =
        emoji === undefined && !local.imageUrl && !local.icon && local.placeholderSeed !== undefined
            ? local.placeholderSeed
            : undefined;
    return (
        <span
            {...rest}
            className={["happy-avatar", local.className].filter(Boolean).join(" ")}
            data-grayscale={local.grayscale ? "" : undefined}
            data-image={local.imageUrl || emoji !== undefined ? "" : undefined}
            data-image-tile={
                emoji !== undefined
                    ? "neutral"
                    : local.imageUrl && local.imageTile
                      ? tint === undefined
                          ? "neutral"
                          : "icon"
                      : undefined
            }
            data-image-theme={local.imageTheme}
            data-placeholder={placeholder === undefined ? undefined : ""}
            data-happy-desktop-ui="avatar"
            data-size={size()}
            data-tint={!local.imageUrl && local.icon ? local.tint : undefined}
            data-tone={tone()}
            data-type={type()}
            style={
                tint !== undefined
                    ? {
                          ...local.style,
                          // The icon's colours are the server's data, not colours of the design.
                          ["--happy-avatar-icon-color" as string]: tint.color,
                          ["--happy-avatar-icon-color-dark" as string]:
                              tint.darkColor ?? tint.color,
                      }
                    : local.style
            }
            role={props["aria-label"] ? "img" : undefined}
            aria-hidden={props["aria-label"] ? undefined : "true"}
        >
            {emoji !== undefined ? (
                <EntityEmoji
                    cssPixels={boxSize[size()]}
                    data-happy-desktop-ui="avatar-emoji"
                    emoji={emoji}
                />
            ) : local.imageUrl && local.imageTile ? (
                <EntityIconImage
                    className="happy-avatar__image"
                    cssPixels={boxSize[size()]}
                    darkUrl={entityIconDarkUrl(local.imageUrl, local.imageTile)}
                    data-happy-desktop-ui="avatar-image"
                    url={local.imageUrl}
                />
            ) : local.imageUrl ? (
                <img
                    className={[
                        "happy-avatar__image",
                        local.imageTheme === "brand" ? "happy-brand-logo" : undefined,
                    ]
                        .filter(Boolean)
                        .join(" ")}
                    data-happy-desktop-ui="avatar-image"
                    src={local.imageUrl}
                    alt=""
                    draggable={false}
                />
            ) : local.icon ? (
                <span className="happy-avatar__glyph" data-happy-desktop-ui="avatar-glyph">
                    <Icon name={local.icon} size={iconSize[size()]} />
                </span>
            ) : placeholder !== undefined ? (
                <AvatarPlaceholder
                    className="happy-avatar__placeholder"
                    seed={placeholder}
                    side={boxSize[size()]}
                />
            ) : (
                <span className="happy-avatar__initials" data-happy-desktop-ui="avatar-initials">
                    {local.initials}
                </span>
            )}
            {local.online && (
                <span
                    className="happy-avatar__presence"
                    data-happy-desktop-ui="avatar-presence"
                    aria-hidden="true"
                />
            )}
        </span>
    );
}
