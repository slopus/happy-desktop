import { happyAgentReadRetryCreate } from "./happyAgentReadRetry.js";
import { createStore } from "zustand/vanilla";
import type { UserError } from "../types.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { HappyCloudRequest } from "./happyAgentProviderCredentials.js";
import {
    happyAgentOnboardingGateTopUp,
    happyAgentOnboardingGateRetired,
} from "./happyAgentOnboardingGates.js";
import { happyAgentUserError, referencesPreserve } from "./happyAgentSupport.js";

/** Whether a gate is left out, offered, or required before the reader may start. */
export type HappyAgentOnboardingRequirement = "off" | "optional" | "required";

/**
 * One gate of the onboarding each joining person goes through, as Settings ›
 * Administration lists it. Only gates whose layer is `tenant-editable` are
 * listed: the rest are the operator's alone and belong to organization
 * onboarding, which Settings does not show.
 */
export interface HappyAgentOnboardingGateSetting {
    /** The gate's ID, as `GET /v0/onboarding` names it. */
    readonly id: string;
    readonly requirement: HappyAgentOnboardingRequirement;
    /** Whether this reader may change it, as the server decides for them. */
    readonly editable: boolean;
    /** A change the server has not answered yet. */
    readonly saving: boolean;
}

/**
 * How long a task everyone has left may stay without activity before the server
 * archives it, as Settings › Administration shows it.
 */
export interface HappyAgentTaskAutoArchiveSetting {
    /** Minutes; 0 archives it as soon as the last person leaves and its agent is idle. */
    readonly minutes: number;
    /** Whether this reader holds `config.manage`, which changing it takes. */
    readonly editable: boolean;
    /** A change the server has not answered yet. */
    readonly saving: boolean;
}

/**
 * The server's read receipts, as Settings › Administration shows them
 * (docs/sidebar-folders-mentions-presence.md, 5.4).
 */
export interface HappyAgentReceiptsServerSetting {
    /** Off, no conversation on the server has receipts. */
    readonly enabled: boolean;
    /** How many days read times are kept; 0 keeps none. */
    readonly readTimesDays: number;
    /** A conversation with more members keeps no read times. */
    readonly smallGroupMaxMembers: number;
    /** Always true: only the server's owner is shown them, and only an owner changes them. */
    readonly editable: boolean;
    /** A change the server has not answered yet. */
    readonly saving: boolean;
}

/** The longest `receipts.readTimesDays` the server takes. */
export const HAPPY_AGENT_RECEIPTS_READ_TIMES_DAYS_MAX = 365;
/** The bounds of `receipts.smallGroupMaxMembers`. */
export const HAPPY_AGENT_RECEIPTS_SMALL_GROUP_MIN = 2;
export const HAPPY_AGENT_RECEIPTS_SMALL_GROUP_MAX = 100_000;

/** The longest `tasks.autoArchiveMinutes` the server takes: a year. */
export const HAPPY_AGENT_TASK_AUTO_ARCHIVE_MINUTES_MAX = 525_600;

export interface HappyAgentOnboardingSettingsSnapshot {
    /** True until the first answer. */
    readonly loading: boolean;
    /**
     * Whether the server reports anything the team may set here: an onboarding
     * gate or the task auto-archive delay. A server that reports neither, as
     * one deployed before both, has Settings leave the page out.
     */
    readonly available: boolean;
    /** Every gate the team may set, in the server's order. */
    readonly gates: readonly HappyAgentOnboardingGateSetting[];
    /** Absent where the server reports no `tasks.autoArchiveMinutes`, as an older one. */
    readonly taskAutoArchive?: HappyAgentTaskAutoArchiveSetting;
    /** Absent where the server reports no read receipt settings, as an older one. */
    readonly receipts?: HappyAgentReceiptsServerSetting;
    readonly error?: UserError;
    /** Why the last change was not saved; it was put back. */
    readonly saveError?: UserError;
}

/**
 * Settings › Administration on Happy Cloud: which onboarding gates each joining
 * person is asked for, read from the layered settings in `GET /v0/config`, and how
 * long a task everyone left waits before it is archived (`config.tasks`). Followed
 * through `config.updated` and `onboarding.updated` while it is on screen.
 */
export interface HappyAgentOnboardingSettingsStore {
    get(): HappyAgentOnboardingSettingsSnapshot;
    subscribe(listener: () => void): () => void;
    gateRequirementUpdate(gateId: string, requirement: HappyAgentOnboardingRequirement): void;
    /** Sets the task auto-archive delay, in whole minutes, where the reader may. */
    taskAutoArchiveMinutesUpdate(minutes: number): void;
    /** Turns read receipts on or off for the whole server, where the reader may. */
    receiptsEnabledUpdate(enabled: boolean): void;
    /** Sets how many days read times are kept, 0 for none. */
    receiptsReadTimesDaysUpdate(days: number): void;
    /** Sets the most members a conversation may have and still keep read times. */
    receiptsSmallGroupMaxMembersUpdate(members: number): void;
    [Symbol.dispose](): void;
}

const GATE_PREFIX = "onboarding.gates.";
const RECEIPTS_ENABLED = "receipts.enabled";
const RECEIPTS_READ_TIMES_DAYS = "receipts.readTimesDays";
const RECEIPTS_SMALL_GROUP = "receipts.smallGroupMaxMembers";
const CONFIG_MANAGE = "config.manage";

const EMPTY: HappyAgentOnboardingSettingsSnapshot = {
    loading: true,
    available: false,
    gates: [],
};

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

function requirementOf(value: unknown): HappyAgentOnboardingRequirement | undefined {
    return value === "off" || value === "optional" || value === "required" ? value : undefined;
}

export function happyAgentOnboardingSettingsStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync?: HappyAgentSync;
}): HappyAgentOnboardingSettingsStore {
    const store = createStore<HappyAgentOnboardingSettingsSnapshot>()(() => EMPTY);
    const listeners = new Set<() => void>();
    let disposed = false;
    let reading = false;
    let readAgain = false;
    let follow: AbortController | undefined;
    /** Values sent and not yet answered, by setting key; a read keeps showing them. */
    const pending = new Map<string, unknown>();
    /** The auto-archive delay sent and not yet answered; a read keeps showing it. */
    let archivePending: number | undefined;

    const set = (change: Partial<HappyAgentOnboardingSettingsSnapshot>): void => {
        store.setState(change, false);
    };

    const read = async (): Promise<void> => {
        const [answer, permissions] = await Promise.all([
            deps.request("GET", "v0/config"),
            deps.request("GET", "v0/permissions"),
        ]);
        if (disposed) return;
        const config = recordOf(recordOf(answer)?.config);
        const granted = recordOf(permissions)?.granted;
        const manage = Array.isArray(granted) && granted.includes(CONFIG_MANAGE);
        const owner = recordOf(permissions)?.owner === true;
        const archiveMinutes = recordOf(config?.tasks)?.autoArchiveMinutes;
        const taskAutoArchive: HappyAgentTaskAutoArchiveSetting | undefined =
            typeof archiveMinutes === "number" && Number.isInteger(archiveMinutes)
                ? {
                      minutes: archivePending ?? archiveMinutes,
                      editable: manage,
                      saving: archivePending !== undefined,
                  }
                : undefined;
        const settings = recordOf(config?.settings) ?? {};
        const operator = recordOf(config?.operatorSettings) ?? {};
        const layers = recordOf(config?.settingLayers) ?? {};
        const valueOf = (key: string): unknown =>
            pending.has(key) ? pending.get(key) : key in settings ? settings[key] : operator[key];
        const gates: HappyAgentOnboardingGateSetting[] = [];
        for (const [key, layer] of Object.entries(layers)) {
            // `per-tenant` and `global` gates are the operator's alone.
            if (!key.startsWith(GATE_PREFIX) || recordOf(layer)?.scope !== "tenant-editable")
                continue;
            const id = key.slice(GATE_PREFIX.length);
            if (happyAgentOnboardingGateRetired(id) || happyAgentOnboardingGateTopUp(id)) continue;
            const requirement = requirementOf(valueOf(key));
            if (!requirement) continue;
            gates.push({
                id,
                requirement,
                editable: recordOf(layer)?.editable === true,
                saving: pending.has(key),
            });
        }
        // The server states its receipt settings where it has them; each
        // left unset reads as its default. Only its owner changes them, even
        // over `config.manage`, so nobody else is shown them.
        const receiptsKnown = [
            RECEIPTS_ENABLED,
            RECEIPTS_READ_TIMES_DAYS,
            RECEIPTS_SMALL_GROUP,
        ].some((key) => key in layers || key in settings || key in operator || pending.has(key));
        const enabled = valueOf(RECEIPTS_ENABLED);
        const days = valueOf(RECEIPTS_READ_TIMES_DAYS);
        const members = valueOf(RECEIPTS_SMALL_GROUP);
        const receipts: HappyAgentReceiptsServerSetting | undefined =
            receiptsKnown && owner
                ? {
                      enabled: enabled !== false,
                      readTimesDays: typeof days === "number" ? days : 30,
                      smallGroupMaxMembers: typeof members === "number" ? members : 100,
                      editable: true,
                      saving:
                          pending.has(RECEIPTS_ENABLED) ||
                          pending.has(RECEIPTS_READ_TIMES_DAYS) ||
                          pending.has(RECEIPTS_SMALL_GROUP),
                  }
                : undefined;
        const current = store.getState();
        const {
            error: _cleared,
            taskAutoArchive: _replaced,
            receipts: _receiptsReplaced,
            ...rest
        } = current;
        store.setState(
            {
                ...rest,
                loading: false,
                available:
                    gates.length > 0 || taskAutoArchive !== undefined || receipts !== undefined,
                gates: referencesPreserve(current.gates, gates),
                ...(taskAutoArchive ? { taskAutoArchive } : {}),
                ...(receipts ? { receipts } : {}),
            },
            true,
        );
    };

    function load(): void {
        if (disposed || listeners.size === 0) return;
        if (reading) {
            readAgain = true;
            return;
        }
        reading = true;
        readAgain = false;
        void read()
            .then(retry.reset, (error: unknown) => {
                if (!disposed && listeners.size > 0) retry.failed(error);
                if (!disposed && store.getState().loading)
                    set({ loading: false, error: happyAgentUserError(error) });
            })
            .finally(() => {
                reading = false;
                if (readAgain) load();
            });
    }

    const retry = happyAgentReadRetryCreate(load);

    const followStart = (): void => {
        const sync = deps.sync;
        if (!sync || follow || disposed) return;
        const active = new AbortController();
        follow = active;
        void (async () => {
            let greeted = false;
            for await (const input of sync.follow({
                signal: active.signal,
                events: ["config.updated", "onboarding.updated"],
            })) {
                const greeting = !greeted;
                greeted = true;
                // The first read was sent after this subscription was installed.
                if (input.kind === "error" || (greeting && input.kind !== "update")) continue;
                load();
            }
        })().catch(() => undefined);
    };

    /** Sends `body`; a refusal is said, and the read that follows puts the server's value back. */
    const send = (body: Record<string, unknown>, settled: () => void): void => {
        const { saveError: _cleared, ...rest } = store.getState();
        store.setState(rest, true);
        void deps
            .request("PATCH", "v0/config", { ...body, mutationId: crypto.randomUUID() })
            .then(
                () => undefined,
                (error: unknown) => {
                    if (!disposed) set({ saveError: happyAgentUserError(error) });
                },
            )
            .finally(() => {
                settled();
                load();
            });
    };

    /** Shows `value` for `key` at once, sends it, and puts the server's back if refused. */
    const save = (key: string, value: unknown, show: () => void): void => {
        pending.set(key, value);
        send({ settings: { [key]: value } }, () => {
            if (pending.get(key) === value) pending.delete(key);
        });
        show();
    };

    return {
        get: () => store.getState(),
        subscribe(listener) {
            listeners.add(listener);
            const unsubscribe = store.subscribe(listener);
            if (listeners.size === 1) {
                followStart();
                load();
            }
            let released = false;
            return () => {
                if (released) return;
                released = true;
                unsubscribe();
                listeners.delete(listener);
                if (listeners.size > 0) return;
                retry.reset();
                follow?.abort();
                follow = undefined;
            };
        },
        gateRequirementUpdate(gateId, requirement) {
            const snapshot = store.getState();
            const gate = snapshot.gates.find((entry) => entry.id === gateId);
            if (disposed || !gate?.editable) return;
            if (gate.requirement === requirement) return;
            save(`${GATE_PREFIX}${gateId}`, requirement, () =>
                set({
                    gates: snapshot.gates.map((entry) =>
                        entry.id === gateId ? { ...entry, requirement, saving: true } : entry,
                    ),
                }),
            );
        },
        taskAutoArchiveMinutesUpdate(minutes) {
            const setting = store.getState().taskAutoArchive;
            if (disposed || !setting?.editable || setting.minutes === minutes) return;
            if (
                !Number.isInteger(minutes) ||
                minutes < 0 ||
                minutes > HAPPY_AGENT_TASK_AUTO_ARCHIVE_MINUTES_MAX
            )
                return;
            archivePending = minutes;
            send({ tasks: { autoArchiveMinutes: minutes } }, () => {
                if (archivePending === minutes) archivePending = undefined;
            });
            set({ taskAutoArchive: { ...setting, minutes, saving: true } });
        },
        receiptsEnabledUpdate(enabled) {
            const setting = store.getState().receipts;
            if (disposed || !setting?.editable || setting.enabled === enabled) return;
            save(RECEIPTS_ENABLED, enabled, () =>
                set({ receipts: { ...setting, enabled, saving: true } }),
            );
        },
        receiptsReadTimesDaysUpdate(days) {
            const setting = store.getState().receipts;
            if (disposed || !setting?.editable || setting.readTimesDays === days) return;
            if (
                !Number.isInteger(days) ||
                days < 0 ||
                days > HAPPY_AGENT_RECEIPTS_READ_TIMES_DAYS_MAX
            )
                return;
            save(RECEIPTS_READ_TIMES_DAYS, days, () =>
                set({ receipts: { ...setting, readTimesDays: days, saving: true } }),
            );
        },
        receiptsSmallGroupMaxMembersUpdate(members) {
            const setting = store.getState().receipts;
            if (disposed || !setting?.editable || setting.smallGroupMaxMembers === members) return;
            if (
                !Number.isInteger(members) ||
                members < HAPPY_AGENT_RECEIPTS_SMALL_GROUP_MIN ||
                members > HAPPY_AGENT_RECEIPTS_SMALL_GROUP_MAX
            )
                return;
            save(RECEIPTS_SMALL_GROUP, members, () =>
                set({ receipts: { ...setting, smallGroupMaxMembers: members, saving: true } }),
            );
        },
        [Symbol.dispose]() {
            disposed = true;
            retry.reset();
            follow?.abort();
            follow = undefined;
            listeners.clear();
        },
    };
}

const INERT_SNAPSHOT: HappyAgentOnboardingSettingsSnapshot = { ...EMPTY, loading: false };

/** Stands in where there is no Happy Cloud server, so a view subscribes unconditionally. */
export const happyAgentOnboardingSettingsStoreNoop: HappyAgentOnboardingSettingsStore = {
    get: () => INERT_SNAPSHOT,
    subscribe: () => () => undefined,
    gateRequirementUpdate: () => undefined,
    taskAutoArchiveMinutesUpdate: () => undefined,
    receiptsEnabledUpdate: () => undefined,
    receiptsReadTimesDaysUpdate: () => undefined,
    receiptsSmallGroupMaxMembersUpdate: () => undefined,
    [Symbol.dispose]: () => undefined,
};
