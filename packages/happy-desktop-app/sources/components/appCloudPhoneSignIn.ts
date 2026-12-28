import { useCallback, useSyncExternalStore } from "react";
import type { HappyAgentClockStore, HappyAgentPhonePairingStore } from "happy-desktop-state";
import type { CloudOnboardingPhoneSignIn } from "happy-desktop-ui";

const noopSubscribe = () => () => undefined;
const noSnapshot = () => undefined;

/**
 * Signing a phone in from the phone step, as its page draws it, or nothing
 * where this computer cannot and the page says how to sign in on the phone.
 * `shown` goes on a node of the page: a code is only good while the page that
 * shows it stands, so leaving stops it, at Happy Cloud too.
 */
export function useAppCloudPhoneSignIn(
    store: HappyAgentPhonePairingStore | undefined,
    clock: HappyAgentClockStore | undefined,
): {
    readonly phone?: CloudOnboardingPhoneSignIn;
    readonly shown: (node: HTMLElement | null) => (() => void) | undefined;
} {
    const get = store?.get ?? noSnapshot;
    const pairing = useSyncExternalStore(store?.subscribe ?? noopSubscribe, get, get);
    // Only a code on screen counts down.
    const counting = pairing?.kind === "code" ? clock : undefined;
    const time = counting?.get ?? noSnapshot;
    const now = useSyncExternalStore(counting?.subscribe ?? noopSubscribe, time, time) ?? 0;
    const shown = useCallback(
        (node: HTMLElement | null) => (node && store ? () => store.pairingStop() : undefined),
        [store],
    );
    if (!store || !pairing) return { shown };
    const phone = ((): CloudOnboardingPhoneSignIn | undefined => {
        switch (pairing.kind) {
            case "unsupported":
                return undefined;
            case "idle":
                return { kind: "offered", onShow: store.pairingEnsure };
            case "making":
            case "approved":
            case "redeemed":
                return { kind: pairing.kind };
            case "code":
                return { kind: "code", link: pairing.link, expiresAt: pairing.expiresAt, now };
            case "claimed": {
                // Each answer names the claim it was shown for.
                const { claimId } = pairing;
                return {
                    kind: "claimed",
                    emoji: pairing.emoji,
                    ...(pairing.approving ? { approving: true } : {}),
                    ...(pairing.problem ? { problem: pairing.problem } : {}),
                    onMatch: () => store.emojiMatchConfirm(claimId),
                    onMismatch: () => store.emojiMismatchReport(claimId),
                };
            }
            case "ended":
                return {
                    kind: "ended",
                    reason: pairing.reason === "expired" ? "expired" : "cancelled",
                    onRetry: store.pairingRetry,
                };
            case "failed":
                return { kind: "failed", message: pairing.message, onRetry: store.pairingRetry };
        }
    })();
    return { ...(phone ? { phone } : {}), shown };
}
