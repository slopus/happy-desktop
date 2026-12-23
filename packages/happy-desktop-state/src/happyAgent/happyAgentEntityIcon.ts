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

/** The tile an icon is drawn on; none for a picture. */
export function happyAgentEntityTile(icon: HappyAgentEntityIcon): HappyAgentEntityTile;
export function happyAgentEntityTile(
    icon: HappyAgentEntityIcon | undefined,
): HappyAgentEntityTile | undefined;
export function happyAgentEntityTile(
    icon: HappyAgentEntityIcon | undefined,
): HappyAgentEntityTile | undefined {
    if (icon === undefined) return undefined;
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

/** An emoji's code points in hex joined by `-`, as the server names its tiles (Twemoji's files). */
export function happyAgentEmojiCodepoints(emoji: string): string {
    return Array.from(emoji, (char) => char.codePointAt(0)!.toString(16)).join("-");
}
