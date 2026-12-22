import { createContext, use } from "react";

/**
 * Whether the pane a control is in is the one the keyboard is in. Anything
 * outside a `SplitPanes` is, so a control asks the same question wherever it
 * is drawn.
 */
export const SplitPaneFocusContext = createContext(true);

export function useSplitPaneFocused(): boolean {
    return use(SplitPaneFocusContext);
}
