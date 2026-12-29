import {
    HappyAgentApiError,
    type HappyAgentClient,
    type PutViewersRequest,
    type UserDeviceKind,
    type ViewerRequestTarget,
} from "happy-desktop-client";
import { happyAgentHealthCapability } from "../happyAgentConnection/happyAgentHealthCapability.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { HappyAgentTeamRoster } from "../happyAgentConnection/types.js";
import { happyAgentSurfacePeopleReaderCreate } from "../people/namedPeople.js";
import type { HappyAgentSurfacePerson } from "../people/namedPeople.js";
import {
    viewerTargetKey,
    viewerTierOf,
    viewersListAnswered,
    viewersListChanged,
    viewersListKept,
    viewersNextChangeAt,
    type HappyAgentViewerEntry,
    type HappyAgentViewerTarget,
    type HappyAgentViewerTargetKey,
    type HappyAgentViewerTier,
} from "./viewersList.js";
import { t } from "happy-desktop-i18n";

/** How often a window says again what it views; the server forgets a stream after 30 s. */
export const VIEWERS_HEARTBEAT_MS = 15_000;
/** The most targets one stream may view at once. */
const VIEWERS_TARGETS_LIMIT = 8;

/**
 * Whether the person is at this window: it is focused, visible, and was used
 * in the last five minutes. While they are not, the window views nothing.
 */
export interface HappyAgentViewersActivity {
    active(): boolean;
    subscribe(listener: () => void): () => void;
}

/** One other person who views a target now, or did. */
export interface HappyAgentViewerSnapshot {
    readonly userId: string;
    readonly name: string;
    readonly imageUrl?: string;
    readonly tier: HappyAgentViewerTier;
    readonly lastSeenAt: number;
    /** Came while the reader was already looking, so the arrival is news. */
    readonly arrived: boolean;
}

export type HappyAgentTargetViewersSnapshot =
    /** Outside team mode, or on a server without viewers: the header has no slot. */
    | { readonly status: "unavailable" }
    | {
          readonly status: "available";
          /** Here first, in the order they came, then newest first; at most 50. */
          readonly viewers: readonly HappyAgentViewerSnapshot[];
          /** The time the tiers were worked out at, for labels such as `4m`. */
          readonly now: number;
      };

/**
 * Who else views one agent session or Surface. Subscribing is what says the
 * reader is looking at it: a header subscribes while it is on screen, and
 * React tears the subscription down for a view it keeps out of sight.
 */
export interface HappyAgentTargetViewersStore {
    get(): HappyAgentTargetViewersSnapshot;
    subscribe(listener: () => void): () => void;
}

/** Everyone viewing what this connection's window views, for one Happy Agent. */
export interface HappyAgentViewers {
    target(target: HappyAgentViewerTarget): HappyAgentTargetViewersStore;
    /**
     * Starts following the connection's stream without waiting for a target to
     * be shown, so the server hears whether the person is at this window on
     * screens that view nothing, such as Home or Settings.
     */
    presenceFollow(): void;
    [Symbol.dispose](): void;
}

export interface HappyAgentViewersDeps {
    readonly client: Pick<HappyAgentClient, "putViewers" | "endpoint" | "getUsers">;
    readonly sync: HappyAgentSync;
    readonly team: () => HappyAgentTeamRoster;
    /** Absent, the reader counts as always at the window. */
    readonly activity?: HappyAgentViewersActivity;
    /**
     * The kind of device this window is, said with `active` to a server whose
     * health says `viewersPresence`. Absent, the window never says `active`.
     */
    readonly deviceKind?: UserDeviceKind;
    /**
     * This device's ID, as its environment report names it, said with `active` to a server whose
     * health says `userLocation`, which makes it the person's last active device.
     */
    readonly deviceId?: string;
    /**
     * Whether the connection still keeps what a target names, as it keeps a
     * chat it has left for going back to. The target's list then lives as long
     * as that does: out of sight it stays as it was last known, and it is
     * forgotten once this says no. Asked whenever what is on screen changes.
     * Absent, a list is forgotten when its view leaves the screen.
     */
    readonly kept?: (target: HappyAgentViewerTarget) => boolean;
    /** Hears that a target was put on screen, where nothing showed it a moment before. */
    readonly shown?: (target: HappyAgentViewerTarget) => void;
    readonly now?: () => number;
}

interface Shown {
    readonly target: HappyAgentViewerTarget;
    readonly listeners: Set<() => void>;
    /** When it was last put on screen; the newest eight are what the stream views. */
    shownAt: number;
}

const UNAVAILABLE: HappyAgentTargetViewersSnapshot = { status: "unavailable" };

/** A Happy Cloud server may answer a vault as the `surface` it was, saying which vault it is. */
function targetStated(target: ViewerRequestTarget): ViewerRequestTarget {
    return target.type === "surface" && "vaultId" in target && target.vaultId !== undefined
        ? { type: "vault", id: target.vaultId }
        : target;
}

/** An answer may echo a target of a type a newer client sent; this one names none. */
function targetKnown(target: ViewerRequestTarget): target is HappyAgentViewerTarget {
    return (
        target.type === "agent" ||
        target.type === "surface" ||
        target.type === "vault" ||
        target.type === "artifact" ||
        target.type === "channel" ||
        target.type === "space" ||
        target.type === "automaton"
    );
}

function notFound(error: unknown): boolean {
    return error instanceof HappyAgentApiError && error.status === 404;
}

/**
 * The connection's viewers. It opens nothing until a target is first shown,
 * or until `presenceFollow` is called.
 *
 * It then follows the connection's event stream for its `streamId` and for
 * `viewers.updated` frames, and says which targets are on screen with one
 * `PUT /v0/viewers/streams/:streamId` whenever that changes and every 15
 * seconds after the last answer while anything is, with at most one request
 * in flight on a stream. A new stream abandons the old stream's request. Each
 * answer replaces the lists for the targets it names, and frames change them
 * in between. Nothing is sent to a server whose health does not say
 * `viewers`. A server that answers 404 anyway has no viewers for this stream,
 * and is asked again only on the next stream.
 *
 * A server whose health also says `viewersPresence` hears whether the person
 * is at this window: while they are, every request says `active: true` with
 * the `deviceKind`, and the heartbeat keeps going even when nothing is on
 * screen; when they leave, one `{ targets: [], active: false }` says so and
 * the heartbeat stops until they are back. Other servers refuse those fields
 * and only ever hear `targets`.
 *
 * A list has the lifetime of what it is about (`kept`). While that is kept, a
 * view that leaves the screen leaves its list as it was last known, and shown
 * again it draws that in its first frame and the answer corrects it in place:
 * going back to a view never empties its header and fills it again. Until that
 * answer nobody in the list counts as arriving and frames do not change it.
 * A view whose target is not kept starts empty every time it is shown.
 */
export function happyAgentViewersCreate(deps: HappyAgentViewersDeps): HappyAgentViewers {
    const clock = deps.now ?? Date.now;
    const life = new AbortController();
    const shown = new Map<HappyAgentViewerTargetKey, Shown>();
    const stores = new Map<HappyAgentViewerTargetKey, HappyAgentTargetViewersStore>();
    const targets = new Map<HappyAgentViewerTargetKey, HappyAgentViewerTarget>();
    const lists = new Map<HappyAgentViewerTargetKey, readonly HappyAgentViewerEntry[]>();
    /**
     * The lists kept as they were when their views left the screen, which no
     * answer has confirmed since.
     */
    const unconfirmed = new Set<HappyAgentViewerTargetKey>();
    const people = new Map<string, HappyAgentSurfacePerson>();
    const peopleReader = happyAgentSurfacePeopleReaderCreate({
        client: deps.client,
        signal: life.signal,
        read(found) {
            for (const [userId, person] of found) people.set(userId, person);
            publish();
        },
    });
    let disposed = false;
    let following = false;
    let activityRelease: (() => void) | undefined;
    let streamId: string | undefined;
    /** The stream a 404 came back on; nothing more is sent on it. */
    let refusedOn: string | undefined;
    /**
     * What the server last accepted on the current stream, as `said()` put it,
     * or `undefined` when a request failed and it may or may not have applied it.
     */
    let accepted: string | undefined = "";
    /** The request in flight, which belongs to the stream it was sent on. */
    let inflight: { readonly stream: string; readonly abort: AbortController } | undefined;
    let sendAgain = false;
    let changeQueued = false;
    let heartbeat: ReturnType<typeof setTimeout> | undefined;
    let tick: ReturnType<typeof setTimeout> | undefined;
    let now = clock();
    /** Rises with every change a snapshot shows. */
    let version = 0;

    const teamMode = (): boolean => deps.team().viewerId !== undefined;
    const available = (): boolean =>
        teamMode() &&
        happyAgentHealthCapability(deps.sync.health(), "viewers") &&
        (streamId === undefined || streamId !== refusedOn);

    const active = (): boolean => deps.activity?.active() ?? true;
    /** The device kind to say `active` with, on a server that hears it. */
    const presenceKind = (): UserDeviceKind | undefined =>
        happyAgentHealthCapability(deps.sync.health(), "viewersPresence")
            ? deps.deviceKind
            : undefined;

    const wanted = (): HappyAgentViewerTarget[] => {
        if (!available() || !active()) return [];
        return [...shown.values()]
            .sort((one, other) => other.shownAt - one.shownAt)
            .slice(0, VIEWERS_TARGETS_LIMIT)
            .map((entry) => entry.target);
    };

    /** Keeps a list, reading anyone the team roster does not name. */
    const listSet = (
        key: HappyAgentViewerTargetKey,
        list: readonly HappyAgentViewerEntry[],
    ): void => {
        lists.set(key, list);
        const members = new Set(deps.team().members.map((member) => member.id));
        peopleReader.request(
            list.flatMap((entry) => (members.has(entry.userId) ? [] : [entry.userId])),
        );
    };

    const tickSchedule = (): void => {
        if (tick !== undefined) clearTimeout(tick);
        tick = undefined;
        if (disposed) return;
        const at = viewersNextChangeAt(lists.values(), now);
        if (at === undefined) return;
        tick = setTimeout(
            () => {
                tick = undefined;
                publish();
            },
            Math.max(0, at - clock()),
        );
    };

    function publish(): void {
        if (disposed) return;
        now = clock();
        version += 1;
        tickSchedule();
        for (const entry of shown.values()) for (const listener of entry.listeners) listener();
    }

    const heartbeatSchedule = (): void => {
        if (heartbeat !== undefined) clearTimeout(heartbeat);
        heartbeat = setTimeout(() => {
            heartbeat = undefined;
            void send(true);
        }, VIEWERS_HEARTBEAT_MS);
    };

    /**
     * Settles the lists of the views out of sight: one whose target is still
     * kept stays as it was last known, unconfirmed from here on, and the rest
     * are forgotten, so their views start empty when shown again.
     */
    const hiddenSettle = (): void => {
        let changed = false;
        for (const [key, list] of lists) {
            if (shown.has(key)) continue;
            const target = targets.get(key);
            if (target === undefined || deps.kept?.(target) !== true) {
                lists.delete(key);
                unconfirmed.delete(key);
                changed = true;
                continue;
            }
            if (unconfirmed.has(key)) continue;
            unconfirmed.add(key);
            const kept = viewersListKept(list);
            if (kept === list) continue;
            lists.set(key, kept);
            changed = true;
        }
        if (!changed) return;
        version += 1;
        tickSchedule();
    };

    /**
     * One navigation hides one view and shows the next in the same task, so the
     * change is sent once, after both. A view hidden and shown again in that
     * task keeps its list as the server confirmed it, and the others never see
     * the reader leave.
     */
    const changeSend = (): void => {
        if (changeQueued) return;
        changeQueued = true;
        queueMicrotask(() => {
            changeQueued = false;
            if (disposed) return;
            hiddenSettle();
            void send(false);
        });
    };

    /**
     * Drops the old stream's request, heartbeat, and lists: who was here came
     * from its frames, which a new stream does not replay.
     */
    const streamEnd = (): void => {
        inflight?.abort.abort();
        inflight = undefined;
        sendAgain = false;
        accepted = "";
        if (heartbeat !== undefined) clearTimeout(heartbeat);
        heartbeat = undefined;
        lists.clear();
        unconfirmed.clear();
    };

    /**
     * What a request says now, as one string: the targets' keys, led by
     * `active` while the person is here on a server that hears it. Saying
     * nothing, and away, are both the empty string a new stream starts from.
     */
    const said = (targets: readonly HappyAgentViewerTarget[]): string => {
        const keys = targets.map(viewerTargetKey).join(" ");
        return presenceKind() !== undefined && active() ? `active ${keys}` : keys;
    };

    const requestOf = (targets: HappyAgentViewerTarget[]): PutViewersRequest => {
        const deviceKind = presenceKind();
        // A channel, a Space or an automaton goes as a target of a type the protocol package does not name yet.
        const sent = targets as PutViewersRequest["targets"];
        if (deviceKind === undefined) return { targets: sent };
        return active()
            ? {
                  targets: sent,
                  active: true,
                  deviceKind,
                  ...(deps.deviceId !== undefined &&
                  happyAgentHealthCapability(deps.sync.health(), "userLocation")
                      ? { deviceId: deps.deviceId }
                      : {}),
              }
            : { targets: sent, active: false };
    };

    const sent = (): void => {
        if (said(wanted()) !== "" || accepted !== "") heartbeatSchedule();
        else if (heartbeat !== undefined) clearTimeout(heartbeat);
        if (sendAgain) {
            sendAgain = false;
            void send(false);
        }
    };

    async function send(renew: boolean): Promise<void> {
        if (disposed || streamId === undefined || !available()) return;
        if (inflight !== undefined) {
            sendAgain = true;
            return;
        }
        const targets = wanted();
        const saying = said(targets);
        if (saying === accepted && (!renew || saying === "")) return;
        const request = { stream: streamId, abort: new AbortController() };
        inflight = request;
        let answer;
        try {
            answer = await deps.client.putViewers(request.stream, requestOf(targets), {
                signal: AbortSignal.any([life.signal, request.abort.signal]),
            });
        } catch (error) {
            if (inflight !== request) return;
            inflight = undefined;
            accepted = undefined;
            if (notFound(error)) {
                refusedOn = request.stream;
                lists.clear();
                unconfirmed.clear();
                publish();
                return;
            }
            sent();
            return;
        }
        if (inflight !== request) return;
        inflight = undefined;
        accepted = saying;
        let changed = false;
        for (const { target: answered, viewers } of answer.targets) {
            const target = targetStated(answered);
            if (!targetKnown(target)) continue;
            const key = viewerTargetKey(target);
            if (!shown.has(key)) continue;
            const previous = lists.get(key);
            // A list kept from before its view left the screen is corrected
            // in place, and nobody who came meanwhile counts as arriving.
            const watching = previous !== undefined && !unconfirmed.delete(key);
            const next = viewersListAnswered(previous, viewers, watching);
            if (next === previous) continue;
            listSet(key, next);
            changed = true;
        }
        if (changed) publish();
        sent();
    }

    const follow = (): void => {
        if (following || disposed) return;
        following = true;
        activityRelease = deps.activity?.subscribe(() => void send(false));
        void (async () => {
            for await (const input of deps.sync.follow({
                signal: life.signal,
                events: [],
                viewers: true,
            })) {
                if (input.kind === "bootstrap" || input.kind === "reconcile") {
                    // Team mode is known from the bootstrap onwards.
                    publish();
                    void send(false);
                    continue;
                }
                if (input.kind !== "update") continue;
                const update = input.update;
                if (update.kind === "connected") {
                    if (update.streamId === streamId) continue;
                    // A new stream views nothing yet, and may reach a server
                    // that has viewers where the last one did not.
                    streamEnd();
                    streamId = update.streamId;
                    publish();
                    void send(false);
                    continue;
                }
                if (update.kind === "disconnected") {
                    // The server ends a closed stream's viewing at once.
                    streamEnd();
                    streamId = undefined;
                    publish();
                    continue;
                }
                if (update.kind !== "viewers") continue;
                const target = targetStated(update.frame.target);
                if (!targetKnown(target)) continue;
                const key = viewerTargetKey(target);
                const previous = lists.get(key);
                // Before this stream's answer there is nothing to change; the
                // answer itself will name them.
                if (previous === undefined || unconfirmed.has(key)) continue;
                const next = viewersListChanged(previous, update.frame.viewer);
                if (next === previous) continue;
                listSet(key, next);
                publish();
            }
        })().catch(() => undefined);
    };

    const personOf = (userId: string): { name: string; imageUrl?: string } => {
        const member = deps.team().members.find((entry) => entry.id === userId);
        if (member !== undefined)
            return member.imageUrl === undefined
                ? { name: member.name }
                : { name: member.name, imageUrl: member.imageUrl };
        const person = people.get(userId);
        return {
            name: person?.name ?? t().desktop.artifactLabels.someone,
            ...(person?.photo ? { imageUrl: person.photo.url } : {}),
        };
    };

    const storeOf = (target: HappyAgentViewerTarget): HappyAgentTargetViewersStore => {
        const key = viewerTargetKey(target);
        let snapshot: HappyAgentTargetViewersSnapshot = UNAVAILABLE;
        let snapshotVersion = -1;
        return {
            get() {
                if (snapshotVersion === version) return snapshot;
                snapshotVersion = version;
                if (!available()) {
                    snapshot = UNAVAILABLE;
                    return snapshot;
                }
                const at = now;
                snapshot = {
                    status: "available",
                    now: at,
                    viewers: (lists.get(key) ?? []).map((entry) => ({
                        userId: entry.userId,
                        ...personOf(entry.userId),
                        tier: viewerTierOf(entry, at),
                        lastSeenAt: entry.lastSeenAt,
                        arrived: entry.arrived,
                    })),
                };
                return snapshot;
            },
            subscribe(listener) {
                if (disposed) return () => undefined;
                let entry = shown.get(key);
                const first = entry === undefined;
                if (entry === undefined) {
                    entry = { target, listeners: new Set(), shownAt: clock() };
                    shown.set(key, entry);
                }
                entry.listeners.add(listener);
                follow();
                if (first) {
                    changeSend();
                    deps.shown?.(target);
                }
                let released = false;
                return () => {
                    if (released) return;
                    released = true;
                    const current = shown.get(key);
                    current?.listeners.delete(listener);
                    if (current === undefined || current.listeners.size > 0) return;
                    // Looked at again later, it starts from what the server
                    // says then, or is corrected by it, without treating
                    // everyone there as arriving.
                    shown.delete(key);
                    changeSend();
                };
            },
        };
    };

    return {
        target(target) {
            const key = viewerTargetKey(target);
            let store = stores.get(key);
            if (store === undefined) {
                store = storeOf(target);
                stores.set(key, store);
                targets.set(key, target);
            }
            return store;
        },
        presenceFollow: () => follow(),
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            life.abort();
            activityRelease?.();
            streamEnd();
            if (tick !== undefined) clearTimeout(tick);
            shown.clear();
            lists.clear();
            unconfirmed.clear();
        },
    };
}
