import { useState } from "react";

const PLAYER_ORIGIN = "https://www.youtube-nocookie.com";

/**
 * Whether this window may hold YouTube's player itself. YouTube plays an
 * embed only for a page that names itself in a Referer (error 153 otherwise);
 * a `file:` document has no origin to name, so it shows a link instead.
 */
export function cloudOnboardingChatYoutubeFramable(): boolean {
    const protocol = window.location.protocol;
    return protocol === "https:" || protocol === "http:";
}

export interface CloudOnboardingChatYoutubeProps {
    /** The video's 11-character ID, and where it starts, in whole seconds. */
    readonly id: string;
    readonly start?: number;
    /** What the video is, for assistive technology. */
    readonly title: string;
    /** YouTube's player reported it cannot play the video: removed, or not to be embedded. */
    onFailed(): void;
}

/**
 * C-413 CloudOnboardingChatYoutube — a YouTube video in an onboarding chat
 * message: YouTube's own embedded player, inline, 16:9 across the message's
 * media width, with YouTube's title, channel, play button, logo and full
 * screen exactly as YouTube draws them, and nothing of ours over them. Until
 * the player has loaded, the video's own thumbnail holds the same box, so
 * nothing moves when it arrives. Its logo and title open YouTube as any link
 * in the app opens. The player's messages are heard only to learn that it
 * cannot play the video, which its owner then shows as a link.
 */
export function CloudOnboardingChatYoutube(props: CloudOnboardingChatYoutubeProps) {
    const [loaded, setLoaded] = useState(false);
    const player = new URL(`${PLAYER_ORIGIN}/embed/${props.id}`);
    player.searchParams.set("rel", "0");
    if (props.start !== undefined) player.searchParams.set("start", String(props.start));
    // The player reports its errors to a page that asks for them.
    player.searchParams.set("enablejsapi", "1");
    player.searchParams.set("origin", window.location.origin);
    const onFailed = props.onFailed;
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
            <iframe
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
                allowFullScreen
                className="happy-cloud-chat-youtube__player"
                onLoad={(event) => {
                    setLoaded(true);
                    event.currentTarget.contentWindow?.postMessage(
                        JSON.stringify({ event: "listening", id: props.id, channel: "widget" }),
                        PLAYER_ORIGIN,
                    );
                }}
                ref={(frame) => {
                    if (!frame) return undefined;
                    const heard = (event: MessageEvent) => {
                        if (event.source !== frame.contentWindow || event.origin !== PLAYER_ORIGIN)
                            return;
                        try {
                            const data: unknown =
                                typeof event.data === "string"
                                    ? JSON.parse(event.data)
                                    : event.data;
                            if (
                                typeof data === "object" &&
                                data !== null &&
                                (data as { event?: unknown }).event === "onError"
                            )
                                onFailed();
                        } catch {
                            // Not the player's JSON: nothing it said about this video.
                        }
                    };
                    window.addEventListener("message", heard);
                    return () => window.removeEventListener("message", heard);
                }}
                referrerPolicy="strict-origin-when-cross-origin"
                src={player.href}
                title={props.title}
            />
        </div>
    );
}
