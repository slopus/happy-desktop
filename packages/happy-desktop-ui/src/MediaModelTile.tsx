import { t } from "happy-desktop-i18n";
import { useCallback, useState, type CSSProperties, type MouseEvent } from "react";
import { Icon } from "./Icon";
import { Spinner } from "./Spinner";
import type { ModelCompanions, ModelFormat } from "./modelViewer/modelFormat";
import { MODEL_LOOK_DEFAULT } from "./modelViewer/modelLook";
import { modelRuntime } from "./modelViewer/modelRuntime";
import type { ModelScene } from "./modelViewer/modelScene";

export type MediaModelTileProps = {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    /** Where the model's bytes are read from. */
    url: string;
    /** Which parser reads them. */
    format: ModelFormat;
    /** What the model is called: the file's name. */
    name: string;
    /** The files the model travels with, which it may read. */
    companions?: ModelCompanions;
    /**
     * What the file is, in the words its card would use, such as
     * "3D model · 180 KB". Given, the tile names the model along its foot and
     * states it when the model cannot be drawn; absent, a surface around the
     * tile already says what it is.
     */
    detail?: string;
    /** Opens the model in Happy's full viewer. Absent, the tile is a picture inside its host's own control. */
    onOpen?: () => void;
    /** Asks for the file's own context menu, such as Save as…. */
    onContextMenu?: (event: MouseEvent<HTMLElement>) => void;
};

/** How far outside the window a tile starts drawing, so a scroll finds it drawn. */
const VISIBLE_MARGIN = "200px 0px";

/**
 * C-416 MediaModelTile — a 3D model drawn where it was presented, still, as a
 * picture of itself.
 *
 * The tile's box is its host's, set before a byte is read, so nothing moves
 * when the model lands; until then it says it is opening. The model stands
 * framed in it, lit as the full viewer first shows it, and holds still: the
 * tile is a picture to recognise it by, and turning it is the full viewer's
 * job, which a click opens.
 *
 * A transcript may hold many models, and a page has only a few WebGL contexts
 * to give, so the tile draws only while it is near the window: scrolled away,
 * its scene is disposed and its GPU memory given back, and it is drawn again
 * when it returns. A model that cannot be read keeps the box and states the
 * file's facts in it, as its card would.
 */
export function MediaModelTile(props: MediaModelTileProps) {
    const [near, setNear] = useState(false);
    // Keyed by the address, so a different model never wears this one's state.
    const [settled, setSettled] = useState<{
        readonly url: string;
        readonly state: "ready" | "failed";
    }>();
    const state = settled?.url === props.url ? settled.state : "loading";
    const url = props.url;
    const format = props.format;
    const companionPath = props.companions?.path;
    const companionFiles = props.companions?.files;
    // Whether the tile is near the window, from the browser's own observer:
    // set up against the element and disconnected when it goes.
    const tileRef = useCallback((tile: HTMLElement | null) => {
        if (tile === null) return;
        const observer = new IntersectionObserver(
            (entries) => {
                const last = entries.at(-1);
                if (last) setNear(last.isIntersecting);
            },
            { rootMargin: VISIBLE_MARGIN },
        );
        observer.observe(tile);
        return () => observer.disconnect();
    }, []);
    // The scene is an imperative WebGL integration, created against the stage
    // and torn down completely when the stage goes: scrolled away, or a
    // different model. Memoized on what identifies the model, because a new
    // callback would read it again on every render.
    const stageRef = useCallback(
        (stage: HTMLDivElement | null) => {
            if (stage === null) return;
            const abort = new AbortController();
            let scene: ModelScene | undefined;
            modelRuntime()
                .then((module) =>
                    module.modelSceneOpen(
                        stage,
                        url,
                        format,
                        MODEL_LOOK_DEFAULT,
                        abort.signal,
                        companionPath === undefined || companionFiles === undefined
                            ? undefined
                            : { path: companionPath, files: companionFiles },
                    ),
                )
                .then(
                    (opened) => {
                        if (abort.signal.aborted) {
                            opened.dispose();
                            return;
                        }
                        scene = opened;
                        setSettled({ url, state: "ready" });
                    },
                    () => {
                        if (!abort.signal.aborted) setSettled({ url, state: "failed" });
                    },
                );
            return () => {
                abort.abort();
                scene?.dispose();
                // Drawn again when it returns, opening as it did the first time;
                // a model that could not be read stays unread.
                setSettled((current) => (current?.state === "failed" ? current : undefined));
            };
        },
        [url, format, companionPath, companionFiles],
    );
    const content = (
        <>
            {near && state !== "failed" ? (
                <div
                    aria-hidden="true"
                    className="happy-media-model-tile__stage"
                    data-happy-desktop-ui="media-model-tile-stage"
                    key={`${format}:${url}`}
                    ref={stageRef}
                />
            ) : null}
            {state === "loading" ? (
                <span
                    className="happy-media-model-tile__notice"
                    data-happy-desktop-ui="media-model-tile-loading"
                >
                    <Spinner size={16} tone="muted" />
                </span>
            ) : null}
            {state === "failed" ? (
                <span
                    className="happy-media-model-tile__notice"
                    data-happy-desktop-ui="media-model-tile-failure"
                >
                    <Icon name="model" size={20} />
                    {props.detail === undefined ? null : (
                        <>
                            <span className="happy-media-model-tile__failure-name">
                                {props.name}
                            </span>
                            <span className="happy-media-model-tile__failure-detail">
                                {props.detail}
                            </span>
                        </>
                    )}
                </span>
            ) : props.detail === undefined ? null : (
                <span
                    aria-hidden="true"
                    className="happy-media-model-tile__caption"
                    data-happy-desktop-ui="media-model-tile-caption"
                >
                    <Icon name="model" size={14} />
                    <span className="happy-media-model-tile__caption-name">{props.name}</span>
                </span>
            )}
        </>
    );
    const shared = {
        className: ["happy-media-model-tile", props.className].filter(Boolean).join(" "),
        "data-happy-desktop-ui": "media-model-tile",
        "data-state": state,
        "data-testid": props["data-testid"],
        onContextMenu: props.onContextMenu,
        ref: tileRef,
        style: props.style,
    } as const;
    return props.onOpen ? (
        <button
            {...shared}
            aria-label={t().conversation.media.open({ name: props.name })}
            onClick={props.onOpen}
            type="button"
        >
            {content}
        </button>
    ) : (
        <span {...shared}>{content}</span>
    );
}
