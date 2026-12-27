import type {
    HappyAgentViewPreferencesDocument,
    HappyAgentViewPreferencesPersistence,
} from "happy-desktop-state";
import { desktopSettledStorageCreate, type DesktopSettledStorage } from "./desktopSettledStorage";

const VIEW_PREFERENCES_KEY = "happy.view-preferences.v1";

/** Where one Happy Agent's arrangements are kept. */
export function desktopViewPreferencesKey(id: string): string {
    return id === "local" ? VIEW_PREFERENCES_KEY : `${VIEW_PREFERENCES_KEY}:${id}`;
}

const same = (left: unknown, right: unknown): boolean =>
    JSON.stringify(left) === JSON.stringify(right);

/** Only the checkouts, and the tiers, this window arranged since replace what storage holds. */
function viewPreferencesMerge(
    held: HappyAgentViewPreferencesDocument | undefined,
    previous: HappyAgentViewPreferencesDocument | undefined,
    next: HappyAgentViewPreferencesDocument,
): HappyAgentViewPreferencesDocument {
    const groups = { ...held?.groups };
    for (const id of new Set([...Object.keys(previous?.groups ?? {}), ...Object.keys(next.groups)]))
        if (!same(previous?.groups[id], next.groups[id])) {
            // Added again at the end, where the most recently arranged ones are kept.
            delete groups[id];
            if (next.groups[id] !== undefined) groups[id] = next.groups[id];
        }
    return {
        groups,
        changeTiers:
            held === undefined || !same(previous?.changeTiers, next.changeTiers)
                ? next.changeTiers
                : (held.changeTiers ?? []),
    };
}

/**
 * The window's one view-preferences store: where this machine remembers how
 * each checkout is arranged — the right panel's width, and how its files are
 * listed.
 *
 * The window's own storage rather than anything a Happy Agent holds: how someone likes
 * to look at a project is about the person in front of this app, and a machine
 * they connect to has no opinion about it. It also has to survive a Happy Agent going
 * away, which anything kept inside a connection would not.
 *
 * A singleton because every Happy Agent this window connects to arranges the same
 * localStorage record and installs the same unload listeners: one instance per
 * connection would race its siblings' writes and add a listener per Happy Agent that
 * ever connected.
 */
const shared = new Map<string, DesktopSettledStorage<HappyAgentViewPreferencesDocument>>();
export function desktopViewPreferencesPersistence(
    id = "local",
): HappyAgentViewPreferencesPersistence {
    let persistence = shared.get(id);
    if (!persistence) {
        persistence = desktopSettledStorageCreate<HappyAgentViewPreferencesDocument>(
            desktopViewPreferencesKey(id),
            viewPreferencesMerge,
        );
        shared.set(id, persistence);
    }
    return persistence;
}

/** Stops writing one Happy Agent's arrangements, whose record is being erased. */
export function desktopViewPreferencesForget(id: string): void {
    shared.get(id)?.forget();
}
