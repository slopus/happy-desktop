import { happyAgentImageUrl } from "../utils/happyAgentImageUrl.js";
import type { HappyAgentEntityIcon, HappyAgentEntityTile } from "./happyAgentTypes.js";

const COLOR = /^#[0-9a-f]{6}$/u;

function colorOf(value: unknown): string | undefined {
    return typeof value === "string" && COLOR.test(value) ? value : undefined;
}

/**
 * What an avatar as a server sends it (`{kind, …, thumbhash}`) is, when it is
 * not a picture; undefined for a picture, nothing, or a kind this client does
 * not know, which is then drawn as a picture.
 */
export function happyAgentEntityIconRead(value: unknown): HappyAgentEntityIcon | undefined {
    if (typeof value !== "object" || value === null) return undefined;
    const avatar = value as Readonly<Record<string, unknown>>;
    switch (avatar.kind) {
        case "icon": {
            const color = colorOf(avatar.color);
            if (color === undefined) return undefined;
            const darkColor = colorOf(avatar.darkColor);
            const dark = darkColor === undefined ? {} : { darkColor };
            if (avatar.source === "catalog" && typeof avatar.name === "string")
                return { kind: "icon", source: "catalog", name: avatar.name, color, ...dark };
            if (avatar.source === "custom")
                return { kind: "icon", source: "custom", color, ...dark };
            return undefined;
        }
        case "art":
            return typeof avatar.name === "string" && avatar.name !== ""
                ? { kind: "art", name: avatar.name }
                : undefined;
        case "emoji":
            return typeof avatar.emoji === "string" && avatar.emoji !== ""
                ? { kind: "emoji", emoji: avatar.emoji }
                : undefined;
        default:
            return undefined;
    }
}

/** What versions an avatar's address: its thumbhash, or an emoji's character, as an emoji has no picture. */
export function happyAgentEntityAvatarVersion(
    avatar: { readonly thumbhash: string } | { readonly kind: "emoji"; readonly emoji: string },
): string {
    return "thumbhash" in avatar ? avatar.thumbhash : avatar.emoji;
}

/** The tile an icon is drawn on; none for a picture. */
export function happyAgentEntityTile(icon: HappyAgentEntityIcon): HappyAgentEntityTile;
export function happyAgentEntityTile(
    icon: HappyAgentEntityIcon | undefined,
): HappyAgentEntityTile | undefined;
export function happyAgentEntityTile(
    icon: HappyAgentEntityIcon | undefined,
): HappyAgentEntityTile | undefined {
    if (icon === undefined) return undefined;
    if (icon.kind === "emoji") return { emoji: icon.emoji };
    if (icon.kind !== "icon") return "neutral";
    return icon.darkColor === undefined
        ? { color: icon.color }
        : { color: icon.color, darkColor: icon.darkColor };
}

/** Whether two icons are the same, so a reader can keep the one it holds. */
export function happyAgentEntityIconEqual(
    left: HappyAgentEntityIcon | undefined,
    right: HappyAgentEntityIcon | undefined,
): boolean {
    if (left === undefined || right === undefined) return left === right;
    return JSON.stringify(left) === JSON.stringify(right);
}

/**
 * An entity's avatar as the server sends it under `capabilities.entityAvatarsEverywhere`
 * (`{kind:"image"|"icon"|"art", thumbhash, …}`, `{kind:"emoji", emoji}`, or an older
 * `{thumbhash}` or `{digest}`), addressed at its own route: its picture's address, its
 * placeholder hash, and which icon it is when it is one. Null without one.
 */
export function happyAgentEntityAvatarProject(
    endpoint: string,
    path: string,
    value: unknown,
): {
    readonly url: string;
    readonly thumbhash: string;
    readonly icon?: HappyAgentEntityIcon;
} | null {
    if (typeof value !== "object" || value === null) return null;
    const avatar = value as Readonly<Record<string, unknown>>;
    const icon = happyAgentEntityIconRead(avatar);
    const thumbhash = typeof avatar.thumbhash === "string" ? avatar.thumbhash : "";
    const version =
        icon?.kind === "emoji"
            ? icon.emoji
            : thumbhash !== ""
              ? thumbhash
              : typeof avatar.digest === "string"
                ? avatar.digest
                : "";
    if (version === "") return null;
    return {
        url: happyAgentImageUrl(endpoint, path, version),
        thumbhash,
        ...(icon === undefined ? {} : { icon }),
    };
}
