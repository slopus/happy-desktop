const CLOUD_OFFER_KEY = "happy.cloud-onboarding.v1";

/** Presses on the welcome's art, all within the window, that turn Happy Cloud on here. */
const WELCOME_PRESSES = 10;
const WELCOME_WINDOW_MS = 4000;

export interface DesktopCloudOfferSnapshot {
    /** Happy Cloud's ways in are shown: the welcome's choice, the rail's "+", and the rest. */
    readonly offered: boolean;
    /** Presses on the welcome just turned it on; the welcome says so until a way in is taken. */
    readonly revealed: boolean;
}

/**
 * Whether this window offers Happy Cloud. A shell that can reach it always
 * hands the window the means; whether the person is shown the way in is
 * decided here: by the build (development, Nightly, previews), by the
 * `happy-cloud-onboarding` feature flag, or by this machine's own switch,
 * turned on by ten quick presses on the welcome's art.
 */
export interface DesktopCloudOfferStore {
    get(): DesktopCloudOfferSnapshot;
    subscribe(listener: () => void): () => void;
    /** One press on the welcome's art; the tenth in four seconds turns Happy Cloud on here. */
    welcomeArtPress(): void;
    /** A way in was taken; the welcome stops saying Happy Cloud was just turned on. */
    revealedDismiss(): void;
    /** What the feature flag says now. */
    flagReceive(enabled: boolean): void;
}

/** The switch the welcome's presses turn on, kept in this window's storage. */
export const desktopCloudOfferOverride = {
    read(): boolean {
        try {
            return localStorage.getItem(CLOUD_OFFER_KEY) === "true";
        } catch {
            return false;
        }
    },
    write(on: boolean): void {
        try {
            localStorage.setItem(CLOUD_OFFER_KEY, String(on));
        } catch {
            // A storage-denied renderer keeps it on for this window's lifetime.
        }
    },
};

export function desktopCloudOfferStoreCreate(input: {
    /** The build offers Happy Cloud by itself, whatever the flag says. */
    readonly built: boolean;
    readonly override: typeof desktopCloudOfferOverride;
    readonly now?: () => number;
}): DesktopCloudOfferStore {
    const now = input.now ?? Date.now;
    const built = input.built;
    let flag = false;
    let override = input.override.read();
    let presses: number[] = [];
    const compute = (revealed: boolean): DesktopCloudOfferSnapshot => ({
        offered: built || flag || override,
        revealed,
    });
    let snapshot = compute(false);
    const listeners = new Set<() => void>();
    const set = (next: DesktopCloudOfferSnapshot): void => {
        if (next.offered === snapshot.offered && next.revealed === snapshot.revealed) return;
        snapshot = next;
        for (const listener of listeners) listener();
    };
    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        welcomeArtPress() {
            if (snapshot.offered) return;
            const at = now();
            presses = [...presses.filter((pressed) => at - pressed < WELCOME_WINDOW_MS), at];
            if (presses.length < WELCOME_PRESSES) return;
            presses = [];
            override = true;
            input.override.write(true);
            set(compute(true));
        },
        revealedDismiss() {
            set(compute(false));
        },
        flagReceive(enabled) {
            flag = enabled;
            set(compute(snapshot.revealed));
        },
    };
}
