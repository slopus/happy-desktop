import { createContext } from "react";

/** The window's own history, or a split pane's: what says which page the reader is on. */
export interface WindowPlace {
    readonly history: { readonly location: { readonly href: string } };
}

/** Absent where nothing navigates, as in Blueprint: the reader never leaves. */
export const WindowPlaceContext = createContext<WindowPlace | undefined>(undefined);

/**
 * Remembers where the reader is as they ask for something that takes a moment,
 * and answers later whether they are still there. What they asked for then
 * opens only in front of them, never over the place they have gone on to.
 */
export function windowPlaceHold(place: WindowPlace | undefined): () => boolean {
    const asked = place?.history.location.href;
    return () => place?.history.location.href === asked;
}
