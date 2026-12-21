import type { DesktopMainWindowTarget, HappyDesktopBridge } from "../shared/desktopContract";

/**
 * Opens in this window, the main one, what a chat window was asked for that is
 * not its conversation. Each waits until its connection can show it; the last
 * one asked for is the one that opens.
 */
export function desktopMainWindowTargetsFollow(
    bridge: Pick<HappyDesktopBridge, "mainWindowOpenSubscribe" | "mainWindowOpenTake">,
    to: {
        /** Opens it, or answers `false` while its connection is not up yet. */
        readonly open: (target: DesktopMainWindowTarget) => boolean;
        /** Announces that a connection changed. */
        readonly subscribe: (listener: () => void) => () => void;
    },
): () => void {
    const { mainWindowOpenSubscribe, mainWindowOpenTake } = bridge;
    if (!mainWindowOpenSubscribe || !mainWindowOpenTake) return () => undefined;
    let waiting: DesktopMainWindowTarget | undefined;
    const open = (): void => {
        const target = waiting;
        if (target === undefined) return;
        // Put away first: opening it changes the connections it waits on.
        waiting = undefined;
        if (!to.open(target)) waiting = target;
    };
    const take = async (): Promise<void> => {
        for (
            let target = await mainWindowOpenTake();
            target !== undefined;
            target = await mainWindowOpenTake()
        ) {
            waiting = target;
            open();
        }
    };
    const received = (): void => void take().catch(() => undefined);
    const targetsUnsubscribe = mainWindowOpenSubscribe(received);
    const connectionsUnsubscribe = to.subscribe(open);
    // One that opened this window waited in the shell for it.
    received();
    return () => {
        targetsUnsubscribe();
        connectionsUnsubscribe();
    };
}
