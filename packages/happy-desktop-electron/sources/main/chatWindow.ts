import type { Display } from "electron";
import type { DesktopMainWindowTarget } from "../shared/desktopContract";
import type { DesktopWindowBounds } from "./windowLifecycle";

/** Longer than any route or link the app makes. */
const ADDRESS_MAX = 4096;
/** A window for one conversation opens narrower than the app does. */
const CHAT_WINDOW_SIZE = { width: 900, height: 792 };
/** How far a chat window opens from one already standing where it would. */
const CASCADE = 28;

/** The one conversation a chat window shows. */
export interface ChatWindowSubject {
    /** The route path the window opens on. */
    readonly path: string;
    /**
     * The conversation itself, whichever row or tab it was opened from: a
     * subtask's chat is reached both by its own row and by its task's.
     */
    readonly key: string;
}

/**
 * The conversation a request names, or nothing when it is not a conversation's
 * route: a chat, `/chats/<connection>/<group>/<chat>`, or a channel,
 * `/messaging/<connection>/<channel>`. The path becomes part of the window's
 * own address, so nothing but encoded segments is taken.
 */
export function chatWindowResolve(raw: unknown): ChatWindowSubject | undefined {
    if (typeof raw !== "string" || raw.length > ADDRESS_MAX) return undefined;
    const segment = "([A-Za-z0-9._~!'()*%-]+)";
    const chat = new RegExp(`^/chats/${segment}/${segment}/${segment}$`, "u").exec(raw);
    if (chat) return { path: raw, key: `chat:${chat[1]}/${chat[3]}` };
    const channel = new RegExp(`^/messaging/${segment}/${segment}$`, "u").exec(raw);
    if (channel) return { path: raw, key: `channel:${channel[1]}/${channel[2]}` };
    return undefined;
}

/** What a chat window asked the main window to open, or nothing when it is malformed. */
export function mainWindowTargetRead(raw: unknown): DesktopMainWindowTarget | undefined {
    if (typeof raw !== "object" || raw === null) return undefined;
    const { kind, connectionId, path, url } = raw as Record<string, unknown>;
    const text = (value: unknown): value is string =>
        typeof value === "string" && value !== "" && value.length <= ADDRESS_MAX;
    if (kind === "external") return text(url) ? { kind, url } : undefined;
    if (!text(connectionId)) return undefined;
    if (kind === "link") return text(url) ? { kind, connectionId, url } : undefined;
    if (kind === "route")
        return text(path) && path.startsWith("/") ? { kind, connectionId, path } : undefined;
    return undefined;
}

/**
 * Where a chat window opens: where one was last left, else in the middle of
 * the screen, and a step down and across from any chat window already there so
 * it is never exactly covered.
 */
export function chatWindowBounds(
    remembered: DesktopWindowBounds | undefined,
    display: Pick<Display, "workArea">,
    open: readonly DesktopWindowBounds[],
): DesktopWindowBounds {
    const { workArea } = display;
    const width = Math.min(CHAT_WINDOW_SIZE.width, workArea.width);
    const height = Math.min(CHAT_WINDOW_SIZE.height, workArea.height);
    const bounds = remembered ?? {
        width,
        height,
        x: Math.round(workArea.x + (workArea.width - width) / 2),
        y: Math.round(workArea.y + (workArea.height - height) / 2),
    };
    let { x, y } = bounds;
    while (open.some((other) => other.x === x && other.y === y)) {
        x += CASCADE;
        y += CASCADE;
    }
    return { ...bounds, x, y };
}
