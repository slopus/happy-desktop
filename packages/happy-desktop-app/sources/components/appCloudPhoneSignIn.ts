import type {
    HappyAgentPhonePairingSnapshot,
    HappyAgentPhonePairingStore,
} from "happy-desktop-state";
import type { CloudOnboardingPhoneSignIn } from "happy-desktop-ui";

/**
 * The phone step's code and emoji as the page draws them, or nothing where
 * Happy Cloud cannot sign a phone in this way and the stores' codes stand.
 * Each answer names the claim it was shown for.
 */
export function appCloudPhoneSignIn(
    store: HappyAgentPhonePairingStore,
    pairing: HappyAgentPhonePairingSnapshot,
    now: number,
): CloudOnboardingPhoneSignIn | undefined {
    switch (pairing.kind) {
        case "idle":
        case "unsupported":
            return undefined;
        case "making":
        case "approved":
        case "redeemed":
            return { kind: pairing.kind };
        case "code":
            return { kind: "code", link: pairing.link, expiresAt: pairing.expiresAt, now };
        case "claimed": {
            const { claimId } = pairing;
            if (pairing.confirmation === "phone")
                return {
                    kind: "claimed",
                    confirmation: "phone",
                    emoji: pairing.emoji,
                    onCancel: store.pairingCancel,
                };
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
            return { kind: "ended", reason: pairing.reason, onRetry: store.pairingRetry };
        case "failed":
            return { kind: "failed", message: pairing.message, onRetry: store.pairingRetry };
    }
}
