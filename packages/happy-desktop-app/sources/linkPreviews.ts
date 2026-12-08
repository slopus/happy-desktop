import { createContext, use, useSyncExternalStore } from "react";
import type {
    LinkPreviewImageDigest,
    LinkPreviewsSnapshot,
    LinkPreviewsStore,
} from "happy-desktop-state";

/** The addressed server's link previews, and where their pictures are read. */
export interface LinkPreviewsHost {
    readonly store: LinkPreviewsStore;
    readonly imageSource?: ((digest: LinkPreviewImageDigest) => string | undefined) | undefined;
}

/** Absent on a server that keeps no link previews: no transcript there draws a card. */
export const LinkPreviewsContext = createContext<LinkPreviewsHost | undefined>(undefined);

const NONE: LinkPreviewsSnapshot = new Map();
const noneGet = () => NONE;
const noneSubscribe = () => () => undefined;

/**
 * A transcript's one subscription to its server's link previews, as the
 * props a conversation fans out to its rows.
 */
export function useLinkPreviews(): {
    readonly linkPreviews?: LinkPreviewsSnapshot;
    readonly linkPreviewImageSource?: (digest: LinkPreviewImageDigest) => string | undefined;
    readonly onLinkPreviewRequest?: (url: string) => void;
} {
    const host = use(LinkPreviewsContext);
    const store = host?.store;
    const linkPreviews = useSyncExternalStore(
        store?.subscribe ?? noneSubscribe,
        store?.get ?? noneGet,
        store?.get ?? noneGet,
    );
    if (!store) return {};
    return {
        linkPreviews,
        onLinkPreviewRequest: store.previewRequest,
        ...(host.imageSource ? { linkPreviewImageSource: host.imageSource } : {}),
    };
}
