import type { IconTileProps } from "happy-desktop-ui";

/**
 * Each AI vendor's tile, by the vendor ID the server sends (`openai`,
 * `claude-code`, …): its own mark where the app has it. The server sends no
 * pictures, so this table is where a vendor gets its logo.
 */
export const APP_VENDOR_TILES: Readonly<Record<string, IconTileProps>> = {
    openai: { mark: "openai", tone: "green" },
    codex: { mark: "openai", tone: "green" },
    anthropic: { mark: "claude", tone: "orange" },
    "claude-code": { mark: "claude", tone: "orange" },
    grok: { mark: "grok", tone: "gray" },
    "grok-subscription": { mark: "grok", tone: "gray" },
    xai: { mark: "grok", tone: "gray" },
    gemini: { mark: "gemini", tone: "blue" },
    antigravity: { mark: "gemini", tone: "blue" },
    bedrock: { ionicon: "cloud-outline", tone: "orange" },
};

/** A vendor this app has no mark for: a key, or a sign-in's sparkles. */
const UNKNOWN_KEY: IconTileProps = { ionicon: "key-outline", tone: "gray" };
const UNKNOWN_SIGN_IN: IconTileProps = { ionicon: "sparkles-outline", tone: "indigo" };

/** The tile for one vendor's credential: its mark, or a plain one by what it is. */
export function appVendorTile(vendor: string, signIn: boolean): IconTileProps {
    return APP_VENDOR_TILES[vendor] ?? (signIn ? UNKNOWN_SIGN_IN : UNKNOWN_KEY);
}
