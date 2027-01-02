import { partitionComponentProps } from "./componentProps";
import type { CSSProperties, ReactNode } from "react";
import { useHeaderGlide } from "./useHeaderGlide";

/**
 * How a pill stands out from what scrolls under it. `capsule` is a filled,
 * fully rounded surface a step off the pane's own; `halo` is no shape at all:
 * the pane's own surface behind the controls, feathered out around them, so
 * what passes under them fades away as it does under the top of a chat.
 */
export type HeaderPillAppearance = "capsule" | "halo";

export type HeaderPillProps = {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    appearance: HeaderPillAppearance;
    /** What the controls are for: "Sidebar", "People and sharing". */
    label: string;
    /**
     * What the controls are about, such as the chat. Within one, a control
     * moved by another coming or going glides; a new one's controls just stand
     * in their places.
     */
    motionScope?: string;
    /** Icon buttons and the like, in order; the pill owns their spacing. */
    children: ReactNode;
};

/**
 * C-392 HeaderPill — a few header controls floating over content that runs
 * under the window's top band, readable whatever passes beneath them.
 *
 * A 32px row: 2px above and below a control's 28px, 4px at its ends, 2px
 * between controls. Buttons in it are circles, so their hover fill never
 * meets the pill's ends on a curve of its own. It takes no part in the
 * pane's layout; its owner stands it where the controls go and gives it no
 * width, so a control coming or going changes only the pill's own width,
 * from the edge its owner anchors: the ones it moves glide there.
 */
export function HeaderPill(props: HeaderPillProps) {
    const [local, rest] = partitionComponentProps(props, [
        "appearance",
        "children",
        "className",
        "label",
        "motionScope",
        "style",
    ]);
    const glide = useHeaderGlide(local.motionScope);
    return (
        <div
            {...rest}
            aria-label={local.label}
            className={["happy-header-pill", local.className].filter(Boolean).join(" ")}
            data-appearance={local.appearance}
            data-happy-desktop-ui="header-pill"
            ref={glide}
            role="toolbar"
            style={local.style}
        >
            {local.children}
        </div>
    );
}
