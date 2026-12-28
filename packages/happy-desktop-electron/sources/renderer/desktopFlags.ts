import type { AnalyticsClient } from "happy-desktop-analytics";

/**
 * The PostHog feature flags this window reads: each flag's key, with the names
 * of the variants it may have there, or an empty list for one that is only on
 * or off. A flag added here is asked for at start and read, typed, from
 * `DesktopAnalytics.flags`; one with nothing left reading it goes from here
 * too, and with none listed nothing is asked.
 */
const DESKTOP_FLAGS = {} as const satisfies DesktopFlagDefinitions;

export type DesktopFlagDefinitions = Readonly<Record<string, readonly string[]>>;

/** A flag's variant, undefined while it is off; for a flag without variants, whether it is on. */
export type DesktopFlagValue<Variants extends readonly string[]> = Variants extends readonly []
    ? boolean
    : Variants[number] | undefined;

export type DesktopFlagsSnapshot<
    Definitions extends DesktopFlagDefinitions = typeof DESKTOP_FLAGS,
> = {
    readonly [Key in keyof Definitions]: DesktopFlagValue<Definitions[Key]>;
};

/** This window's flags, as PostHog last answered; every one is off until it has. */
export interface DesktopFlags<Definitions extends DesktopFlagDefinitions = typeof DESKTOP_FLAGS> {
    get(): DesktopFlagsSnapshot<Definitions>;
    subscribe(listener: () => void): () => void;
}

/** What asks for the flags: analytics, whose key, install ID and consent they go by. */
export interface DesktopFlagsControl<
    Definitions extends DesktopFlagDefinitions = typeof DESKTOP_FLAGS,
> {
    readonly flags: DesktopFlags<Definitions>;
    /** Asks PostHog, unless it has answered or is being asked. */
    ask(): void;
    /** Analytics went off: every flag is off, and an answer on its way is dropped. */
    reset(): void;
}

function snapshotOf<Definitions extends DesktopFlagDefinitions>(
    definitions: Definitions,
    on: ReadonlyMap<string, string | true>,
): DesktopFlagsSnapshot<Definitions> {
    return Object.fromEntries(
        Object.entries(definitions).map(([key, variants]) => {
            const value = on.get(key);
            if (variants.length === 0) return [key, value !== undefined];
            // A variant this build does not know is off: it has nothing to show for it.
            return [key, variants.find((variant) => variant === value)];
        }),
    ) as DesktopFlagsSnapshot<Definitions>;
}

/**
 * The flags, answered once per install ID and kept in memory, so nothing
 * changes under the person until the next start. An ask that fails is made
 * again by the next `ask`.
 */
export function desktopFlagsCreateFor<const Definitions extends DesktopFlagDefinitions>(
    definitions: Definitions,
    client: Pick<AnalyticsClient, "flagsAsk">,
): DesktopFlagsControl<Definitions> {
    const keys = Object.keys(definitions);
    const off = snapshotOf(definitions, new Map());
    const listeners = new Set<() => void>();
    let snapshot = off;
    let state: "unasked" | "asking" | "answered" = "unasked";
    let generation = 0;
    const set = (next: DesktopFlagsSnapshot<Definitions>): void => {
        if (keys.every((key) => next[key] === snapshot[key])) return;
        snapshot = next;
        for (const listener of listeners) listener();
    };
    return {
        flags: {
            get: () => snapshot,
            subscribe(listener) {
                listeners.add(listener);
                return () => listeners.delete(listener);
            },
        },
        ask() {
            if (keys.length === 0 || state !== "unasked" || !client.flagsAsk) return;
            state = "asking";
            const asked = generation;
            void client.flagsAsk(keys).then((on) => {
                if (asked !== generation) return;
                state = on ? "answered" : "unasked";
                if (on) set(snapshotOf(definitions, on));
            });
        },
        reset() {
            generation += 1;
            state = "unasked";
            set(off);
        },
    };
}

/** This window's flags, asked for by `client`. */
export function desktopFlagsCreate(client: Pick<AnalyticsClient, "flagsAsk">): DesktopFlagsControl {
    return desktopFlagsCreateFor(DESKTOP_FLAGS, client);
}
