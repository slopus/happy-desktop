import {
    HappyAgentApiError,
    type HappyAgentClient,
    type StoredUserSetting,
    type UserSetting,
    type UserSettingValue,
} from "@slopus/happy-agent-client";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
import type { UserError } from "../types.js";
import { happyAgentUserError } from "./happyAgentSupport.js";

/** Device-local cache of confirmed settings and pending mutations, scoped to their authenticated owner. */
export interface HappyAgentUserSettingsConnectionDocument {
    readonly device: unknown;
    readonly userSettings?: "supported" | "unsupported";
    readonly owner?: string | null;
    readonly settings?: readonly StoredUserSetting[];
    readonly writes?: readonly HappyAgentUserSettingsWrite[];
}
export interface HappyAgentUserSettingsDocument {
    readonly connections: Readonly<Record<string, HappyAgentUserSettingsConnectionDocument>>;
}
export interface HappyAgentUserSettingsPersistence {
    read(): HappyAgentUserSettingsDocument | undefined;
    write(document: HappyAgentUserSettingsDocument): void;
}
export interface HappyAgentUserSettingsWrite {
    readonly key: string;
    readonly value: UserSettingValue;
    readonly updatedAt: number;
    readonly mutationId: string;
    /**
     * With `writeOnce`, the version of the key the change was made on: `null`
     * when the daemon held nothing for it. The change goes only while the
     * daemon still holds that version.
     */
    readonly base?: string | null;
}
/**
 * What became of one change under `writeOnce`, told once per change.
 *
 * - `saved` — the daemon holds what the change asked for.
 * - `savedOnDevice` — the daemon keeps no user settings, so this device keeps it.
 * - `superseded` — a later change decided instead: another device's, another
 *   window's, or a later one made here before this one went.
 * - `withdrawn` — `notAdmitted`: never sent, because `admit` refused it when it
 *   was due; `ownerChanged`: the connection's person changed, or its sign-in
 *   ended, before it settled, so nothing here can answer for it any more.
 * - `failed` — the daemon refused it, or a request that ended without an
 *   answer turned out, on reading the daemon, not to have applied.
 */
export type HappyAgentUserSettingsWriteOutcome =
    | { readonly type: "saved" }
    | { readonly type: "savedOnDevice" }
    | { readonly type: "superseded" }
    | { readonly type: "withdrawn"; readonly reason: "notAdmitted" | "ownerChanged" }
    | { readonly type: "failed"; readonly error: UserError };
export interface HappyAgentUserSettingsSource {
    readonly client: Pick<HappyAgentClient, "getUserSettings" | "saveUserSetting" | "getProfile">;
    readonly sync: HappyAgentSync;
}
interface Projection<T> {
    readonly choices: T;
    readonly support: "unknown" | "supported" | "unsupported";
    readonly online: boolean;
    readonly saving: boolean;
    readonly ownerConfirmed: boolean;
    readonly readError?: UserError;
    readonly saveError?: UserError;
}
interface Options<T> {
    readonly empty: T;
    readonly keyAccept: (key: string) => boolean;
    readonly equal: (left: T, right: T) => boolean;
    readonly decode: (values: ReadonlyMap<string, UserSettingValue>) => T;
    readonly encode: (choices: T) => ReadonlyMap<string, UserSettingValue>;
    readonly deviceParse: (value: unknown) => T;
    readonly deviceSerialize: (choices: T) => unknown;
    readonly persistence?: HappyAgentUserSettingsPersistence;
    readonly now?: () => number;
    readonly deviceMigrate?: (connectionId: string, owner: string | null) => T | undefined;
    readonly deviceImportUpdatedAt?: number;
    /** Never replay another cached owner's writes before this source identifies its current user. */
    readonly requireOwnerIdentity?: boolean;
    /**
     * Sends each change at most once, for preferences where sending one again
     * can undo a newer change made elsewhere: the daemon applies a repeat whose
     * time equals the stored one, and takes a time ahead of its clock as its
     * own current time, so a repeat can land after another device's change and
     * silently reverse it. A request that ends without an answer may still have
     * applied, so it is settled by reading its key back, never by sending it
     * again. A change still waiting goes only while the daemon holds the
     * version it was made on, `admit` accepts it, and the connection's person
     * is the one who made it. It carries the time the person made it, so a
     * change made after it elsewhere wins even when that one reaches the daemon
     * first; a clock running far behind can make it lose to an earlier change
     * instead, and it then settles as `failed`. A full read of the person's
     * settings, which can be served before a change applies and arrive after it,
     * decides only what reached the window before the read began: it neither
     * takes back a newer entry nor settles a change whose request was still out
     * then. Waiting changes live only in memory: what the window keeps is the
     * daemon's confirmed settings.
     */
    readonly writeOnce?: {
        /** Whether a waiting change to `key` may go now; refused, it is withdrawn unsent. */
        readonly admit: (connectionId: string, key: string) => boolean;
        /** Told what became of each change, once. */
        readonly settled: (
            connectionId: string,
            write: HappyAgentUserSettingsWrite,
            outcome: HappyAgentUserSettingsWriteOutcome,
        ) => void;
    };
}
interface ConnectionRecord<T> {
    support: "unknown" | "supported" | "unsupported";
    owner?: string | null;
    ownerGeneration: number;
    device: T;
    settings: Map<string, StoredUserSetting>;
    writes: Map<string, HappyAgentUserSettingsWrite>;
    /**
     * `writeOnce` changes sent and not yet settled, by mutation id: the moment
     * their request ended, absent while it is out, and the failure that left
     * one without an answer until its key is read back.
     */
    attempts: Map<
        string,
        { readonly write: HappyAgentUserSettingsWrite; ended?: number; failure?: unknown }
    >;
    /**
     * This window's own clock of what it learned, so a full read can tell what
     * reached the window after the read began: it counts every change taken
     * into `settings` and every request that ended.
     */
    moment: number;
    /** When each key's held entry, or its removal, was taken, on `moment`. */
    taken: Map<string, number>;
    readError?: UserError;
    saveError?: UserError;
}
interface Follower {
    readonly source: HappyAgentUserSettingsSource;
    readonly signal: AbortSignal;
    readonly stop: () => void;
    online: boolean;
    flushing: boolean;
    readFailed: boolean;
    ownerConfirmed: boolean;
}

function writeFailureOf(error: unknown): "unsupported" | "retry" | "refused" {
    for (let current = error; current instanceof Error; current = current.cause) {
        if (current instanceof HappyAgentApiError) {
            if (current.status === 404) return "unsupported";
            return current.status >= 500 || current.status === 408 || current.status === 429
                ? "retry"
                : "refused";
        }
        if (current instanceof TypeError) return "retry";
    }
    return "refused";
}
function pause(milliseconds: number, signal: AbortSignal): Promise<void> {
    return new Promise((resolve) => {
        const finish = (): void => {
            clearTimeout(timer);
            signal.removeEventListener("abort", finish);
            resolve();
        };
        const timer = setTimeout(finish, milliseconds);
        signal.addEventListener("abort", finish, { once: true });
        if (signal.aborted) finish();
    });
}

/** Owner-only synchronization driver; product stores supply codecs and expose typed actions. */
export function happyAgentUserSettingsCreate<T>(options: Options<T>) {
    function recordEmpty(): ConnectionRecord<T> {
        return {
            support: "unknown",
            ownerGeneration: 0,
            device: options.empty,
            settings: new Map(),
            writes: new Map(),
            attempts: new Map(),
            moment: 0,
            taken: new Map(),
        };
    }
    function choicesOf(record: ConnectionRecord<T>): T {
        if (record.support !== "supported") return record.device;
        const values = new Map<string, UserSettingValue>();
        for (const [key, setting] of record.settings) values.set(key, setting.value);
        for (const { write } of record.attempts.values()) values.set(write.key, write.value);
        for (const [key, write] of record.writes) values.set(key, write.value);
        return options.decode(values);
    }
    function recordsParse(value: unknown): Map<string, ConnectionRecord<T>> {
        const records = new Map<string, ConnectionRecord<T>>();
        if (typeof value !== "object" || value === null) return records;
        const connections = (value as { connections?: unknown }).connections;
        if (typeof connections !== "object" || connections === null) return records;
        for (const [id, entry] of Object.entries(connections)) {
            if (id.length === 0 || typeof entry !== "object" || entry === null) continue;
            const stored = entry as Record<string, unknown>;
            const record = recordEmpty();
            record.device = options.deviceParse(stored["device"]);
            const support = stored["userSettings"];
            if (support === "supported" || support === "unsupported") record.support = support;
            const owner = stored["owner"];
            if (typeof owner === "string" || owner === null) record.owner = owner;
            if (record.support === "supported") {
                for (const setting of arrayOf(stored["settings"])) {
                    const key = setting["key"],
                        updatedAt = setting["updatedAt"],
                        version = setting["version"];
                    if (
                        typeof key === "string" &&
                        options.keyAccept(key) &&
                        typeof updatedAt === "number" &&
                        typeof version === "string"
                    )
                        record.settings.set(key, {
                            key,
                            value: (setting["value"] ?? null) as UserSettingValue,
                            updatedAt,
                            version,
                        });
                }
            }
            if (record.support !== "unsupported" && !options.writeOnce) {
                for (const write of arrayOf(stored["writes"])) {
                    const key = write["key"],
                        updatedAt = write["updatedAt"],
                        mutationId = write["mutationId"];
                    if (
                        typeof key === "string" &&
                        options.keyAccept(key) &&
                        typeof updatedAt === "number" &&
                        typeof mutationId === "string"
                    )
                        record.writes.set(key, {
                            key,
                            value: (write["value"] ?? null) as UserSettingValue,
                            updatedAt,
                            mutationId,
                        });
                }
            }
            records.set(id, record);
        }
        return records;
    }
    function arrayOf(value: unknown): Record<string, unknown>[] {
        if (!Array.isArray(value)) return [];
        return value.filter(
            (entry): entry is Record<string, unknown> =>
                typeof entry === "object" && entry !== null,
        );
    }
    function documentOf(): HappyAgentUserSettingsDocument {
        const connections: Record<string, HappyAgentUserSettingsConnectionDocument> = {};
        for (const [id, record] of records)
            connections[id] = {
                device: options.deviceSerialize(record.device),
                ...(record.support === "unknown" ? {} : { userSettings: record.support }),
                ...(record.owner === undefined ? {} : { owner: record.owner }),
                ...(record.settings.size > 0 ? { settings: [...record.settings.values()] } : {}),
                ...(record.writes.size > 0 && !options.writeOnce
                    ? { writes: [...record.writes.values()] }
                    : {}),
            };
        return { connections };
    }
    const now = options.now ?? Date.now;
    const records = (() => {
        try {
            return recordsParse(options.persistence?.read());
        } catch {
            return new Map<string, ConnectionRecord<T>>();
        }
    })();
    const followers = new Map<string, Follower>();
    const listeners = new Set<() => void>();
    const projectionOf = (connectionId: string, record: ConnectionRecord<T>): Projection<T> => {
        const choices = choicesOf(record);
        return {
            choices,
            support: record.support,
            online: followers.get(connectionId)?.online ?? false,
            saving: record.writes.size > 0 || record.attempts.size > 0,
            ownerConfirmed: followers.get(connectionId)?.ownerConfirmed ?? false,
            ...(record.readError ? { readError: record.readError } : {}),
            ...(record.saveError ? { saveError: record.saveError } : {}),
        };
    };
    let snapshot: { readonly connections: ReadonlyMap<string, Projection<T>> } = (() => {
        const connections = new Map<string, Projection<T>>();
        for (const [id, record] of records) {
            connections.set(id, projectionOf(id, record));
        }
        return { connections };
    })();
    const commit = (connectionId: string): void => {
        try {
            options.persistence?.write(documentOf());
        } catch {
            /* Memory remains usable when storage is denied. */
        }
        const record = records.get(connectionId);
        const previous = snapshot.connections.get(connectionId);
        const next = record ? projectionOf(connectionId, record) : undefined;
        if (
            previous === next ||
            (previous !== undefined &&
                next !== undefined &&
                previous.support === next.support &&
                previous.online === next.online &&
                previous.saving === next.saving &&
                previous.ownerConfirmed === next.ownerConfirmed &&
                previous.readError === next.readError &&
                previous.saveError === next.saveError &&
                options.equal(previous.choices, next.choices))
        )
            return;
        const connections = new Map(snapshot.connections);
        if (next) connections.set(connectionId, next);
        else connections.delete(connectionId);
        snapshot = { connections };
        for (const listener of listeners) listener();
    };
    const recordEnsure = (connectionId: string): ConnectionRecord<T> => {
        let record = records.get(connectionId);
        if (!record) {
            record = recordEmpty();
            records.set(connectionId, record);
        }
        return record;
    };
    const valueSame = (left: UserSettingValue, right: UserSettingValue): boolean =>
        JSON.stringify(left) === JSON.stringify(right);
    const writeQueue = (
        connectionId: string,
        record: ConnectionRecord<T>,
        key: string,
        value: UserSettingValue,
        updatedAt = now(),
    ): HappyAgentUserSettingsWrite => {
        const write: HappyAgentUserSettingsWrite = {
            key,
            value,
            updatedAt,
            mutationId: globalThis.crypto.randomUUID(),
            // Made on the version the daemon is known to hold, even while an
            // earlier change to the key is out: that one's answer moves this
            // base along only if it saved what was asked.
            ...(options.writeOnce ? { base: record.settings.get(key)?.version ?? null } : {}),
        };
        const replaced = record.writes.get(key);
        record.writes.set(key, write);
        if (replaced) options.writeOnce?.settled(connectionId, replaced, { type: "superseded" });
        return write;
    };
    /**
     * Settles one `writeOnce` change that was sent, from what the daemon now
     * holds for its key: the value it asked for is `saved`; the version it was
     * made on, untouched, means it never applied; anything else came later.
     */
    const attemptSettle = (
        connectionId: string,
        record: ConnectionRecord<T>,
        mutationId: string,
    ): void => {
        const attempt = record.attempts.get(mutationId);
        if (!attempt || !record.attempts.delete(mutationId)) return;
        const { write } = attempt;
        const held = record.settings.get(write.key);
        const saved = valueSame(held?.value ?? null, write.value);
        if (saved && held) {
            // A change made to the key while this one was out was made on top
            // of it, so it now stands on the version this one became.
            const next = record.writes.get(write.key);
            if (next && next.base === write.base)
                record.writes.set(write.key, { ...next, base: held.version });
        }
        const outcome: HappyAgentUserSettingsWriteOutcome = saved
            ? { type: "saved" }
            : (held?.version ?? null) === write.base
              ? {
                    type: "failed",
                    error: happyAgentUserError(
                        attempt.failure ?? new Error("The change was not saved."),
                    ),
                }
              : { type: "superseded" };
        // A change that never applied is said beside the choices, as a refused
        // one is, until the person's next change; every caller commits after.
        if (outcome.type === "failed") record.saveError = outcome.error;
        options.writeOnce?.settled(connectionId, write, outcome);
    };
    /** Settles every `writeOnce` change still waiting or out on `record` alike, and drops them. */
    const writesSettle = (
        connectionId: string,
        record: ConnectionRecord<T>,
        outcome: HappyAgentUserSettingsWriteOutcome,
    ): void => {
        const settled = [
            ...[...record.attempts.values()].map(({ write }) => write),
            ...record.writes.values(),
        ];
        record.attempts.clear();
        record.writes.clear();
        for (const write of settled) options.writeOnce?.settled(connectionId, write, outcome);
    };
    const settingTake = (record: ConnectionRecord<T>, setting: UserSetting): void => {
        if (!options.keyAccept(setting.key)) return;
        if (setting.version === null) {
            if (record.settings.delete(setting.key)) record.taken.set(setting.key, ++record.moment);
            return;
        }
        const current = record.settings.get(setting.key);
        if (current && current.version >= setting.version) return;
        record.settings.set(setting.key, setting);
        record.taken.set(setting.key, ++record.moment);
    };
    /** Whether a `writeOnce` change to `key` was sent and is not settled yet. */
    const attemptOut = (record: ConnectionRecord<T>, key: string): boolean => {
        for (const { write } of record.attempts.values()) if (write.key === key) return true;
        return false;
    };
    const deviceImport = (connectionId: string, record: ConnectionRecord<T>): void => {
        for (const [key, value] of options.encode(record.device)) {
            if (value !== null && !record.settings.has(key) && !record.writes.has(key))
                writeQueue(connectionId, record, key, value, options.deviceImportUpdatedAt);
        }
        record.device = options.empty;
    };
    const supportLose = (connectionId: string, record: ConnectionRecord<T>): void => {
        if (record.support === "supported") record.device = choicesOf(record);
        record.support = "unsupported";
        record.settings.clear();
        record.taken.clear();
        // What was waiting or out is in the device's copy now.
        writesSettle(connectionId, record, { type: "savedOnDevice" });
    };
    const settingsReplace = (
        connectionId: string,
        settings: readonly StoredUserSetting[] | undefined,
        owner: string | null | undefined,
        /** For `writeOnce`, the `moment` this full read began at. */
        began?: number,
    ): void => {
        const record = recordEnsure(connectionId);
        if (owner !== undefined) {
            if (record.owner !== owner) record.ownerGeneration++;
            if (record.owner !== undefined && record.owner !== owner) {
                writesSettle(connectionId, record, { type: "withdrawn", reason: "ownerChanged" });
                record.settings.clear();
                record.taken.clear();
                record.device = options.empty;
                delete record.saveError;
            }
            record.owner = owner;
        }
        if (settings === undefined) {
            supportLose(connectionId, record);
            commit(connectionId);
            return;
        }
        const wasSupported = record.support === "supported";
        record.support = "supported";
        if (options.writeOnce && began !== undefined) {
            // The read decides everything the window took before it began, so a
            // key it no longer holds goes. What reached the window after it
            // began is newer than the read may know: an entry stays unless the
            // read holds a newer version, and a removal stays removed.
            const later = new Map<string, StoredUserSetting | undefined>();
            for (const [key, moment] of record.taken)
                if (moment > began) later.set(key, record.settings.get(key));
            const moment = ++record.moment;
            record.settings.clear();
            record.taken.clear();
            for (const setting of settings) {
                if (!options.keyAccept(setting.key)) continue;
                record.settings.set(setting.key, setting);
                record.taken.set(setting.key, moment);
            }
            for (const [key, held] of later) {
                const read = record.settings.get(key);
                if (held && read && read.version > held.version) continue;
                if (held) record.settings.set(key, held);
                else record.settings.delete(key);
                record.taken.set(key, moment);
            }
            // It answers for every change whose request had ended before it
            // began; one still out, or one that ended after, answers for itself.
            for (const [mutationId, attempt] of record.attempts)
                if (attempt.ended !== undefined && attempt.ended <= began)
                    attemptSettle(connectionId, record, mutationId);
            // A waiting change made on a version the daemon has since moved
            // past lost to whatever moved it; one stacked on a change not yet
            // settled waits for that change's answer.
            for (const write of record.writes.values())
                if (
                    !attemptOut(record, write.key) &&
                    (record.settings.get(write.key)?.version ?? null) !== write.base
                ) {
                    record.writes.delete(write.key);
                    options.writeOnce.settled(connectionId, write, { type: "superseded" });
                }
        } else {
            record.settings.clear();
            for (const setting of settings) settingTake(record, setting);
        }
        const migrated =
            owner !== undefined ? options.deviceMigrate?.(connectionId, owner) : undefined;
        if (migrated !== undefined && options.equal(record.device, options.empty))
            record.device = migrated;
        if (!wasSupported || migrated !== undefined) {
            deviceImport(connectionId, record);
        }
        commit(connectionId);
    };
    const settingAdopt = (
        connectionId: string,
        setting: UserSetting,
        mutationId: string | undefined,
    ): void => {
        const record = records.get(connectionId);
        if (!record || record.support !== "supported") return;
        settingTake(record, setting);
        if (options.writeOnce) {
            if (mutationId !== undefined && record.attempts.has(mutationId))
                attemptSettle(connectionId, record, mutationId);
            else {
                // Someone else's change to a key with one of ours waiting
                // decides it, unless ours is stacked on a change not yet settled.
                const waiting = record.writes.get(setting.key);
                if (
                    waiting &&
                    waiting.mutationId !== mutationId &&
                    !attemptOut(record, setting.key) &&
                    (record.settings.get(setting.key)?.version ?? null) !== waiting.base
                ) {
                    record.writes.delete(setting.key);
                    options.writeOnce.settled(connectionId, waiting, { type: "superseded" });
                }
            }
        } else if (
            mutationId !== undefined &&
            record.writes.get(setting.key)?.mutationId === mutationId
        )
            record.writes.delete(setting.key);
        commit(connectionId);
    };
    const flushStart = (connectionId: string): void => {
        const follower = followers.get(connectionId);
        if (
            !follower ||
            follower.flushing ||
            !follower.online ||
            (options.requireOwnerIdentity && !follower.ownerConfirmed)
        )
            return;
        follower.flushing = true;
        void (
            options.writeOnce
                ? flushOnce(connectionId, follower, options.writeOnce)
                : flush(connectionId, follower)
        ).finally(() => {
            follower.flushing = false;
            const record = records.get(connectionId);
            // A `writeOnce` request can end, and hand itself over, after the run
            // has no more to do but before it lets go; that call was turned away
            // as the run was still going, so its read-back starts here.
            if (
                followers.get(connectionId) === follower &&
                !follower.signal.aborted &&
                record?.support === "supported" &&
                (record.writes.size > 0 ||
                    [...record.attempts.values()].some(({ ended }) => ended !== undefined))
            )
                flushStart(connectionId);
        });
    };
    /** Retries retain the original timestamp and mutation id; a newer write replaces only its own key. */
    const flush = async (connectionId: string, follower: Follower): Promise<void> => {
        let delay = 1_000;
        while (
            !follower.signal.aborted &&
            follower.online &&
            (!options.requireOwnerIdentity || follower.ownerConfirmed) &&
            followers.get(connectionId) === follower
        ) {
            const record = records.get(connectionId);
            if (!record || record.support !== "supported") return;
            const write = record.writes.values().next().value;
            if (!write) return;
            const ownerGeneration = record.ownerGeneration;
            try {
                const response = await follower.source.client.saveUserSetting(
                    write.key,
                    {
                        value: write.value,
                        updatedAt: write.updatedAt,
                        mutationId: write.mutationId,
                    },
                    { signal: follower.signal },
                );
                if (follower.signal.aborted) return;
                if (record.ownerGeneration !== ownerGeneration) continue;
                delay = 1_000;
                settingAdopt(connectionId, response.setting, write.mutationId);
            } catch (error) {
                if (follower.signal.aborted) return;
                if (record.ownerGeneration !== ownerGeneration) continue;
                const failure = writeFailureOf(error);
                if (failure === "unsupported") {
                    supportLose(connectionId, record);
                    commit(connectionId);
                    return;
                }
                if (failure === "refused") {
                    if (record.writes.get(write.key)?.mutationId === write.mutationId) {
                        record.writes.delete(write.key);
                        record.saveError = happyAgentUserError(error);
                        commit(connectionId);
                    }
                    continue;
                }
                await pause(delay, follower.signal);
                delay = Math.min(delay * 2, 10_000);
            }
        }
    };
    /**
     * `writeOnce`: sends each waiting change once, oldest first, and only while
     * it still stands on what the daemon holds. A request that ends without an
     * answer is never sent again: before anything else goes, every such change
     * — this follower's own, or one a follower before it left behind when it
     * stopped — is settled by reading its key back.
     */
    const flushOnce = async (
        connectionId: string,
        follower: Follower,
        once: NonNullable<Options<T>["writeOnce"]>,
    ): Promise<void> => {
        while (
            !follower.signal.aborted &&
            follower.online &&
            followers.get(connectionId) === follower
        ) {
            const record = records.get(connectionId);
            if (!record || record.support !== "supported") return;
            const ownerGeneration = record.ownerGeneration;
            // Reading back checks who is signed in on its own, so it does not
            // wait for the follower to confirm the person again.
            const unanswered = [...record.attempts]
                .filter(([, attempt]) => attempt.ended !== undefined)
                .map(([mutationId]) => mutationId);
            if (unanswered.length > 0) {
                // Only these keys are read back, and only a version newer than
                // the one held is taken. The follower's own state is left alone:
                // confirming the person again, or putting a whole read in place,
                // would turn away or overwrite a change arriving meanwhile.
                const answer = await happyAgentSyncRead(
                    follower.signal,
                    async () => {
                        const owner = options.requireOwnerIdentity
                            ? (await follower.source.client.getProfile({ signal: follower.signal }))
                                  .profile.userId
                            : record.owner;
                        try {
                            const response = await follower.source.client.getUserSettings({
                                signal: follower.signal,
                            });
                            return { owner, settings: response.settings };
                        } catch (error) {
                            if (error instanceof HappyAgentApiError && error.status === 404)
                                return { owner, settings: undefined };
                            throw error;
                        }
                    },
                    () => undefined,
                ).catch(() => undefined);
                if (!answer || follower.signal.aborted) return;
                if (record.ownerGeneration !== ownerGeneration || record.support !== "supported")
                    continue;
                if (answer.owner !== record.owner) {
                    // Someone else is signed in now. Nothing more goes, and
                    // nothing read for them is taken, until the follower reads
                    // who it is and settles what was left for the person before.
                    follower.ownerConfirmed = false;
                    commit(connectionId);
                    return;
                }
                if (answer.settings === undefined) {
                    supportLose(connectionId, record);
                    commit(connectionId);
                    return;
                }
                for (const mutationId of unanswered) {
                    const key = record.attempts.get(mutationId)?.write.key;
                    const read = answer.settings.find((setting) => setting.key === key);
                    if (read) settingTake(record, read);
                    attemptSettle(connectionId, record, mutationId);
                }
                commit(connectionId);
                continue;
            }
            if (options.requireOwnerIdentity && !follower.ownerConfirmed) return;
            const write = record.writes.values().next().value;
            if (!write) return;
            record.writes.delete(write.key);
            const held = record.settings.get(write.key);
            const unsent: HappyAgentUserSettingsWriteOutcome | undefined =
                (held?.version ?? null) !== write.base
                    ? { type: "superseded" }
                    : !once.admit(connectionId, write.key)
                      ? { type: "withdrawn", reason: "notAdmitted" }
                      : valueSame(held?.value ?? null, write.value)
                        ? { type: "saved" }
                        : undefined;
            if (unsent) {
                commit(connectionId);
                once.settled(connectionId, write, unsent);
                continue;
            }
            const attempt: {
                readonly write: HappyAgentUserSettingsWrite;
                ended?: number;
                failure?: unknown;
            } = { write };
            record.attempts.set(write.mutationId, attempt);
            let response: Awaited<ReturnType<HappyAgentClient["saveUserSetting"]>> | undefined;
            let failure: unknown;
            try {
                response = await follower.source.client.saveUserSetting(
                    write.key,
                    {
                        value: write.value,
                        updatedAt: write.updatedAt,
                        mutationId: write.mutationId,
                    },
                    { signal: follower.signal },
                );
            } catch (error) {
                failure = error;
            }
            // Marked even when the window stopped following, so whoever follows
            // now reads it back, and a full read begun after can settle it.
            attempt.ended = ++record.moment;
            if (response) {
                if (record.ownerGeneration === ownerGeneration && record.support === "supported") {
                    settingTake(record, response.setting);
                    attemptSettle(connectionId, record, write.mutationId);
                    commit(connectionId);
                }
                continue;
            }
            attempt.failure = failure;
            if (follower.signal.aborted) {
                // This follower stopped while the request was out: the one
                // following the connection now, if any, reads it back, whether
                // it is ready already or only once it is.
                flushStart(connectionId);
                return;
            }
            if (record.ownerGeneration !== ownerGeneration) continue;
            const kind = writeFailureOf(failure);
            if (kind === "unsupported") {
                supportLose(connectionId, record);
                commit(connectionId);
                return;
            }
            if (kind === "refused" && record.attempts.delete(write.mutationId)) {
                record.saveError = happyAgentUserError(failure);
                commit(connectionId);
                once.settled(connectionId, write, { type: "failed", error: record.saveError });
            }
        }
    };
    const settingsRead = async (connectionId: string, follower: Follower): Promise<void> => {
        if (options.requireOwnerIdentity) {
            follower.ownerConfirmed = false;
            commit(connectionId);
        }
        const record = recordEnsure(connectionId);
        const ownerGeneration = record.ownerGeneration;
        const began = record.moment;
        const current = (): boolean =>
            !follower.signal.aborted &&
            followers.get(connectionId) === follower &&
            record.ownerGeneration === ownerGeneration;
        const response = await happyAgentSyncRead(
            follower.signal,
            async () => {
                const owner = options.requireOwnerIdentity
                    ? (await follower.source.client.getProfile({ signal: follower.signal })).profile
                          .userId
                    : undefined;
                if (options.requireOwnerIdentity && owner === undefined)
                    return { settings: undefined, owner };
                try {
                    const response = await follower.source.client.getUserSettings({
                        signal: follower.signal,
                    });
                    return { settings: response.settings, owner };
                } catch (error) {
                    if (error instanceof HappyAgentApiError && error.status === 404)
                        return { settings: undefined, owner };
                    throw error;
                }
            },
            (error) => {
                if (!current()) return;
                follower.readFailed = true;
                follower.online = false;
                recordEnsure(connectionId).readError = happyAgentUserError(error);
                commit(connectionId);
            },
        );
        if (!current()) return;
        follower.readFailed = false;
        follower.online = true;
        if (options.requireOwnerIdentity) follower.ownerConfirmed = response.owner !== undefined;
        delete recordEnsure(connectionId).readError;
        if (options.requireOwnerIdentity && !follower.ownerConfirmed) commit(connectionId);
        else settingsReplace(connectionId, response.settings, response.owner, began);
        flushStart(connectionId);
    };
    const follow = async (connectionId: string, follower: Follower): Promise<void> => {
        for await (const input of follower.source.sync.follow({
            signal: follower.signal,
            events: options.requireOwnerIdentity
                ? ["user_settings.updated", "profile.updated"]
                : ["user_settings.updated"],
        })) {
            if (input.kind === "error") {
                follower.online = false;
                follower.ownerConfirmed = false;
                follower.readFailed = true;
                recordEnsure(connectionId).readError = happyAgentUserError(input.error);
                commit(connectionId);
                continue;
            }
            if (input.kind === "bootstrap") {
                follower.online = true;
                follower.ownerConfirmed = input.bootstrap.profile.userId !== undefined;
                follower.readFailed = false;
                delete recordEnsure(connectionId).readError;
                if (options.requireOwnerIdentity && !follower.ownerConfirmed) {
                    commit(connectionId);
                    continue;
                }
                // `writeOnce` reads the settings itself rather than take the
                // bootstrap's: no one can say when the bootstrap was read, and a
                // full read must know when it began to tell what reached the
                // window after it.
                if (options.writeOnce) {
                    await settingsRead(connectionId, follower);
                    continue;
                }
                settingsReplace(
                    connectionId,
                    input.bootstrap.userSettings,
                    input.bootstrap.profile.userId,
                );
                flushStart(connectionId);
                continue;
            }
            if (input.kind === "reconcile") {
                await settingsRead(connectionId, follower);
                continue;
            }
            const update = input.update;
            if (update.kind === "connected") {
                follower.online = true;
                if (
                    follower.readFailed ||
                    (options.requireOwnerIdentity && !follower.ownerConfirmed)
                )
                    await settingsRead(connectionId, follower);
                else {
                    commit(connectionId);
                    flushStart(connectionId);
                }
            } else if (update.kind === "disconnected") {
                follower.online = false;
                follower.ownerConfirmed = false;
                commit(connectionId);
            } else if (
                update.kind === "event" &&
                update.event.type === "profile.updated" &&
                options.requireOwnerIdentity
            )
                await settingsRead(connectionId, follower);
            else if (
                update.kind === "event" &&
                update.event.type === "user_settings.updated" &&
                (!options.requireOwnerIdentity || follower.ownerConfirmed)
            )
                settingAdopt(
                    connectionId,
                    update.event.payload.setting,
                    update.event.payload.mutationId,
                );
        }
    };
    return {
        get: () => snapshot,
        subscribe(listener: () => void) {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
        choicesRead: (connectionId: string): T =>
            snapshot.connections.get(connectionId)?.choices ?? options.empty,
        /** Records the person's choices for one connection; answers with the changes it queued. */
        choicesUpdate(connectionId: string, chosen: T): readonly HappyAgentUserSettingsWrite[] {
            if (connectionId.length === 0) return [];
            const record = recordEnsure(connectionId);
            const current = choicesOf(record);
            if (options.equal(current, chosen) && !record.saveError) return [];
            delete record.saveError;
            if (record.support !== "supported") record.device = chosen;
            const queued: HappyAgentUserSettingsWrite[] = [];
            if (record.support !== "unsupported") {
                const previous = options.encode(current),
                    next = options.encode(chosen);
                for (const key of new Set([...previous.keys(), ...next.keys()])) {
                    const value = next.get(key) ?? null;
                    if (!valueSame(previous.get(key) ?? null, value))
                        queued.push(writeQueue(connectionId, record, key, value));
                }
            }
            commit(connectionId);
            flushStart(connectionId);
            return queued;
        },
        /**
         * Erases everything kept for one connection: its last known settings,
         * its unsent changes, and its stored copy. For a server whose sign-in
         * ended, whose data must not outlive the sign-in on this machine.
         */
        connectionForget(connectionId: string): void {
            followers.get(connectionId)?.stop();
            const record = records.get(connectionId);
            if (!record) return;
            records.delete(connectionId);
            writesSettle(connectionId, record, { type: "withdrawn", reason: "ownerChanged" });
            commit(connectionId);
        },
        connectionFollow(connectionId: string, source: HappyAgentUserSettingsSource) {
            followers.get(connectionId)?.stop();
            const active = new AbortController();
            const follower: Follower = {
                source,
                signal: active.signal,
                stop: () => {
                    active.abort();
                    if (followers.get(connectionId) === follower) {
                        followers.delete(connectionId);
                        commit(connectionId);
                    }
                },
                online: false,
                flushing: false,
                readFailed: false,
                ownerConfirmed: false,
            };
            followers.set(connectionId, follower);
            recordEnsure(connectionId);
            commit(connectionId);
            void follow(connectionId, follower).catch(() => undefined);
            return follower.stop;
        },
    };
}
