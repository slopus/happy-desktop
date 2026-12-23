import { createContext, useContext, useSyncExternalStore } from "react";
import type {
    HappyAgentSticker,
    HappyAgentStickerPackId,
    HappyAgentStickersSnapshot,
    HappyAgentStickersStore,
} from "happy-desktop-state";
import {
    type ComposerStickers,
    type EmojiStickerTab,
    ModalOverlay,
    StickerPackModal,
} from "happy-desktop-ui";

/** The addressed server's stickers, for the conversations and channels drawn under it. */
export interface AppStickersHost {
    readonly store: HappyAgentStickersStore;
    /** The Chief of Staff, by its current name, who makes and adds them; absent without one. */
    readonly assistant?: { readonly name: string; readonly onOpen: () => void };
}

export const AppStickersContext = createContext<AppStickersHost | undefined>(undefined);

const TAB_KEY = "happy.emojiStickerTab.v1";
const tabListeners = new Set<() => void>();
let tab: EmojiStickerTab | undefined;

/**
 * The tab the reader last chose, kept on this device for every composer:
 * stickers until they choose emoji.
 */
function tabGet(): EmojiStickerTab {
    if (tab === undefined)
        try {
            tab = globalThis.localStorage?.getItem(TAB_KEY) === "emoji" ? "emoji" : "stickers";
        } catch {
            tab = "stickers";
        }
    return tab;
}

function tabSet(next: EmojiStickerTab): void {
    tab = next;
    try {
        globalThis.localStorage?.setItem(TAB_KEY, next);
    } catch {
        // A storage-denied window still keeps it while it is open.
    }
    for (const listener of tabListeners) listener();
}

function tabSubscribe(listener: () => void): () => void {
    tabListeners.add(listener);
    return () => void tabListeners.delete(listener);
}

const SUBSCRIBE_NONE = () => () => undefined;
const SNAPSHOT_NONE = () => undefined;

function useStickersSnapshot(
    host: AppStickersHost | undefined,
): HappyAgentStickersSnapshot | undefined {
    const snapshot = useSyncExternalStore(
        host?.store.subscribe ?? SUBSCRIBE_NONE,
        host?.store.get ?? SNAPSHOT_NONE,
        host?.store.get ?? SNAPSHOT_NONE,
    );
    return snapshot?.availability === "available" ? snapshot : undefined;
}

/**
 * What a composer and its transcript need to offer stickers, followed while
 * they are on screen; undefined where the server does not keep stickers.
 */
export function useStickers():
    | {
          /**
           * The composer's picker, sending with `send`; without it only emoji are
           * offered. Undefined while the server has no sticker for the reader,
           * where the composer is as it is without stickers.
           */
          readonly composer: (
              send: ((sticker: HappyAgentSticker) => void) | undefined,
          ) => ComposerStickers | undefined;
          readonly packOpen: (packId: string) => void;
      }
    | undefined {
    const host = useContext(AppStickersContext);
    const snapshot = useStickersSnapshot(host);
    const opened = useSyncExternalStore(tabSubscribe, tabGet, tabGet);
    if (!host || !snapshot) return undefined;
    return {
        composer: (send) =>
            snapshot.available
                ? {
                      packs: snapshot.packs,
                      recent: snapshot.recent,
                      serverRecent: snapshot.serverRecent,
                      loading: snapshot.loading,
                      tab: opened,
                      onTabChange: tabSet,
                      onSend: send,
                      ...(host.assistant ? { assistant: host.assistant } : {}),
                  }
                : undefined,
        packOpen: (packId) => host.store.packOpen(packId as HappyAgentStickerPackId),
    };
}

/** The page of the pack a sent sticker was opened from, over the window. */
export function AppStickerPackPage() {
    const host = useContext(AppStickersContext);
    const open = useStickersSnapshot(host)?.openPack;
    if (!host || !open) return null;
    return (
        <ModalOverlay onDismiss={host.store.packClose}>
            <StickerPackModal onClose={host.store.packClose} read={open.read} />
        </ModalOverlay>
    );
}
