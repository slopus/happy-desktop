import { useCallback, useRef } from "react";
import { Avatar, type AvatarProps } from "./Avatar";
import { reducedMotionGet } from "./reducedMotion";

const GLIDE = { duration: 180, easing: "cubic-bezier(0.22, 1, 0.36, 1)" } as const;

export interface TabStripHeadingProps {
    /** Its picture, as its sidebar row wears it. */
    readonly face: Pick<AvatarProps, "icon" | "imageTile" | "imageUrl" | "initials" | "tint">;
    readonly name: string;
    /** The name stands in for one not given yet, as a tab's does. */
    readonly placeholder?: boolean;
    /** What the strip is of. A new name for the same thing glides the tabs to their places. */
    readonly scope: string;
}

/**
 * C-431 TabStripHeading — what every tab of a strip is part of, such as a
 * project, said once in front of them (`TabbedPane`'s `heading`).
 *
 * A label and not a tab: nothing selects, closes or moves it, and it stays
 * where it is while the tabs scroll. Where room is short its name gives way
 * before any tab does, in an ellipsis and then whole, down to the picture.
 */
export function TabStripHeading(props: TabStripHeadingProps) {
    const { name, scope } = props;
    const seen = useRef<{ readonly scope: string; readonly width: number }>(undefined);
    // Made anew with the name, so it measures the name it replaces against the
    // new one before either is painted. Any other change of width, as the
    // window's, is only noted: it moves with what changed it.
    const box = useCallback(
        (node: HTMLElement | null) => {
            if (!node) return;
            const note = (): number => {
                const { width } = node.getBoundingClientRect();
                seen.current = { scope, width };
                return width;
            };
            const was = seen.current;
            const width = note();
            if (was?.scope === scope && Math.abs(was.width - width) >= 0.5 && !reducedMotionGet())
                node.animate({ width: [`${String(was.width)}px`, `${String(width)}px`] }, GLIDE);
            const observer = new ResizeObserver(note);
            observer.observe(node);
            return () => observer.disconnect();
        },
        // The name is not read here: a new one is what asks for a new measure.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [scope, name],
    );
    return (
        <h1
            className="happy-tab-strip-heading"
            data-happy-desktop-ui="tab-strip-heading"
            title={name}
        >
            <Avatar {...props.face} size="xs" type="agent" />
            <span className="happy-tab-strip-heading__box" ref={box}>
                <span
                    className="happy-tab-strip-heading__name"
                    data-happy-desktop-ui="tab-strip-heading-name"
                    data-placeholder={props.placeholder ? "" : undefined}
                    dir="auto"
                >
                    {name}
                </span>
            </span>
        </h1>
    );
}
