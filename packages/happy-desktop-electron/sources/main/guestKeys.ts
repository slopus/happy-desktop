import type { Input } from "electron";

/**
 * The window's core chords with the platform's command key: Back and Forward,
 * the sidebar, and the side panel.
 */
const CORE_CHORD_KEYS = new Set(["[", "]", "s", "j"]);

/**
 * Where a key pressed in a guest goes: `page` alone, `both` the page and the
 * window, `window` alone, or `guest`: a core chord the guest keeps for itself,
 * which only its page sees and the menu does not answer.
 *
 * Ordinary typing stays wholly inside the guest. Command input (Command on
 * macOS, Ctrl elsewhere) also reaches the window, so its shortcuts and
 * held-command discovery keep working after the page itself takes focus.
 * The core chords belong to the window, so an artifact's page never receives
 * them and cannot swallow or answer them; a browser tab keeps them while it
 * has focus, as any browser does.
 */
export function guestKeyRoute(
    input: Input,
    platform: NodeJS.Platform,
    coreChords: "window" | "guest",
): "page" | "both" | "window" | "guest" {
    if (input.type !== "keyDown" && input.type !== "keyUp") return "page";
    const mac = platform === "darwin";
    if (input.key === (mac ? "Meta" : "Control")) return "both";
    const command = mac ? input.meta && !input.control : input.control && !input.meta;
    if (!command) return "page";
    return !input.alt && !input.shift && CORE_CHORD_KEYS.has(input.key.toLowerCase())
        ? coreChords
        : "both";
}
