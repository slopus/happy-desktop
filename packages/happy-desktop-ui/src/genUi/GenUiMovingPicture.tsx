import type { HappyAgentWidgetPicture, HappyAgentWidgetPictureBytes } from "happy-desktop-state";
import { useCallback, useSyncExternalStore } from "react";
import type { GenUiAnimate } from "./genUiRender";
import { picturePlay, pictureReducedMotion, picturesDecodable } from "./picturePlay";

const SUBSCRIBE_NONE = () => () => undefined;
const BYTES_NONE = () => undefined;

/** A widget's picture once it is on this device; it is read while the caller is drawn. */
export function usePictureBytes(
    picture: HappyAgentWidgetPicture | undefined,
): HappyAgentWidgetPictureBytes | undefined {
    return useSyncExternalStore(
        picture?.subscribe ?? SUBSCRIBE_NONE,
        picture?.get ?? BYTES_NONE,
        picture?.get ?? BYTES_NONE,
    );
}

/** A picture of several frames, played as `animate` says over the box it lies in. */
export function GenUiMovingPicture(props: {
    readonly bytes: HappyAgentWidgetPictureBytes;
    readonly animate: GenUiAnimate;
    readonly alt: string;
    /** Names the picture for as long as the app runs, for what plays once when first shown. */
    readonly pictureKey: string;
    /** Holds it on its first frame. */
    readonly still: boolean;
}) {
    const { animate, bytes, pictureKey, still } = props;
    const canvasRef = useCallback(
        (canvas: HTMLCanvasElement | null) =>
            canvas ? picturePlay(canvas, { bytes, animate, key: pictureKey, still }) : undefined,
        [animate, bytes, pictureKey, still],
    );
    // Safari gives no frames to scripts; the browser itself then plays what always plays.
    if (!picturesDecodable && animate === "always" && !still && !pictureReducedMotion())
        return <img alt={props.alt} draggable={false} src={bytes.url} />;
    return <canvas aria-label={props.alt} ref={canvasRef} role="img" />;
}
