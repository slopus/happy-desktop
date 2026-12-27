import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
import { automatonFollow } from "./automatonFollow.js";
import type { HappyAgentSessionLocation } from "../happyAgent/happyAgentSessionListStore.js";
import { happyAgentAutomatonMissing, type HappyAgentAutomataApi } from "./automatonRead.js";
import type {
    HappyAgentAutomataSnapshot,
    HappyAgentAutomataStore,
    HappyAgentAutomaton,
    HappyAgentAutomatonId,
    HappyAgentAutomatonModel,
} from "./automatonTypes.js";
import type { UserError } from "../types.js";

const AUTOMATA_NONE: readonly HappyAgentAutomaton[] = [];
const CHATS_CLOSED_NONE: ReadonlySet<HappyAgentAutomatonId> = new Set();
const MODELS_PENDING_NONE: ReadonlyMap<HappyAgentAutomatonId, HappyAgentAutomatonModel> = new Map();
const MODEL_ERRORS_NONE: ReadonlyMap<HappyAgentAutomatonId, UserError> = new Map();
const REPLIES_AWAITED_NONE: HappyAgentAutomataSnapshot["repliesAwaited"] = new Map();
const HIDDEN_NONE: ReadonlySet<HappyAgentAutomatonId> = new Set();
const STOPPING_NONE: ReadonlySet<HappyAgentAutomatonId> = new Set();
const STOP_ERRORS_NONE: ReadonlyMap<HappyAgentAutomatonId, UserError> = new Map();

/** A map with `id` set to `value`, or left out when `value` is undefined. */
function mapWith<Value>(
    map: ReadonlyMap<HappyAgentAutomatonId, Value>,
    id: HappyAgentAutomatonId,
    value: Value | undefined,
): ReadonlyMap<HappyAgentAutomatonId, Value> {
    if (value === undefined && !map.has(id)) return map;
    const next = new Map(map);
    if (value === undefined) next.delete(id);
    else next.set(id, value);
    return next;
}

/**
 * Where an automaton's chat is opened: its root agent's own conversation. On
 * Happy Cloud the connection names an agent's group by the bot or task that
 * owns its root agent, or by that root agent while none does
 * (`happyAgentConnection/workspaceless.ts`); no bot or task owns an
 * automaton's, so its group, and every subtask's in its tree, is its root
 * agent's own id.
 */
export function happyAgentAutomatonLocation(
    automaton: HappyAgentAutomaton,
): HappyAgentSessionLocation {
    return {
        sessionId: automaton.agentId as HappyAgentSessionLocation["sessionId"],
        groupId: automaton.agentId as HappyAgentSessionLocation["groupId"],
    };
}
const noop = () => undefined;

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
 * answered by reading that automaton again by id. One that read, or the
 * list, no longer holds is hidden from the reader, and stays in `hidden`
 * until it is shown again.
 */
export function automataListStoreCreate(deps: {
    readonly api: HappyAgentAutomataApi;
    readonly sync: HappyAgentSync;
    /** Told when one held here is hidden from the reader, to let go of what else it shows. */
    readonly hidden?: (automatonId: HappyAgentAutomatonId) => void;
    /** Told when the server has taken a stop, to read again what it changed. */
    readonly stopped?: (automatonId: HappyAgentAutomatonId) => void;
}): HappyAgentAutomataStore & {
    /**
     * Reads one again after another of its routes answered `404`, which says
     * it may be hidden from the reader now, or only that what was asked for is gone.
     */
    automatonVerify(automatonId: HappyAgentAutomatonId): void;
    [Symbol.dispose](): void;
} {
    const { api, sync } = deps;
    const listeners = new Set<() => void>();
    let snapshot: HappyAgentAutomataSnapshot = {
        availability: "unknown",
        automata: AUTOMATA_NONE,
        loading: true,
        error: null,
        chatsClosed: CHATS_CLOSED_NONE,
        modelsPending: MODELS_PENDING_NONE,
        modelErrors: MODEL_ERRORS_NONE,
        settings: null,
        repliesAwaited: REPLIES_AWAITED_NONE,
        hidden: HIDDEN_NONE,
        stopping: STOPPING_NONE,
        stopErrors: STOP_ERRORS_NONE,
    };
    /** The model last picked for each automaton, until it is sent. */
    const modelsWanted = new Map<HappyAgentAutomatonId, HappyAgentAutomatonModel>();
    /** The automata with a model change on its way; one is sent at a time. */
    const modelsSending = new Set<HappyAgentAutomatonId>();
    let following: AbortController | undefined;
    let disposed = false;
    /** Reads by id on their way, and whether another was asked for meanwhile. */
    const reading = new Map<
        HappyAgentAutomatonId,
        { again: boolean; readonly signal: AbortSignal }
    >();

    /** Lists on their way, and the ids that changed meanwhile, read again once they answer. */
    let listing = 0;
    let touched = new Set<HappyAgentAutomatonId>();

    const publish = (next: Partial<HappyAgentAutomataSnapshot>): void => {
        let merged: HappyAgentAutomataSnapshot = { ...snapshot, ...next };
        if (
            merged.availability === snapshot.availability &&
            merged.automata === snapshot.automata &&
            merged.loading === snapshot.loading &&
            merged.error === snapshot.error &&
            merged.chatsClosed === snapshot.chatsClosed &&
            merged.modelsPending === snapshot.modelsPending &&
            merged.modelErrors === snapshot.modelErrors &&
            merged.settings === snapshot.settings &&
            merged.repliesAwaited === snapshot.repliesAwaited &&
            merged.hidden === snapshot.hidden &&
            merged.stopping === snapshot.stopping &&
            merged.stopErrors === snapshot.stopErrors
        )
            return;
        // A reply awaited here is the server's to say once the automaton has changed.
        if (
            [...merged.repliesAwaited].some(
                ([id, awaited]) =>
                    merged.automata.find((automaton) => automaton.id === id)?.version !==
                    awaited.version,
            )
        )
            merged = {
                ...merged,
                repliesAwaited: new Map(
                    [...merged.repliesAwaited].filter(
                        ([id, awaited]) =>
                            merged.automata.find((automaton) => automaton.id === id)?.version ===
                            awaited.version,
                    ),
                ),
            };
        snapshot = merged;
        for (const listener of listeners) listener();
    };

    /** The automata held here that `read` leaves out, now hidden from the reader. */
    const hiddenWith = (
        gone: readonly HappyAgentAutomatonId[],
        shown: readonly HappyAgentAutomatonId[],
    ): ReadonlySet<HappyAgentAutomatonId> => {
        if (
            !gone.some((id) => !snapshot.hidden.has(id)) &&
            !shown.some((id) => snapshot.hidden.has(id))
        )
            return snapshot.hidden;
        const next = new Set(snapshot.hidden);
        for (const id of gone) next.add(id);
        for (const id of shown) next.delete(id);
        return next;
    };

    /** Lets go of what is held about automata hidden from the reader. */
    const hiddenTell = (gone: readonly HappyAgentAutomatonId[]): void => {
        for (const id of gone) deps.hidden?.(id);
    };

    /**
     * One automaton as the server answered: it changes in place, arrives last,
     * or leaves, hidden from the reader.
     */
    const adopt = (id: HappyAgentAutomatonId, automaton: HappyAgentAutomaton | null): void => {
        if (listing > 0) touched.add(id);
        const index = snapshot.automata.findIndex((entry) => entry.id === id);
        if (automaton === null) {
            if (index < 0) return;
            publish({
                automata: snapshot.automata.filter((entry) => entry.id !== id),
                hidden: hiddenWith([id], []),
                settings: snapshot.settings?.automatonId === id ? null : snapshot.settings,
            });
            hiddenTell([id]);
            return;
        }
        const held = snapshot.automata[index];
        if (held?.version === automaton.version) return;
        publish({
            automata:
                index < 0
                    ? [...snapshot.automata, automaton]
                    : snapshot.automata.map((entry) => (entry.id === id ? automaton : entry)),
            hidden: hiddenWith([], [id]),
        });
    };

    const readOne = (id: HappyAgentAutomatonId, signal: AbortSignal): void => {
        const held = reading.get(id);
        // One cut short by its last follower leaving answers nobody; it is read anew.
        if (held && !held.signal.aborted) {
            held.again = true;
            return;
        }
        const entry = { again: false, signal };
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
                if (reading.get(id) !== entry) return;
                reading.delete(id);
                if (entry.again && !signal.aborted) readOne(id, signal);
            });
    };

    const listRead = async (signal: AbortSignal): Promise<void> => {
        listing += 1;
        try {
            await listTake(signal);
        } finally {
            listing -= 1;
            // What changed while the list was read is read again, over it.
            if (listing === 0 && following) {
                const again = touched;
                touched = new Set();
                for (const id of again) readOne(id, following.signal);
            }
        }
    };

    const listTake = async (signal: AbortSignal): Promise<void> => {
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
        // Archived ones stay listed, so one the list leaves out is hidden from the reader.
        const listed = new Set(automata.map((automaton) => automaton.id));
        const gone = snapshot.automata.flatMap((automaton) =>
            listed.has(automaton.id) ? [] : [automaton.id],
        );
        publish({
            availability: "available",
            automata: automataKept(snapshot.automata, automata),
            loading: false,
            error: null,
            hidden: hiddenWith(gone, [...listed]),
            settings:
                snapshot.settings && gone.includes(snapshot.settings.automatonId)
                    ? null
                    : snapshot.settings,
        });
        hiddenTell(gone);
    };

    /** Reads one again while the list is followed; unfollowed, the next follow reads them all. */
    const verify = (id: HappyAgentAutomatonId): void => {
        if (!disposed && following) readOne(id, following.signal);
    };

    /**
     * Sends the model last picked for an automaton, one change at a time: each
     * is made over the version the one before it left, and only the last pick
     * says how it went.
     */
    const modelsSend = async (id: HappyAgentAutomatonId): Promise<void> => {
        if (modelsSending.has(id)) return;
        modelsSending.add(id);
        try {
            for (;;) {
                const model = modelsWanted.get(id);
                if (disposed || model === undefined) return;
                modelsWanted.delete(id);
                const automaton = snapshot.automata.find((entry) => entry.id === id);
                let error: UserError | undefined;
                if (automaton)
                    try {
                        const changed = await api.update(automaton, { model }, crypto.randomUUID());
                        if (disposed) return;
                        adopt(id, changed);
                    } catch (failed) {
                        if (disposed) return;
                        if (happyAgentAutomatonMissing(failed)) verify(id);
                        error = happyAgentUserError(failed);
                    }
                if (modelsWanted.has(id)) continue;
                publish({
                    modelsPending: mapWith(snapshot.modelsPending, id, undefined),
                    modelErrors: mapWith(snapshot.modelErrors, id, error),
                });
            }
        } finally {
            modelsSending.delete(id);
        }
    };

    const followLoop = async (signal: AbortSignal): Promise<void> => {
        await automatonFollow(sync, signal, {
            reconcile() {
                void listRead(signal).catch(noop);
            },
            event(event) {
                if (snapshot.availability === "unsupported") return;
                if (listing > 0) touched.add(event.automatonId);
                else readOne(event.automatonId, signal);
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
                touched = new Set();
            };
        },
        chatOpenUpdate(automatonId, open) {
            if (disposed || snapshot.chatsClosed.has(automatonId) !== open) return;
            const chatsClosed = new Set(snapshot.chatsClosed);
            if (open) chatsClosed.delete(automatonId);
            else chatsClosed.add(automatonId);
            publish({ chatsClosed });
        },
        modelUpdate(automatonId, model) {
            const automaton = snapshot.automata.find((entry) => entry.id === automatonId);
            if (disposed || !automaton) return;
            modelsWanted.set(automatonId, model);
            publish({
                modelsPending: mapWith(snapshot.modelsPending, automatonId, model),
                modelErrors: mapWith(snapshot.modelErrors, automatonId, undefined),
            });
            void modelsSend(automatonId);
        },
        settingsOpen(automatonId) {
            if (disposed || !snapshot.automata.some((entry) => entry.id === automatonId)) return;
            publish({
                settings: {
                    automatonId,
                    nameDraft: null,
                    instructionsDraft: null,
                    submitting: false,
                    error: null,
                },
            });
        },
        settingsNameUpdate(name) {
            const settings = snapshot.settings;
            if (!settings || settings.submitting) return;
            publish({ settings: { ...settings, nameDraft: name } });
        },
        settingsInstructionsUpdate(instructions) {
            const settings = snapshot.settings;
            if (!settings || settings.submitting) return;
            publish({ settings: { ...settings, instructionsDraft: instructions } });
        },
        settingsCancel() {
            if (snapshot.settings && !snapshot.settings.submitting) publish({ settings: null });
        },
        settingsSubmit() {
            const settings = snapshot.settings;
            const automaton = snapshot.automata.find((entry) => entry.id === settings?.automatonId);
            if (disposed || !settings || settings.submitting) return;
            if (!automaton) {
                publish({ settings: null });
                return;
            }
            const name = settings.nameDraft?.trim();
            const changes = {
                ...(name === undefined || name === "" || name === automaton.name ? {} : { name }),
                ...(settings.instructionsDraft === null ||
                settings.instructionsDraft === (automaton.instructions ?? "")
                    ? {}
                    : { instructions: settings.instructionsDraft }),
            };
            if (Object.keys(changes).length === 0) {
                publish({ settings: null });
                return;
            }
            publish({ settings: { ...settings, submitting: true, error: null } });
            const current = () =>
                !disposed && snapshot.settings?.automatonId === settings.automatonId;
            void api.update(automaton, changes, crypto.randomUUID()).then(
                (changed) => {
                    adopt(automaton.id, changed);
                    if (current()) publish({ settings: null });
                },
                (error: unknown) => {
                    if (happyAgentAutomatonMissing(error)) verify(automaton.id);
                    const held = snapshot.settings;
                    if (current() && held)
                        publish({
                            settings: {
                                ...held,
                                submitting: false,
                                error: happyAgentUserError(error),
                            },
                        });
                },
            );
        },
        automatonRename(automatonId, name) {
            const automaton = snapshot.automata.find((entry) => entry.id === automatonId);
            const trimmed = name.trim();
            if (disposed || !automaton || trimmed === "" || trimmed === automaton.name) return;
            void api.update(automaton, { name: trimmed }, crypto.randomUUID()).then(
                (changed) => adopt(automaton.id, changed),
                (error: unknown) => {
                    if (happyAgentAutomatonMissing(error)) verify(automaton.id);
                },
            );
        },
        runStop(automatonId) {
            const automaton = snapshot.automata.find((entry) => entry.id === automatonId);
            if (disposed || !automaton || snapshot.stopping.has(automatonId)) return;
            publish({
                stopping: new Set(snapshot.stopping).add(automatonId),
                stopErrors: mapWith(snapshot.stopErrors, automatonId, undefined),
            });
            const settle = (error: UserError | undefined): void => {
                if (disposed) return;
                const stopping = new Set(snapshot.stopping);
                stopping.delete(automatonId);
                publish({
                    stopping,
                    stopErrors: mapWith(snapshot.stopErrors, automatonId, error),
                });
            };
            void api.stop(automaton, crypto.randomUUID()).then(
                () => {
                    settle(undefined);
                    if (!disposed) deps.stopped?.(automatonId);
                },
                (error: unknown) => settle(happyAgentUserError(error)),
            );
        },
        replyAwait(automatonId) {
            const automaton = snapshot.automata.find((entry) => entry.id === automatonId);
            if (disposed || !automaton || automaton.replyPending) return;
            publish({
                repliesAwaited: new Map(snapshot.repliesAwaited).set(automatonId, {
                    since: Date.now(),
                    version: automaton.version,
                }),
            });
        },
        automatonVerify: verify,
        async automatonFind(automatonId, signal) {
            const held = snapshot.automata.find((automaton) => automaton.id === automatonId);
            if (held) return held;
            const automaton = await api.read(automatonId, signal);
            if (automaton && !disposed) adopt(automatonId, automaton);
            return automaton;
        },
        [Symbol.dispose]() {
            disposed = true;
            following?.abort();
            following = undefined;
            listeners.clear();
        },
    };
}
