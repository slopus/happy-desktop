import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
import { UserError } from "../types.js";
import { cuid2Create } from "../utils/cuid2Create.js";
import { automatonFollow } from "./automatonFollow.js";
import type { HappyAgentAutomataApi } from "./automatonRead.js";
import type {
    HappyAgentAutomataSnapshot,
    HappyAgentAutomataStore,
    HappyAgentAutomaton,
    HappyAgentAutomatonId,
} from "./automatonTypes.js";

const AUTOMATA_NONE: readonly HappyAgentAutomaton[] = [];
const noop = () => undefined;
/** The longest name the server takes, as a bot's. */
const NAME_MAX = 64;

/**
 * The same automata in the server's order, keeping the object of each one
 * whose version is unchanged, and the held list itself when nothing changed.
 */
function automataKept(
    held: readonly HappyAgentAutomaton[],
    read: readonly HappyAgentAutomaton[],
): readonly HappyAgentAutomaton[] {
    const byId = new Map(held.map((automaton) => [automaton.id, automaton]));
    const next = read.map((automaton) => {
        const known = byId.get(automaton.id);
        return known?.version === automaton.version ? known : automaton;
    });
    return next.length === held.length &&
        next.every((automaton, index) => automaton === held[index])
        ? held
        : next;
}

/**
 * One server's automata. Subscribing follows them: the list is read, and
 * every `automaton.*` hint, and every subtask made or removed under one, is
 * answered by reading that automaton again by id.
 */
export function automataListStoreCreate(deps: {
    readonly api: HappyAgentAutomataApi;
    readonly sync: HappyAgentSync;
    readonly now?: () => number;
}): HappyAgentAutomataStore & { [Symbol.dispose](): void } {
    const { api, sync } = deps;
    const idCreate = cuid2Create(deps.now ?? Date.now);
    const listeners = new Set<() => void>();
    let snapshot: HappyAgentAutomataSnapshot = {
        availability: "unknown",
        automata: AUTOMATA_NONE,
        loading: true,
        error: null,
        createDialog: { phase: "closed" },
    };
    let following: AbortController | undefined;
    let disposed = false;
    /** The id the open dialog creates with, on every attempt. */
    let createId: HappyAgentAutomatonId | undefined;
    /** Reads by id on their way, and whether another was asked for meanwhile. */
    const reading = new Map<HappyAgentAutomatonId, { again: boolean }>();

    const publish = (next: Partial<HappyAgentAutomataSnapshot>): void => {
        const merged = { ...snapshot, ...next };
        if (
            merged.availability === snapshot.availability &&
            merged.automata === snapshot.automata &&
            merged.loading === snapshot.loading &&
            merged.error === snapshot.error &&
            merged.createDialog === snapshot.createDialog
        )
            return;
        snapshot = merged;
        for (const listener of listeners) listener();
    };

    /** One automaton as the server answered: it changes in place, arrives last, or leaves. */
    const adopt = (id: HappyAgentAutomatonId, automaton: HappyAgentAutomaton | null): void => {
        const index = snapshot.automata.findIndex((entry) => entry.id === id);
        if (automaton === null) {
            if (index < 0) return;
            publish({ automata: snapshot.automata.filter((entry) => entry.id !== id) });
            return;
        }
        const held = snapshot.automata[index];
        if (held?.version === automaton.version) return;
        publish({
            automata:
                index < 0
                    ? [...snapshot.automata, automaton]
                    : snapshot.automata.map((entry) => (entry.id === id ? automaton : entry)),
        });
    };

    const readOne = (id: HappyAgentAutomatonId, signal: AbortSignal): void => {
        const held = reading.get(id);
        if (held) {
            held.again = true;
            return;
        }
        const entry = { again: false };
        reading.set(id, entry);
        void api
            .read(id, signal)
            .then(
                (automaton) => {
                    if (!signal.aborted) adopt(id, automaton);
                },
                (error: unknown) => {
                    if (!signal.aborted) publish({ error: happyAgentUserError(error) });
                },
            )
            .finally(() => {
                reading.delete(id);
                if (entry.again && !signal.aborted) readOne(id, signal);
            });
    };

    const listRead = async (signal: AbortSignal): Promise<void> => {
        const automata = await happyAgentSyncRead(
            signal,
            () => api.list(signal),
            (error) => publish({ error: happyAgentUserError(error) }),
        );
        if (signal.aborted) return;
        if (automata === null) {
            publish({ availability: "unsupported", automata: AUTOMATA_NONE, loading: false });
            return;
        }
        publish({
            availability: "available",
            automata: automataKept(snapshot.automata, automata),
            loading: false,
            error: null,
        });
    };

    const followLoop = async (signal: AbortSignal): Promise<void> => {
        await automatonFollow(sync, signal, {
            reconcile() {
                void listRead(signal).catch(noop);
            },
            event(event) {
                if (snapshot.availability === "unsupported" || event.kind !== "changed") return;
                readOne(event.automatonId, signal);
            },
            agent(event) {
                const owner = snapshot.automata.find((automaton) =>
                    event.kind === "agentCreated"
                        ? automaton.agentId === event.parentAgentId
                        : automaton.subtaskIds.includes(event.agentId),
                );
                if (owner) readOne(owner.id, signal);
            },
        });
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            if (disposed) return noop;
            listeners.add(listener);
            if (!following) {
                following = new AbortController();
                void followLoop(following.signal).catch(noop);
            }
            return () => {
                listeners.delete(listener);
                if (listeners.size > 0) return;
                // Nobody shows them: they are read again, from the list, when someone does.
                following?.abort();
                following = undefined;
                reading.clear();
            };
        },
        createDialogOpen() {
            if (disposed || snapshot.createDialog.phase === "open") return;
            createId = idCreate() as HappyAgentAutomatonId;
            publish({ createDialog: { phase: "open", name: "", busy: false, error: null } });
        },
        createDialogClose() {
            const dialog = snapshot.createDialog;
            if (disposed || dialog.phase !== "open" || dialog.busy) return;
            createId = undefined;
            publish({ createDialog: { phase: "closed" } });
        },
        createNameUpdate(name) {
            const dialog = snapshot.createDialog;
            if (disposed || dialog.phase !== "open" || dialog.busy || dialog.name === name) return;
            publish({ createDialog: { ...dialog, name, error: null } });
        },
        async createSubmit() {
            const dialog = snapshot.createDialog;
            const id = createId;
            if (disposed || dialog.phase !== "open" || dialog.busy || id === undefined)
                return undefined;
            const name = dialog.name.trim();
            if (name === "") return undefined;
            if (name.length > NAME_MAX) {
                publish({
                    createDialog: {
                        ...dialog,
                        error: new UserError(`A name is at most ${String(NAME_MAX)} characters.`),
                    },
                });
                return undefined;
            }
            publish({ createDialog: { ...dialog, busy: true, error: null } });
            try {
                const automaton = await api.create(id, name);
                if (disposed) return undefined;
                adopt(automaton.id, automaton);
                if (createId === id) createId = undefined;
                publish({ createDialog: { phase: "closed" } });
                return automaton.id;
            } catch (error) {
                const current = snapshot.createDialog;
                if (!disposed && current.phase === "open")
                    publish({
                        createDialog: {
                            ...current,
                            busy: false,
                            error: happyAgentUserError(error),
                        },
                    });
                return undefined;
            }
        },
        [Symbol.dispose]() {
            disposed = true;
            following?.abort();
            following = undefined;
            listeners.clear();
        },
    };
}
