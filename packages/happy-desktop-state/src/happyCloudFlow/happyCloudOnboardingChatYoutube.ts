/**
 * What a recording's address is to the onboarding chat: a YouTube video,
 * which only YouTube's own player may play; a YouTube page with no video in
 * it, such as a channel, which is a link; or somewhere else, which plays as
 * any recording does. The server says nothing of YouTube, so every client
 * reads the address itself, by the same rules (onboarding chat v2, §6).
 */
export type HappyCloudOnboardingChatYoutubeRead =
    | { readonly kind: "elsewhere" }
    | { readonly kind: "page" }
    | { readonly kind: "video"; readonly id: string; readonly start?: number };

/** youtube.com and the hosts it serves its pages from. */
const WATCH_HOSTS = new Set([
    "youtube.com",
    "www.youtube.com",
    "m.youtube.com",
    "music.youtube.com",
    "youtube-nocookie.com",
]);
const SHORT_HOSTS = new Set(["youtu.be", "www.youtu.be"]);

/** A video's ID: exactly 11 of `[A-Za-z0-9_-]`. */
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/u;
/** A path that names a video: `/shorts/ID`, `/embed/ID` or `/live/ID`, maybe with a trailing `/`. */
const VIDEO_PATH = /^\/(?:shorts|embed|live)\/([^/]+)\/?$/u;
/** `90s`, `1m30s`, `1h2m3s`: hours, minutes and seconds, each optional. */
const START = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/u;

/** A start time in whole seconds: `90` or as `START`. Zero or unreadable is none. */
function startRead(value: string | null): number | undefined {
    if (value === null || value === "") return undefined;
    const parts = /^\d+$/u.test(value) ? [value, undefined, undefined, value] : START.exec(value);
    if (!parts) return undefined;
    const [hours, minutes, seconds] = [parts[1], parts[2], parts[3]].map((part) =>
        part === undefined ? 0 : Number(part),
    );
    const start = hours! * 3600 + minutes! * 60 + seconds!;
    return Number.isSafeInteger(start) && start > 0 ? start : undefined;
}

/** The start a link asks for: `t=` or `start=`, in its query, else in its `#` fragment. */
function linkStartRead(url: URL): number | undefined {
    const fragment = new URLSearchParams(url.hash.slice(1));
    for (const params of [url.searchParams, fragment])
        for (const name of ["t", "start"]) {
            const start = startRead(params.get(name));
            if (start !== undefined) return start;
        }
    return undefined;
}

/** Reads what `address` is: a YouTube video with its start, a YouTube page, or elsewhere. */
export function happyCloudOnboardingChatYoutubeRead(
    address: string,
): HappyCloudOnboardingChatYoutubeRead {
    let url: URL;
    try {
        url = new URL(address);
    } catch {
        return { kind: "elsewhere" };
    }
    // The parsed host is lower case, and leaves out anything before an `@`.
    const host = url.hostname;
    const short = SHORT_HOSTS.has(host);
    if (!short && !WATCH_HOSTS.has(host)) return { kind: "elsewhere" };
    // HTTPS on its own port only; `:443` parses to no port.
    if (url.protocol !== "https:" || url.port !== "") return { kind: "page" };
    const id = short
        ? /^\/([^/]+)\/?$/u.exec(url.pathname)?.[1]
        : /^\/watch\/?$/u.test(url.pathname)
          ? (url.searchParams.get("v") ?? undefined)
          : VIDEO_PATH.exec(url.pathname)?.[1];
    if (id === undefined || !VIDEO_ID.test(id)) return { kind: "page" };
    const start = linkStartRead(url);
    return { kind: "video", id, ...(start === undefined ? {} : { start }) };
}
