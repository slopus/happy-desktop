/**
 * Where signing a phone in to this Happy Cloud server stands, as the desktop
 * shell says. The shell holds the server's sign-in and the pairing's secret;
 * this side sees only the link the code carries, the emoji and how it ended.
 */
export type HappyAgentPhonePairingHostState =
    /** The code is on screen until `expiresAt` (epoch ms). */
    | { readonly kind: "code"; readonly link: string; readonly expiresAt: number }
    /**
     * A phone scanned it and shows these four emoji; `claimId` names that
     * phone's claim. `confirmation: "phone"`: the phone confirms them and
     * this computer only shows them; a shell from before says nothing, and
     * this computer approves.
     */
    | {
          readonly kind: "claimed";
          readonly claimId: string;
          readonly emoji: readonly string[];
          readonly expiresAt: number;
          readonly confirmation?: "phone";
      }
    /** Approved, here or on the phone; the phone has not yet taken its sign-in. */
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

/** The desktop shell's phone pairing, for one Happy Cloud server. */
export interface HappyAgentPhonePairingHost {
    /** Makes a code; any code this window had before is stopped. */
    begin(): Promise<HappyAgentPhonePairingHostUpdate>;
    /** Answers once the pairing is past `version`, or at once when it already is. */
    wait(attemptId: string, version: number): Promise<HappyAgentPhonePairingHostUpdate>;
    /**
     * Approves the claim whose emoji the person saw match, and only that one:
     * a phone that claimed since is refused.
     */
    approve(
        attemptId: string,
        claimId: string,
    ): Promise<{ readonly ok: true } | { readonly ok: false; readonly message: string }>;
    /** Stops the pairing; Happy Cloud tells the phone. */
    cancel(attemptId: string): Promise<void>;
}

export type HappyAgentPhonePairingSnapshot =
    /** Not asked for yet. */
    | { readonly kind: "idle" }
    | { readonly kind: "making" }
    | { readonly kind: "unsupported" }
    | { readonly kind: "code"; readonly link: string; readonly expiresAt: number }
    | {
          readonly kind: "claimed";
          readonly claimId: string;
          readonly emoji: readonly string[];
          readonly expiresAt: number;
          /** The phone confirms; this computer shows the emoji and may only cancel. */
          readonly confirmation?: "phone";
          /** Emoji match was pressed and the approval is on its way. */
          readonly approving?: true;
          /** Why the last approval did not go through. */
          readonly problem?: string;
      }
    /** Approved; waiting for the phone to finish signing in. */
    | { readonly kind: "approved" }
    | { readonly kind: "redeemed" }
    /** The code is no longer any use: why, and a new one is a press away. */
    | { readonly kind: "ended"; readonly reason: "expired" | "cancelled" | "mismatch" }
    | { readonly kind: "failed"; readonly message: string };

export type HappyAgentPhonePairingOutput = { readonly type: "pairingRedeemed" };

/**
 * Signing a phone in to this server from the setup's last step or Settings:
 * the code, the four emoji both screens show, and who answers them. On a
 * shell that says so the phone confirms, and this computer follows the
 * pairing until the phone redeems; on an older shell only this computer
 * approves, and only the claim it showed.
 */
export interface HappyAgentPhonePairingStore {
    get(): HappyAgentPhonePairingSnapshot;
    subscribe(listener: () => void): () => void;
    /** Makes a code unless one is already on its way or on screen. */
    pairingEnsure(): void;
    /** A new code after one ended or failed. */
    pairingRetry(): void;
    /** Stops any pairing and forgets it, as on leaving the step. */
    pairingStop(): void;
    /** Cancel, while a code or a phone's claim is on screen: stopped, and a new code a press away. */
    pairingCancel(): void;
    /** Emoji match, for the claim on screen. */
    emojiMatchConfirm(claimId: string): void;
    /** Don't match: the pairing is stopped. */
    emojiMismatchReport(claimId: string): void;
    [Symbol.dispose](): void;
}

/** One code asked for. `open`: Happy Cloud may still use it, so leaving stops it there too. */
interface Pairing {
    attemptId?: string;
    open: boolean;
}

const IDLE: HappyAgentPhonePairingSnapshot = { kind: "idle" };
const MAKING: HappyAgentPhonePairingSnapshot = { kind: "making" };
const UNREACHABLE = "Happy couldn't reach Happy Cloud. Try again.";

export function happyAgentPhonePairingStoreCreate(
    host: HappyAgentPhonePairingHost,
    onOutput: (output: HappyAgentPhonePairingOutput) => void = () => undefined,
): HappyAgentPhonePairingStore {
    let snapshot: HappyAgentPhonePairingSnapshot = IDLE;
    const listeners = new Set<() => void>();
    /** The pairing being followed; anything answering for another is stale. */
    let current: Pairing | undefined;
    let disposed = false;

    const set = (next: HappyAgentPhonePairingSnapshot): void => {
        if (next === snapshot) return;
        snapshot = next;
        for (const listener of listeners) listener();
    };

    const project = (
        state: HappyAgentPhonePairingHostState,
        reason?: "mismatch",
    ): HappyAgentPhonePairingSnapshot => {
        switch (state.kind) {
            case "claimed":
                // The same claim keeps its answer in flight; a new one starts clean.
                return snapshot.kind === "claimed" && snapshot.claimId === state.claimId
                    ? { ...snapshot, emoji: state.emoji, expiresAt: state.expiresAt }
                    : {
                          kind: "claimed",
                          claimId: state.claimId,
                          emoji: state.emoji,
                          expiresAt: state.expiresAt,
                          ...(state.confirmation === "phone"
                              ? { confirmation: "phone" as const }
                              : {}),
                      };
            case "expired":
                return { kind: "ended", reason: "expired" };
            case "cancelled":
                return { kind: "ended", reason: reason ?? "cancelled" };
            default:
                return state;
        }
    };

    const settled = (state: HappyAgentPhonePairingHostState): boolean =>
        state.kind !== "code" && state.kind !== "claimed" && state.kind !== "approved";

    const follow = (pairing: Pairing, update: HappyAgentPhonePairingHostUpdate): void => {
        if (current !== pairing || disposed) return;
        set(project(update.state));
        if (update.state.kind === "redeemed") onOutput({ type: "pairingRedeemed" });
        if (settled(update.state)) {
            pairing.open = false;
            return;
        }
        host.wait(update.attemptId, update.version).then(
            (next) => follow(pairing, next),
            () => {
                if (current === pairing) set({ kind: "failed", message: UNREACHABLE });
            },
        );
    };

    const begin = (): void => {
        stop();
        const pairing: Pairing = { open: true };
        current = pairing;
        set(MAKING);
        host.begin().then(
            (update) => {
                if (current !== pairing || disposed) {
                    // Made after it was no longer wanted: stopped at once.
                    void host.cancel(update.attemptId).catch(() => undefined);
                    return;
                }
                pairing.attemptId = update.attemptId;
                follow(pairing, update);
            },
            () => {
                if (current === pairing) set({ kind: "failed", message: UNREACHABLE });
            },
        );
    };

    /** Stops the pairing being followed, at Happy Cloud too while it can still be used. */
    const stop = (): void => {
        const pairing = current;
        current = undefined;
        if (pairing?.attemptId && pairing.open)
            void host.cancel(pairing.attemptId).catch(() => undefined);
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        pairingEnsure() {
            if (disposed || snapshot.kind !== "idle") return;
            begin();
        },
        pairingRetry() {
            if (disposed) return;
            if (snapshot.kind !== "ended" && snapshot.kind !== "failed") return;
            begin();
        },
        pairingStop() {
            stop();
            set(IDLE);
        },
        pairingCancel() {
            if (
                snapshot.kind !== "code" &&
                snapshot.kind !== "claimed" &&
                snapshot.kind !== "making"
            )
                return;
            stop();
            set({ kind: "ended", reason: "cancelled" });
        },
        emojiMatchConfirm(claimId) {
            const pairing = current;
            const attemptId = pairing?.attemptId;
            if (!pairing || !attemptId) return;
            if (
                snapshot.kind !== "claimed" ||
                snapshot.claimId !== claimId ||
                snapshot.approving ||
                // The phone confirms its own claim; this computer never approves it.
                snapshot.confirmation === "phone"
            )
                return;
            const { problem: _problem, ...shown } = snapshot;
            set({ ...shown, approving: true });
            host.approve(attemptId, claimId).then(
                (answer) => {
                    if (current !== pairing) return;
                    // Approved: the wait already following the pairing moves it on.
                    if (answer.ok) {
                        if (snapshot.kind === "claimed" && snapshot.claimId === claimId)
                            set({ kind: "approved" });
                        return;
                    }
                    if (snapshot.kind === "claimed" && snapshot.claimId === claimId) {
                        const { approving: _approving, ...rest } = snapshot;
                        set({ ...rest, problem: answer.message });
                    }
                },
                () => {
                    if (current !== pairing) return;
                    if (snapshot.kind === "claimed" && snapshot.claimId === claimId) {
                        const { approving: _approving, ...rest } = snapshot;
                        set({ ...rest, problem: UNREACHABLE });
                    }
                },
            );
        },
        emojiMismatchReport(claimId) {
            if (snapshot.kind !== "claimed" || snapshot.claimId !== claimId) return;
            stop();
            set({ kind: "ended", reason: "mismatch" });
        },
        [Symbol.dispose]() {
            stop();
            disposed = true;
            listeners.clear();
        },
    };
}
