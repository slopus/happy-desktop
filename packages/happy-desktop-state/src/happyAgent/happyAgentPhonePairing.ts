// Only the desktop shell's wire types are left: no window signs a phone in
// anymore, and the shell's side goes once its removal is confirmed.
/**
 * Where signing a phone in to this Happy Cloud server stands, as the desktop
 * shell says. The shell holds the server's sign-in and the pairing's secret;
 * this side sees only the link the code carries, the emoji and how it ended.
 */
export type HappyAgentPhonePairingHostState =
    /** The code is on screen until `expiresAt` (epoch ms). */
    | { readonly kind: "code"; readonly link: string; readonly expiresAt: number }
    /** A phone scanned it and shows these four emoji; `claimId` names that phone's claim. */
    | {
          readonly kind: "claimed";
          readonly claimId: string;
          readonly emoji: readonly string[];
          readonly expiresAt: number;
      }
    /** This computer approved; the phone has not yet taken its sign-in. */
    | { readonly kind: "approved" }
    /** The phone is signed in. */
    | { readonly kind: "redeemed" }
    | { readonly kind: "expired" }
    /** Stopped here or on the phone. */
    | { readonly kind: "cancelled" }
    /** Happy Cloud cannot sign a phone in this way: the store links stand instead. */
    | { readonly kind: "unsupported" }
    | { readonly kind: "failed"; readonly message: string };

export interface HappyAgentPhonePairingHostUpdate {
    readonly attemptId: string;
    /** Grows with every change, so a wait asks only for what it has not seen. */
    readonly version: number;
    readonly state: HappyAgentPhonePairingHostState;
}
