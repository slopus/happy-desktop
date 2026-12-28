import { useState, type ReactNode } from "react";
import { reducedMotionGet } from "./reducedMotion";

/**
 * Something that comes and goes over the list, faded both ways: it stays drawn
 * as it last was until it has faded out. `children` puts `data-shown` on its
 * element, whose opacity the stylesheet turns over time.
 */
export function SidebarFade<Value>(props: {
    /** What to show, plain data; nothing for `undefined`. */
    readonly value: Value | undefined;
    readonly children: (value: Value, shown: boolean, gone: () => void) => ReactNode;
}) {
    const { value } = props;
    const [held, heldSet] = useState<{ readonly value: Value }>();
    const shown = value !== undefined;
    if (shown && (!held || JSON.stringify(held.value) !== JSON.stringify(value)))
        heldSet({ value });
    const drawn = shown ? { value } : reducedMotionGet() ? undefined : held;
    return drawn
        ? props.children(drawn.value, shown, () => {
              if (!shown) heldSet(undefined);
          })
        : null;
}
