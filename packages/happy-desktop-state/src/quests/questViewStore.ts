import { t } from "happy-desktop-i18n";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { deepEqual, happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { UserError } from "../types.js";
import type { QuestAccess } from "./questAccess.js";
import {
    questChangeWrite,
    questRefusal,
    questTriesLate,
    questUnconfirmed,
    questWriteDoubted,
    type QuestEdits,
    type QuestTries,
    type QuestWriteFailure,
} from "./questEdits.js";
import { questWriteLateWatch } from "./questSameWrite.js";
import { questFollowCreate, questSubscribers } from "./questFollow.js";
import { questViewRead, questWireOf } from "./questNodeRead.js";
import type {
    QuestFieldView,
    QuestKindView,
    QuestNodeKind,
    QuestStatusView,
    QuestView,
} from "./questNodeTypes.js";

/** What one layer says about a field; what it leaves out comes from the layer below. */
export type QuestFieldPatch = Partial<
    Pick<QuestFieldView, "label" | "enabled" | "order" | "places" | "component" | "options">
>;
export type QuestStatusPatch = Partial<
    Pick<QuestStatusView, "label" | "enabled" | "order" | "category" | "tone">
>;

/** Which entries this layer sets itself, by kind. */
export interface QuestOwnView {
    readonly fields: ReadonlySet<string>;
    readonly statuses: ReadonlySet<string>;
    /**
     * Statuses this layer made, which nothing below it has. Taking its word on
     * one back only turns it off: what still holds it is shown by it.
     */
    readonly statusesAdded: ReadonlySet<string>;
}

export interface QuestViewSnapshot {
    readonly loading: boolean;
    readonly gone: boolean;
    readonly error: UserError | null;
    /** What this layer and those below it make, what is turned off included. */
    readonly view: QuestView | null;
    readonly own: Readonly<Record<QuestNodeKind, QuestOwnView>>;
    /** The handbook page that says how the team's quests work; the team's layer alone has one. */
    readonly workflowItemId: string | null;
    /** Why the last change was undone, or that nobody knows whether one was made. */
    readonly failure: QuestWriteFailure | null;
}

/** One layer of how quests are shown: the team's, a quest's or a mission's. */
export interface QuestViewStore {
    get(): QuestViewSnapshot;
    subscribe(listener: () => void): () => void;
    viewRetry(): void;
    /** `null` takes this layer's own word on it back. */
    fieldPatch(kind: QuestNodeKind, predicate: string, patch: QuestFieldPatch | null): void;
    statusPatch(kind: QuestNodeKind, statusId: string, patch: QuestStatusPatch | null): void;
    /** Shows one more memory predicate as a field, last. */
    fieldAdd(kind: QuestNodeKind, field: Omit<QuestFieldView, "order" | "enabled">): void;
    statusAdd(
        kind: QuestNodeKind,
        status: Pick<QuestStatusView, "label" | "category" | "tone">,
    ): void;
    fieldMove(kind: QuestNodeKind, predicate: string, after: string | null): void;
    statusMove(kind: QuestNodeKind, statusId: string, after: string | null): void;
    /** Takes every word of this layer back. */
    viewReset(): void;
    workflowItemUpdate(itemId: string | null): void;
    /** Sends what could not be confirmed again, in the order it was made. */
    failureRetry(): void;
    failureDismiss(): void;
    [Symbol.dispose](): void;
}

type KindPatch<P> = Partial<Record<QuestNodeKind, Readonly<Record<string, P | null>>>>;
interface ViewPatch {
    readonly fields?: KindPatch<QuestFieldPatch>;
    readonly statuses?: KindPatch<QuestStatusPatch>;
}
interface Change {
    readonly patch?: ViewPatch;
    readonly workflowItemId?: string | null;
    /** An entry no layer had, as it will read until the server answers. */
    readonly added?: {
        readonly kind: QuestNodeKind;
        readonly field?: QuestFieldView;
        readonly status?: QuestStatusView;
    };
}
/** A change on its way or waiting for its turn, or one nobody knows the outcome of. */
interface Sending {
    readonly change: Change;
    /** Its one request, made as its turn first came. */
    send?: () => Promise<unknown>;
    readonly tries: QuestTries;
    /** The server was read since it was set aside, so what that has is shown. */
    read?: true;
}
interface Held {
    readonly view: QuestView;
    readonly own: QuestViewSnapshot["own"];
    readonly workflowItemId: string | null;
}

const KINDS: readonly QuestNodeKind[] = ["quest", "mission", "task"];
const OWN_NONE: QuestOwnView = {
    fields: new Set(),
    statuses: new Set(),
    statusesAdded: new Set(),
};
const OWN: QuestViewSnapshot["own"] = { quest: OWN_NONE, mission: OWN_NONE, task: OWN_NONE };
/** The room between two orders, so one moved takes a place without touching the others. */
const ORDER_STEP = 10;

function ownRead(value: unknown, added: unknown): QuestViewSnapshot["own"] {
    const wire = questWireOf(value);
    const keys = (part: "fields" | "statuses", kind: QuestNodeKind) =>
        new Set(Object.keys(questWireOf(questWireOf(wire?.[part])?.[kind]) ?? {}));
    const made = (kind: QuestNodeKind): ReadonlySet<string> => {
        const ids = questWireOf(added)?.[kind];
        return new Set(
            Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : [],
        );
    };
    const kind = (name: QuestNodeKind): QuestOwnView => ({
        fields: keys("fields", name),
        statuses: keys("statuses", name),
        statusesAdded: made(name),
    });
    return { quest: kind("quest"), mission: kind("mission"), task: kind("task") };
}

function entriesPatched<T extends P & { readonly order: number }, P>(
    entries: readonly T[],
    keyOf: (entry: T) => string,
    patch: Readonly<Record<string, Partial<P> | null>> | undefined,
    added: T | undefined,
): readonly T[] {
    if (!patch) return entries;
    const patched = entries.map((entry): T => ({ ...entry, ...patch[keyOf(entry)] }));
    if (added && !entries.some((entry) => keyOf(entry) === keyOf(added))) patched.push(added);
    return patched.sort((left, right) => left.order - right.order);
}

function keysPatched(
    held: ReadonlySet<string>,
    patch: Readonly<Record<string, unknown>> | undefined,
    kept?: ReadonlySet<string>,
): ReadonlySet<string> {
    if (!patch) return held;
    const next = new Set(held);
    for (const [key, value] of Object.entries(patch))
        if (value !== null) next.add(key);
        else if (!kept?.has(key)) next.delete(key);
    return next;
}

/** Taking back a status the layer made turns it off, as the server does. */
function statusesPatch(
    held: Held,
    patch: Change["patch"],
    kind: QuestNodeKind,
): Readonly<Record<string, QuestStatusPatch | null>> | undefined {
    const statuses = patch?.statuses?.[kind];
    return (
        statuses &&
        Object.fromEntries(
            Object.entries(statuses).map(([id, one]) => [
                id,
                one === null && held.own[kind].statusesAdded.has(id) ? { enabled: false } : one,
            ]),
        )
    );
}

/** What a layer reads as once `change` is made. */
function viewChanged(held: Held, change: Change): Held {
    const { patch, added } = change;
    const kind = (name: QuestNodeKind): QuestKindView => ({
        fields: entriesPatched<QuestFieldView, QuestFieldPatch>(
            held.view[name].fields,
            (field) => field.predicate,
            patch?.fields?.[name],
            added?.kind === name ? added.field : undefined,
        ),
        statuses: entriesPatched<QuestStatusView, QuestStatusPatch>(
            held.view[name].statuses,
            (status) => status.id,
            statusesPatch(held, patch, name),
            added?.kind === name ? added.status : undefined,
        ),
    });
    const own = (name: QuestNodeKind): QuestOwnView => ({
        fields: keysPatched(held.own[name].fields, patch?.fields?.[name]),
        statuses: keysPatched(
            held.own[name].statuses,
            patch?.statuses?.[name],
            held.own[name].statusesAdded,
        ),
        statusesAdded:
            added?.kind === name && added.status
                ? new Set(held.own[name].statusesAdded).add(added.status.id)
                : held.own[name].statusesAdded,
    });
    return {
        view: { quest: kind("quest"), mission: kind("mission"), task: kind("task") },
        own: { quest: own("quest"), mission: own("mission"), task: own("task") },
        workflowItemId:
            change.workflowItemId === undefined ? held.workflowItemId : change.workflowItemId,
    };
}

/** What a change writes, by entry: the names of its parts, or null for all there is. */
function changeParts({
    patch,
    workflowItemId,
}: Change): ReadonlyMap<string, readonly string[] | null> {
    const parts = new Map<string, readonly string[] | null>();
    if (workflowItemId !== undefined) parts.set("workflow", null);
    for (const [part, kinds] of Object.entries(patch ?? {}))
        for (const [kind, entries] of Object.entries(kinds ?? {}))
            for (const [key, entry] of Object.entries(entries ?? {}))
                parts.set(`${part}/${kind}/${key}`, entry === null ? null : Object.keys(entry));
    return parts;
}

const changesMeet = (one: Change, other: Change): boolean => {
    const parts = changeParts(other);
    return [...changeParts(one).keys()].some((key) => parts.has(key));
};

/** Whether nothing of `older` is left once `newer` is made after it. */
const changeCovers = (newer: Change, older: Change): boolean => {
    const parts = changeParts(newer);
    return [...changeParts(older)].every(([key, names]) => {
        const over = parts.get(key);
        return over === null || (names !== null && names.every((name) => over?.includes(name)));
    });
};

/** The orders that put `key` after `after`, for those that change. */
function orderPatch<T extends { readonly order: number }>(
    entries: readonly T[],
    keyOf: (entry: T) => string,
    key: string,
    after: string | null,
): Readonly<Record<string, { readonly order: number }>> {
    const moved = entries.find((entry) => keyOf(entry) === key);
    if (!moved || key === after) return {};
    const rest = entries.filter((entry) => entry !== moved);
    const at = after === null ? 0 : rest.findIndex((entry) => keyOf(entry) === after) + 1;
    const next = [...rest.slice(0, at), moved, ...rest.slice(at)];
    if (next.every((entry, index) => entry === entries[index])) return {};
    const before = next[at - 1]?.order;
    const behind = next[at + 1]?.order;
    if (behind === undefined) return { [key]: { order: (before ?? 0) + ORDER_STEP } };
    if (before === undefined) return { [key]: { order: behind - ORDER_STEP } };
    const between = Math.floor((before + behind) / 2);
    if (between > before && between < behind) return { [key]: { order: between } };
    return Object.fromEntries(
        next.flatMap((entry, index) => {
            const order = (index + 1) * ORDER_STEP;
            return entry.order === order ? [] : [[keyOf(entry), { order }]];
        }),
    );
}

/** An ID for a new status: its label in plain letters where it has any. */
function statusIdOf(label: string, taken: ReadonlySet<string>, idCreate: () => string): string {
    const plain = label
        .normalize("NFKD")
        .toLowerCase()
        .replace(/[^a-z0-9]+/gu, "_")
        .replace(/^_+|_+$/gu, "")
        .slice(0, 40);
    if (plain !== "" && !taken.has(plain)) return plain;
    return `${plain === "" ? "status" : plain}_${idCreate()
        .replace(/[^a-z0-9]/gu, "")
        .slice(-6)}`;
}

export function questViewStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly edits: QuestEdits;
    readonly access: QuestAccess;
    readonly idCreate: () => string;
    /** The quest or mission whose layer it is; the team's own when absent. */
    readonly nodeId?: string;
}): QuestViewStore {
    const nodePath = (): string =>
        `v0/quest-nodes/${encodeURIComponent(deps.edits.idOf(deps.nodeId ?? ""))}`;
    const readPath = (): string => (deps.nodeId === undefined ? "v0/quest-settings" : nodePath());
    /** Holds the writes on their way; another one once the reader lost what they are about. */
    let writes = new AbortController();
    let held: Held | null = null;
    let queue: readonly Sending[] = [];
    /** Those whose tries ran out in doubt, and what needs them, oldest first. */
    let doubted: readonly Sending[] = [];
    let refusal: UserError | null = null;
    let sending = false;
    let clock = 0;
    let snapshot: QuestViewSnapshot = {
        loading: true,
        gone: false,
        error: null,
        view: null,
        own: OWN,
        workflowItemId: null,
        failure: null,
    };
    /** Those too old to be sent again, with what was only to go after them. */
    const lateNow = (): readonly Sending[] =>
        doubted.reduce<readonly Sending[]>(
            (late, one) =>
                questTriesLate(one.tries) ||
                (!one.send && late.some(({ change }) => changesMeet(change, one.change)))
                    ? [...late, one]
                    : late,
            [],
        );
    const shown = (): Held | null =>
        held &&
        [...doubted.filter((one) => !one.read), ...queue].reduce(
            (now, { change }) => viewChanged(now, change),
            held,
        );
    const failureNow = (): QuestWriteFailure | null =>
        refusal
            ? { error: refusal }
            : doubted.length > 0
              ? {
                    error: questUnconfirmed(),
                    unconfirmed: { retry: lateNow().length === 0 },
                }
              : null;
    const publish = (next: Partial<QuestViewSnapshot> = {}): void => {
        const now = shown();
        const merged = { ...snapshot, ...next, ...now, failure: failureNow() };
        if (deepEqual(merged, snapshot)) return;
        snapshot = merged;
        subscribers.notify();
    };
    const answerRead = (answer: unknown): Held | undefined => {
        const wire = questWireOf(answer);
        const view = questViewRead(wire?.view);
        return (
            view && {
                view,
                own: ownRead(wire?.ownView, wire?.ownStatusesAdded),
                workflowItemId:
                    typeof wire?.workflowItemId === "string" ? wire.workflowItemId : null,
            }
        );
    };
    const questId = (): string | null =>
        deps.nodeId === undefined ? null : deps.access.questOf(deps.nodeId);
    const forget = (gone: boolean): void => {
        held = null;
        queue = [];
        doubted = [];
        refusal = null;
        if (gone) {
            writes.abort();
            writes = new AbortController();
        }
        clock += 1;
        snapshot = {
            loading: !gone,
            gone,
            error: null,
            view: null,
            own: OWN,
            workflowItemId: null,
            failure: null,
        };
        subscribers.notify();
    };
    const follow = questFollowCreate({
        sync: deps.sync,
        // A layer below changing changes what this one makes.
        concerns: (hint) => hint.parts === null || hint.parts.has("view"),
        async read(signal) {
            const at = clock;
            const mark = deps.access.mark();
            const quest = questId();
            try {
                const answer = await deps.request("GET", readPath(), undefined, undefined, signal);
                if (signal.aborted) return "done";
                const read = answerRead(
                    deps.nodeId === undefined ? answer : questWireOf(answer)?.node,
                );
                if (!read) throw new UserError(t().quests.unreadable);
                if (quest !== null && !deps.access.adopts(quest, mark)) return "done";
                if (clock !== at) {
                    follow.readSoon();
                    return "done";
                }
                held = read;
                doubtedJudge(read);
                publish({ loading: false, gone: false, error: null });
                pump();
                return "done";
            } catch (error) {
                if (signal.aborted) return "done";
                if (error instanceof HappyCloudRequestRefusal && error.status === 404) {
                    forget(true);
                    if (quest !== null) deps.access.check(quest);
                    return "done";
                }
                publish({ loading: false, error: happyAgentUserError(error) });
                return "retry";
            }
        },
    });
    const subscribers = questSubscribers(follow, deps.access);
    const holdStop = deps.access.hold({
        questId,
        ...(deps.nodeId === undefined
            ? {}
            : ((nodeId) => ({ nodeId: () => deps.edits.idOf(nodeId) }))(deps.nodeId)),
        followed: subscribers.active,
        // The team's own settings are no quest's.
        forget: (gone) => {
            if (deps.nodeId !== undefined) forget(gone);
        },
    });

    /** The very same request each time, whatever the node is called by then. */
    const sendOf = (change: Change, signal: AbortSignal): (() => Promise<unknown>) => {
        const path = deps.nodeId === undefined ? "v0/quest-settings" : `${nodePath()}/view`;
        const body = {
            ...(change.patch === undefined ? {} : { view: change.patch }),
            ...(change.workflowItemId === undefined
                ? {}
                : { workflowItemId: change.workflowItemId }),
            mutationId: deps.idCreate(),
        };
        return () => deps.request("PATCH", path, body, undefined, signal);
    };
    /**
     * Sets one aside that nobody knows the outcome of, until the server is read.
     * The queue goes on, but for what changes a part of the same: that would be
     * undone if the first went after it, which one too old never does.
     */
    const setAside = (own: Sending): void => {
        // What a read asked for before this says is not of it.
        clock += 1;
        if (!queue.some(({ change }) => changeCovers(change, own.change))) {
            const aside = [own];
            const late = questTriesLate(own.tries);
            for (const later of queue)
                if (!late && aside.some(({ change }) => changesMeet(change, later.change)))
                    aside.push(later);
            queue = queue.filter((later) => !aside.includes(later));
            doubted = [...doubted, ...aside];
            if (own.tries.first && !late)
                questWriteLateWatch(own.tries.first, writes.signal, () => publish());
        }
        follow.readNow();
    };
    /** Puts these of the ones set aside before all that was not sent yet. */
    const takeUp = (again: readonly Sending[]): void => {
        const at = sending ? 1 : 0;
        queue = [...queue.slice(0, at), ...again, ...queue.slice(at)];
        doubted = doubted.filter((one) => !again.includes(one));
        for (const one of again) delete one.read;
    };
    /** What the server has already was made, whatever became of the answer; the rest shows as it has it. */
    const doubtedJudge = (now: Held): void => {
        const left = doubted.filter(({ change }) => !deepEqual(viewChanged(now, change), now));
        if (left.length < doubted.length) {
            // What only waited for one of those goes now.
            const free: Sending[] = [];
            for (const one of left)
                if (
                    !one.send &&
                    !left.some(
                        (other) =>
                            left.indexOf(other) < left.indexOf(one) &&
                            !free.includes(other) &&
                            changesMeet(other.change, one.change),
                    )
                )
                    free.push(one);
            doubted = left;
            takeUp(free);
        }
        for (const one of doubted) one.read = true;
    };

    /** Changes go one at a time, in order: each layer entry is merged, never replaced whole. */
    const pump = (): void => {
        const own = queue[0];
        if (sending || !own || writes.signal.aborted) return;
        sending = true;
        const { signal } = writes;
        const { change } = own;
        void questChangeWrite(signal, (own.send ??= sendOf(change, signal)), own.tries)
            .then(
                (answer) => {
                    if (signal.aborted || !held || queue[0] !== own) return;
                    clock += 1;
                    const read = answerRead(answer);
                    held = read
                        ? {
                              ...read,
                              workflowItemId:
                                  deps.nodeId === undefined ? read.workflowItemId : null,
                          }
                        : viewChanged(held, change);
                    queue = queue.slice(1);
                    publish();
                    follow.readSoon();
                },
                (error: unknown) => {
                    // Let go of meanwhile: it was a change of what is not shown any more.
                    if (signal.aborted || queue[0] !== own) return;
                    queue = queue.slice(1);
                    if (questWriteDoubted(error)) setAside(own);
                    else refusal = questRefusal(error);
                    publish();
                },
            )
            .finally(() => {
                sending = false;
                pump();
            });
    };
    const changeAdd = (change: Change): void => {
        if (!held) return;
        doubted = doubted.filter((one) => !changeCovers(change, one.change));
        // One it changes a part of goes first, as it was made first, unless it never goes again.
        const before: Sending[] = [];
        const late = lateNow();
        for (const one of [...doubted].reverse())
            if (
                !late.includes(one) &&
                [change, ...before.map((other) => other.change)].some((other) =>
                    changesMeet(one.change, other),
                )
            )
                before.unshift(one);
        takeUp(before);
        queue = [...queue, { change, tries: {} }];
        refusal = null;
        publish();
        pump();
    };
    const fieldsChange = (
        kind: QuestNodeKind,
        fields: Readonly<Record<string, QuestFieldPatch | null>>,
    ): void => {
        if (Object.keys(fields).length > 0) changeAdd({ patch: { fields: { [kind]: fields } } });
    };
    const statusesChange = (
        kind: QuestNodeKind,
        statuses: Readonly<Record<string, QuestStatusPatch | null>>,
    ): void => {
        if (Object.keys(statuses).length > 0)
            changeAdd({ patch: { statuses: { [kind]: statuses } } });
    };
    const orderLast = (entries: readonly { readonly order: number }[]): number =>
        (entries.at(-1)?.order ?? 0) + ORDER_STEP;

    return {
        get: () => snapshot,
        subscribe: subscribers.subscribe,
        viewRetry() {
            publish({ loading: held === null, error: null });
            follow.readNow();
        },
        fieldPatch: (kind, predicate, patch) => fieldsChange(kind, { [predicate]: patch }),
        statusPatch: (kind, statusId, patch) => statusesChange(kind, { [statusId]: patch }),
        fieldAdd(kind, field) {
            const now = shown();
            if (!now) return;
            const { valueType: _valueType, many: _many, predicate, ...patch } = field;
            const order = orderLast(now.view[kind].fields);
            changeAdd({
                patch: {
                    fields: { [kind]: { [predicate]: { ...patch, enabled: true, order } } },
                },
                added: { kind, field: { ...field, enabled: true, order } },
            });
        },
        statusAdd(kind, status) {
            const now = shown();
            if (!now) return;
            const taken = new Set(now.view[kind].statuses.map((one) => one.id));
            const id = statusIdOf(status.label, taken, deps.idCreate);
            const order = orderLast(now.view[kind].statuses);
            changeAdd({
                patch: { statuses: { [kind]: { [id]: { ...status, enabled: true, order } } } },
                added: { kind, status: { id, ...status, enabled: true, order } },
            });
        },
        fieldMove(kind, predicate, after) {
            const now = shown();
            if (now)
                fieldsChange(
                    kind,
                    orderPatch(now.view[kind].fields, (field) => field.predicate, predicate, after),
                );
        },
        statusMove(kind, statusId, after) {
            const now = shown();
            if (now)
                statusesChange(
                    kind,
                    orderPatch(now.view[kind].statuses, (status) => status.id, statusId, after),
                );
        },
        viewReset() {
            const now = shown();
            if (!now) return;
            const nulls = (keys: ReadonlySet<string>) =>
                Object.fromEntries([...keys].map((key) => [key, null]));
            changeAdd({
                patch: {
                    fields: Object.fromEntries(
                        KINDS.map((kind) => [kind, nulls(now.own[kind].fields)]),
                    ),
                    statuses: Object.fromEntries(
                        KINDS.map((kind) => [kind, nulls(now.own[kind].statuses)]),
                    ),
                },
            });
        },
        workflowItemUpdate: (workflowItemId) => changeAdd({ workflowItemId }),
        failureRetry() {
            const late = lateNow();
            if (late.length > 0) {
                clock += 1;
                follow.readNow();
            }
            takeUp(doubted.filter((one) => !late.includes(one)));
            publish();
            pump();
        },
        failureDismiss() {
            const late = lateNow();
            if (refusal) refusal = null;
            else doubted = late.length > 0 ? doubted.filter((one) => !late.includes(one)) : [];
            publish();
        },
        [Symbol.dispose]() {
            writes.abort();
            holdStop();
            subscribers.dispose();
        },
    };
}
