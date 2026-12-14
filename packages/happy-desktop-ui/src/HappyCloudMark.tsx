import type { CSSProperties } from "react";
import happyCloudMarkUrl from "./assets/brand/happy-cloud-mark.svg?inline";

export interface HappyCloudMarkProps {
    readonly className?: string;
    /** The square's side, in CSS pixels. The cloud fills its width. */
    readonly size: number;
}

/**
 * C-401 HappyCloudMark — the Happy Cloud mark, the cloud with the Happy H cut
 * out of it, flat in the text colour around it, for a button that goes to
 * Happy Cloud. It is the brand's picture, as C-340 LiquidMetalMark is, not an
 * icon glyph: the outline is a mask, so it takes the button's own ink in
 * every variant and appearance. Decorative: the button's words name it.
 */
export function HappyCloudMark(props: HappyCloudMarkProps) {
    return (
        <span
            aria-hidden="true"
            className={["happy-cloud-mark", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="happy-cloud-mark"
            style={
                {
                    "--happy-cloud-mark-size": `${props.size}px`,
                    "--happy-cloud-mark-image": `url("${happyCloudMarkUrl}")`,
                } as CSSProperties
            }
        />
    );
}
