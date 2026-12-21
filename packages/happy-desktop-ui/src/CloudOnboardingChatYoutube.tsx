import { useState } from "react";

const PLAYER_ORIGIN = "https://www.youtube-nocookie.com";

/**
 * Whether this window may hold YouTube's player itself. YouTube plays an
 * embed only for a page that names itself in a Referer (error 153 otherwise);
 * a `file:` document has no origin to name, so it frames the shell's page
 * instead, or shows a link where the shell has none.
 */
export function cloudOnboardingChatYoutubeFramable(): boolean {
    const protocol = window.location.protocol;
    return protocol === "https:" || protocol === "http:";
}

/**
 * Where a window has YouTube's player: framed directly, where it has an
 * `http(s)` origin of its own; through a page of the shell's (`origin`),
 * where it is a `file:` window; or nowhere yet while that page is being
 * asked for, which shows the thumbnail alone.
 */
export type CloudOnboardingChatYoutubeSource =
    | { readonly kind: "direct" }
    | { readonly kind: "page"; readonly origin: string }
    | { readonly kind: "waiting" };

export interface CloudOnboardingChatYoutubeProps {
    readonly source: CloudOnboardingChatYoutubeSource;
    /** The video's 11-character ID, and where it starts, in whole seconds. */
    readonly id: string;
    readonly start?: number;
    /** What the video is, for assistive technology. */
    readonly title: string;
    /** YouTube's player reported it cannot play the video: removed, or not to be embedded. */
    onFailed(): void;
    /** YouTube's player began to play the video, the first time it does. */
    onPlay?(): void;
}

/** The player's own number for a video that is playing (YouTube's iframe API). */
const PLAYING = 1;

/** Whether one of the player's messages says the video is playing. */
function playingSaid(message: { readonly event?: unknown; readonly info?: unknown }): boolean {
    if (message.event === "onStateChange") return message.info === PLAYING;
    const info = message.info;
    return (
        message.event === "infoDelivery" &&
        typeof info === "object" &&
        info !== null &&
        (info as { playerState?: unknown }).playerState === PLAYING
    );
}

/**
 * C-413 CloudOnboardingChatYoutube — a YouTube video in an onboarding chat
 * message: YouTube's own embedded player, inline, 16:9 across the message's
 * media width, with YouTube's title, channel, play button, logo and full
 * screen exactly as YouTube draws them, and nothing of ours over them. Until
 * the player has loaded, the video's own thumbnail holds the same box, so
 * nothing moves when it arrives. Its logo and title open YouTube as any link
 * in the app opens. The player's messages are heard only to learn that it
 * cannot play the video, which its owner then shows as a link, and that it
 * began to.
 */
export function CloudOnboardingChatYoutube(props: CloudOnboardingChatYoutubeProps) {
    const [loaded, setLoaded] = useState(false);
    // The player as this video has it: told once that it played, however often it is paused.
    const [played] = useState(() => new Set<string>());
    const source = props.source;
    // The player directly, or the shell's page, which frames it and passes its messages on.
    const frame =
        source.kind === "direct"
            ? new URL(`${PLAYER_ORIGIN}/embed/${props.id}`)
            : source.kind === "page"
              ? new URL(`/youtube/${props.id}`, source.origin)
              : undefined;
    if (frame && source.kind === "direct") {
        frame.searchParams.set("rel", "0");
        // The player reports its errors to a page that asks for them.
        frame.searchParams.set("enablejsapi", "1");
        frame.searchParams.set("origin", window.location.origin);
    }
    if (frame && props.start !== undefined) frame.searchParams.set("start", String(props.start));
    const speaker = frame?.origin;
    const { id, onFailed, onPlay } = props;
    return (
        <div
            className="happy-cloud-chat-youtube"
            data-happy-desktop-ui="cloud-chat-youtube"
            data-state={loaded ? "loaded" : "loading"}
        >
            <img
                alt=""
                aria-hidden="true"
                className="happy-cloud-chat-youtube__thumbnail"
                draggable={false}
                src={`https://i.ytimg.com/vi/${props.id}/hqdefault.jpg`}
            />
            {frame && speaker ? (
                <iframe
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
                    allowFullScreen
                    className="happy-cloud-chat-youtube__player"
                    key={frame.href}
                    onLoad={() => setLoaded(true)}
                    ref={(element) => {
                        if (!element) return undefined;
                        // The player speaks once asked to; asked again until it
                        // answers, since through the shell's page it loads after
                        // the page does.
                        let heardAny = false;
                        const ask = setInterval(() => {
                            if (heardAny) return clearInterval(ask);
                            element.contentWindow?.postMessage(
                                JSON.stringify({
                                    event: "listening",
                                    id: props.id,
                                    channel: "widget",
                                }),
                                speaker,
                            );
                        }, 250);
                        const giveUp = setTimeout(() => clearInterval(ask), 15_000);
                        const heard = (event: MessageEvent) => {
                            if (event.source !== element.contentWindow || event.origin !== speaker)
                                return;
                            heardAny = true;
                            try {
                                const data: unknown =
                                    typeof event.data === "string"
                                        ? JSON.parse(event.data)
                                        : event.data;
                                if (typeof data !== "object" || data === null) return;
                                const message = data as { event?: unknown; info?: unknown };
                                if (message.event === "onError") onFailed();
                                if (playingSaid(message) && !played.has(id)) {
                                    played.add(id);
                                    onPlay?.();
                                }
                            } catch {
                                // Not the player's JSON: nothing it said about this video.
                            }
                        };
                        window.addEventListener("message", heard);
                        return () => {
                            clearInterval(ask);
                            clearTimeout(giveUp);
                            window.removeEventListener("message", heard);
                        };
                    }}
                    referrerPolicy="strict-origin-when-cross-origin"
                    src={frame.href}
                    title={props.title}
                />
            ) : null}
        </div>
    );
}
