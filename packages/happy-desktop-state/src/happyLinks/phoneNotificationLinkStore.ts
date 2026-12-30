/** A transient explanation in the window where the reader followed the link. */
export interface PhoneNotificationLinkStore {
    get(): boolean;
    subscribe(listener: () => void): () => void;
    noticeShow(): void;
    noticeDismiss(): void;
}

export function phoneNotificationLinkStoreCreate(): PhoneNotificationLinkStore {
    let visible = false;
    const listeners = new Set<() => void>();
    const set = (next: boolean) => {
        if (visible === next) return;
        visible = next;
        for (const listener of listeners) listener();
    };
    return {
        get: () => visible,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        noticeShow: () => set(true),
        noticeDismiss: () => set(false),
    };
}
