import { happyAgentReadRetryCreate } from "./happyAgentReadRetry.js";
import { createStore } from "zustand/vanilla";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { UserError } from "../types.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "./happyAgentProviderCredentials.js";
import { happyAgentUserError, referencesPreserve } from "./happyAgentSupport.js";
import { t } from "happy-desktop-i18n";

/**
 * Where a sandbox is in its life: being made, running, suspended with its disk
 * kept, or ended for good (`stopped` by anyone or idleness, `failed` while
 * being made).
 */
export type HappyAgentSandboxState =
    | "provisioning"
    | "running"
    | "suspended"
    | "stopped"
    | "failed";

export const HAPPY_AGENT_SANDBOX_STATES: readonly HappyAgentSandboxState[] = [
    "provisioning",
    "running",
    "suspended",
    "stopped",
    "failed",
];

/** What idleness does to a tier's sandbox: keep its disk and stop billing, or delete it. */
export type HappyAgentSandboxIdleAction = "suspend" | "shutdown";

/** What a member may do to one sandbox from Settings. */
export type HappyAgentSandboxAction = "suspend" | "resume" | "stop";

/** The team's idle limit, in minutes: the least, the most, and what a team starts with. */
export const HAPPY_AGENT_SANDBOX_IDLE_MINUTES_MIN = 5;
export const HAPPY_AGENT_SANDBOX_IDLE_MINUTES_MAX = 1_440;
export const HAPPY_AGENT_SANDBOX_IDLE_MINUTES_DEFAULT = 60;

/**
 * One kind of machine Happy Sandboxes sells, priced for this server. Which
 * provider runs it is never shown.
 */
export interface HappyAgentSandboxTier {
    /** Such as `linux-m`. */
    readonly id: string;
    readonly name: string;
    /** When to pick it; may be empty. */
    readonly description: string;
    /** `linux` or `macos`. */
    readonly os: string;
    /** `x86_64` or `aarch64`. */
    readonly arch: string;
    readonly vcpus: number;
    readonly memoryMb: number;
    readonly diskGb: number;
    /** What idleness and the run's maximum do. */
    readonly idle: HappyAgentSandboxIdleAction;
    /** Whether a suspend keeps memory and processes, not only the disk; false for `shutdown`. */
    readonly suspendKeepsMemory: boolean;
    /** The longest one run lasts before it is suspended or shut down; null without a limit. */
    readonly maxRunMinutes: number | null;
    /** The team's credits one running minute costs, in minor units; may be a fraction of one. */
    readonly pricePerMinuteMinor: number;
    /** What one suspended minute costs, in minor units; null when suspended time is free. */
    readonly suspendedPricePerMinuteMinor: number | null;
    /** ISO 4217, lower case, for example `usd`. */
    readonly currency: string;
}

/** One of the team's sandboxes, as `GET /v0/sandboxes` lists it. */
export interface HappyAgentSandbox {
    readonly id: string;
    readonly name: string;
    /** Its tier's ID. */
    readonly tier: string;
    readonly state: HappyAgentSandboxState;
    /** When it entered `state`, in milliseconds. */
    readonly stateAt: number;
    /** The agent it was made for; null when the server names none. */
    readonly agentId: string | null;
    /** That agent's title; null when the reader may not see it. */
    readonly agentTitle: string | null;
    /** The member that agent acted for; null when the server names none. */
    readonly createdBy: string | null;
    /**
     * Why it was suspended, stopped or failed, such as `idle` or `max_duration`;
     * null while it is starting or running.
     */
    readonly stoppedReason: string | null;
    /** The running minutes billed so far, across every run. */
    readonly billedMinutes: number;
    /** The suspended minutes billed so far, across every suspension. */
    readonly suspendedMinutes: number;
    /** What those minutes cost the team's credits so far, in minor units. */
    readonly chargedMinor: number;
    /** Its own idle limit, in minutes. */
    readonly idleMinutes: number;
    /** When an agent last used it, in milliseconds; null before any did. */
    readonly lastUsedAt: number | null;
    /**
     * When idleness suspends or shuts it down unless an agent uses it first,
     * in milliseconds; null unless it is running.
     */
    readonly idleAt: number | null;
    /** Its tier's maximum run when it was made; null without a limit. */
    readonly maxRunMinutes: number | null;
    /**
     * When the open run reaches that maximum, in milliseconds; null unless it is
     * starting or running with a maximum.
     */
    readonly runEndsAt: number | null;
    /** Whether its tier keeps its disk when suspended, so Suspend applies. */
    readonly canSuspend: boolean;
    readonly createdAt: number;
}

/**
 * What the reader may do with sandboxes, from `pools.manage`, as for the
 * rest of Compute: reading them needs `compute.use`, which the server checks.
 */
export interface HappyAgentSandboxesAccess {
    /** Suspend, resume and stop any of the team's sandboxes. */
    readonly control: boolean;
    /** Change the team's idle limit. */
    readonly settings: boolean;
}

/** The permission that lets a member act on sandboxes and change their idle limit. */
const MANAGE_PERMISSION = "pools.manage";

/** The feature flag `GET /v0/config` lists when the server offers Happy Sandboxes. */
const FEATURE_FLAG = "sandboxes";

/**
 * Stopping a sandbox, from its confirmation until the server answers.
 * `mutationId` is sent again by a retry, so a stop that went through without
 * its answer arriving is not asked twice.
 */
export type HappyAgentSandboxStop =
    | {
          readonly step: "confirming" | "stopping";
          readonly sandboxId: string;
          readonly name: string;
          readonly mutationId: string;
      }
    | {
          readonly step: "failed";
          readonly sandboxId: string;
          readonly name: string;
          readonly mutationId: string;
          readonly error: UserError;
      };

/** A suspend or resume the server refused. */
export interface HappyAgentSandboxActionFailure {
    readonly sandboxId: string;
    readonly name: string;
    readonly action: HappyAgentSandboxAction;
    readonly error: UserError;
}

export interface HappyAgentSandboxesSnapshot {
    /** True until the first answer, so "no sandboxes" is never claimed early. */
    readonly loading: boolean;
    /**
     * Whether this server offers Happy Sandboxes: `GET /v0/config` lists the
     * `sandboxes` feature flag, or `GET /v0/sandboxes` says `available`. When
     * not, only the sandboxes made while it did are listed, and they can only
     * be suspended or stopped.
     */
    readonly available: boolean;
    /** The wall clock the page words durations against, in milliseconds. */
    readonly now: number;
    /** Live ones first, newest first; then ended ones, most recently ended first. */
    readonly sandboxes: readonly HappyAgentSandbox[];
    /** The tiers agents may make, as the server lists them. */
    readonly tiers: readonly HappyAgentSandboxTier[];
    readonly access: HappyAgentSandboxesAccess;
    /** The team's idle limit in minutes, showing a change still being saved. */
    readonly idleMinutes: number;
    readonly idleSaving: boolean;
    /** Why the last idle limit change was not saved; it was put back. */
    readonly idleSaveError?: UserError;
    /** Suspends and resumes under way, by sandbox, until the read after their answer. */
    readonly pending: ReadonlyMap<string, HappyAgentSandboxAction>;
    readonly actionFailure?: HappyAgentSandboxActionFailure;
    readonly stop?: HappyAgentSandboxStop;
    /** What the reader should know about the last action that went through. */
    readonly actionNotice?: string;
    /** Why the first read failed; a later successful read clears it. */
    readonly error?: UserError;
}

/**
 * Settings › Sandboxes on Happy Cloud: the computers agents rent by the minute,
 * billed from the team's credits, with the tiers on offer and the team's idle
 * limit. Agents make them; members watch, suspend, resume and stop them here.
 * Read while watched, again on `sandbox.updated` and `plugins.changed`, and
 * after every change this store makes.
 */
export interface HappyAgentSandboxesStore {
    get(): HappyAgentSandboxesSnapshot;
    subscribe(listener: () => void): () => void;
    /** Suspends a running sandbox whose tier keeps its disk. */
    sandboxSuspend(sandboxId: string): void;
    /** Starts a suspended sandbox again. */
    sandboxResume(sandboxId: string): void;
    /** Asks to confirm stopping a sandbox for good. */
    sandboxStopOpen(sandboxId: string): void;
    sandboxStopClose(): void;
    /** Stops the sandbox being confirmed: its machine and disk are deleted. */
    sandboxStop(): void;
    actionFailureDismiss(): void;
    /** Saves the team's idle limit, from 5 to 1,440 minutes. */
    idleMinutesUpdate(minutes: number): void;
    [Symbol.dispose](): void;
}

/** The events that change what the page shows; each is a hint answered by one read. */
const SANDBOX_EVENTS = ["sandbox.updated", "plugins.changed"] as const;

/** How often the durations on the page move on, while it is watched. */
const CLOCK_INTERVAL_MS = 15_000;

const NO_ACCESS: HappyAgentSandboxesAccess = { control: false, settings: false };
const NO_PENDING: ReadonlyMap<string, HappyAgentSandboxAction> = new Map();

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

function textOf(value: unknown): string | undefined {
    return typeof value === "string" && value !== "" ? value : undefined;
}

function numberOrNull(value: unknown): number | null {
    return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** A whole number of at least `least`; anything else is not one. */
function countOf(value: unknown, least = 0): number | undefined {
    return typeof value === "number" && Number.isInteger(value) && value >= least
        ? value
        : undefined;
}

function listRead<T>(value: unknown, read: (item: unknown) => T | undefined): T[] {
    if (!Array.isArray(value)) return [];
    return value.flatMap((item: unknown) => {
        const entry = read(item);
        return entry === undefined ? [] : [entry];
    });
}

function stateOf(value: unknown): HappyAgentSandboxState | undefined {
    return HAPPY_AGENT_SANDBOX_STATES.find((state) => state === value);
}

function idleOf(value: unknown): HappyAgentSandboxIdleAction | undefined {
    return value === "suspend" || value === "shutdown" ? value : undefined;
}

/** A tier from `GET /v0/sandboxes/tiers`; one without a machine or a price is left out. */
export function happyAgentSandboxTierRead(value: unknown): HappyAgentSandboxTier | undefined {
    const tier = recordOf(value);
    const id = textOf(tier?.id);
    const idle = idleOf(tier?.idle);
    const vcpus = countOf(tier?.vcpus, 1);
    const memoryMb = countOf(tier?.memoryMb, 1);
    const diskGb = countOf(tier?.diskGb, 1);
    const price = numberOrNull(tier?.pricePerMinuteMinor);
    const suspendedPrice = numberOrNull(tier?.suspendedPricePerMinuteMinor);
    const currency = textOf(tier?.currency);
    if (!tier || !id || !idle || !vcpus || !memoryMb || !diskGb) return undefined;
    if (price === null || price < 0 || !currency) return undefined;
    return {
        id,
        name: textOf(tier.name) ?? id,
        description: textOf(tier.description) ?? "",
        os: textOf(tier.os) ?? "",
        arch: textOf(tier.arch) ?? "",
        vcpus,
        memoryMb,
        diskGb,
        idle,
        suspendKeepsMemory: idle === "suspend" && tier.suspendKeepsMemory === true,
        maxRunMinutes: countOf(tier.maxRunMinutes, 1) ?? null,
        pricePerMinuteMinor: price,
        suspendedPricePerMinuteMinor:
            suspendedPrice !== null && suspendedPrice >= 0 ? suspendedPrice : null,
        currency: currency.toLowerCase(),
    };
}

/** A sandbox from `GET /v0/sandboxes`; one the page can't read is left out. */
export function happyAgentSandboxRead(value: unknown): HappyAgentSandbox | undefined {
    const sandbox = recordOf(value);
    const id = textOf(sandbox?.id);
    const tier = textOf(sandbox?.tier);
    const state = stateOf(sandbox?.state);
    if (!sandbox || !id || !tier || !state) return undefined;
    const createdAt = numberOrNull(sandbox.createdAt) ?? 0;
    const maxRunMinutes = countOf(sandbox.maxRunMinutes, 1) ?? null;
    const runOpen = state === "provisioning" || state === "running";
    return {
        id,
        name: textOf(sandbox.name) ?? id.slice(0, 8),
        tier,
        state,
        stateAt: numberOrNull(sandbox.stateAt) ?? createdAt,
        agentId: textOf(sandbox.agentId) ?? null,
        agentTitle: textOf(sandbox.agentTitle) ?? null,
        createdBy: textOf(sandbox.createdBy) ?? null,
        stoppedReason: runOpen ? null : (textOf(sandbox.stoppedReason) ?? null),
        billedMinutes: countOf(sandbox.billedMinutes) ?? 0,
        suspendedMinutes: countOf(sandbox.suspendedMinutes) ?? 0,
        chargedMinor: countOf(sandbox.chargedMinor) ?? 0,
        idleMinutes: countOf(sandbox.idleMinutes, 1) ?? HAPPY_AGENT_SANDBOX_IDLE_MINUTES_DEFAULT,
        lastUsedAt: numberOrNull(sandbox.lastUsedAt),
        idleAt: state === "running" ? numberOrNull(sandbox.idleAt) : null,
        maxRunMinutes,
        runEndsAt: runOpen && maxRunMinutes !== null ? numberOrNull(sandbox.runEndsAt) : null,
        canSuspend: sandbox.canSuspend === true,
        createdAt,
    };
}

/** The tier a sandbox was made of, when it is still offered. */
export function happyAgentSandboxTierOf(
    sandbox: HappyAgentSandbox,
    tiers: readonly HappyAgentSandboxTier[],
): HappyAgentSandboxTier | undefined {
    return tiers.find((tier) => tier.id === sandbox.tier);
}

/** Whether a sandbox has ended for good, so no action applies to it. */
export function happyAgentSandboxEnded(sandbox: Pick<HappyAgentSandbox, "state">): boolean {
    return sandbox.state === "stopped" || sandbox.state === "failed";
}

/**
 * The actions a reader who may control sandboxes is offered on this one; where
 * sandboxes are no longer offered, a suspended one can't be resumed.
 */
export function happyAgentSandboxActions(
    sandbox: HappyAgentSandbox,
    available: boolean,
): readonly HappyAgentSandboxAction[] {
    switch (sandbox.state) {
        case "running":
            return sandbox.canSuspend ? ["suspend", "stop"] : ["stop"];
        case "suspended":
            return available ? ["resume", "stop"] : ["stop"];
        case "provisioning":
            return ["stop"];
        case "stopped":
        case "failed":
            return [];
    }
}

/** Live first, newest first; then ended, most recently ended first. */
function sandboxCompare(left: HappyAgentSandbox, right: HappyAgentSandbox): number {
    const ended = Number(happyAgentSandboxEnded(left)) - Number(happyAgentSandboxEnded(right));
    if (ended !== 0) return ended;
    return happyAgentSandboxEnded(left)
        ? right.stateAt - left.stateAt
        : right.createdAt - left.createdAt;
}

/**
 * Whether the server offers Happy Sandboxes: its `GET /v0/config` flags list
 * them, or its `GET /v0/sandboxes` page says so. A page without `available`
 * comes from a server older than the flag, which offers them.
 */
export function happyAgentSandboxesAvailableRead(config: unknown, page: unknown): boolean {
    const flags = recordOf(recordOf(config)?.config)?.featureFlags;
    if (Array.isArray(flags) && flags.includes(FEATURE_FLAG)) return true;
    const available = recordOf(page)?.available;
    return typeof available === "boolean" ? available : true;
}

/**
 * How Settings › Compute shows sandboxes: the whole group where they are
 * offered, only the list of those left where they no longer are, and nothing
 * where none were ever made. Nothing is shown until the first answer says
 * which; a failed read is shown so it can be seen.
 */
export type HappyAgentSandboxesVisibility = "hidden" | "offered" | "withdrawn";

export function happyAgentSandboxesVisibility(
    snapshot: Pick<HappyAgentSandboxesSnapshot, "loading" | "error" | "available" | "sandboxes">,
): HappyAgentSandboxesVisibility {
    if (snapshot.loading) return "hidden";
    if (snapshot.error || snapshot.available) return "offered";
    return snapshot.sandboxes.length > 0 ? "withdrawn" : "hidden";
}

/** What `GET /v0/permissions` grants the reader over sandboxes. */
function accessRead(permissions: unknown): HappyAgentSandboxesAccess {
    const granted = recordOf(permissions)?.granted;
    const manage = Array.isArray(granted) && granted.includes(MANAGE_PERMISSION);
    return { control: manage, settings: manage };
}

function idleMinutesOf(value: unknown): number | undefined {
    const minutes = countOf(value);
    return minutes !== undefined &&
        minutes >= HAPPY_AGENT_SANDBOX_IDLE_MINUTES_MIN &&
        minutes <= HAPPY_AGENT_SANDBOX_IDLE_MINUTES_MAX
        ? minutes
        : undefined;
}

const sandboxPath = (sandboxId: string, action: HappyAgentSandboxAction): string =>
    `v0/sandboxes/${encodeURIComponent(sandboxId)}/${action}`;

function refusalStatus(error: unknown): number | undefined {
    return error instanceof HappyCloudRequestRefusal ? error.status : undefined;
}

export function happyAgentSandboxesStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync?: HappyAgentSync;
    /** The wall clock; `Date.now` unless a test gives another. */
    readonly now?: () => number;
}): HappyAgentSandboxesStore {
    const now = deps.now ?? Date.now;
    const store = createStore<HappyAgentSandboxesSnapshot>()(() => ({
        loading: true,
        available: true,
        now: now(),
        sandboxes: [],
        tiers: [],
        access: NO_ACCESS,
        idleMinutes: HAPPY_AGENT_SANDBOX_IDLE_MINUTES_DEFAULT,
        idleSaving: false,
        pending: NO_PENDING,
    }));
    const listeners = new Set<() => void>();
    let disposed = false;
    let reading = false;
    /** A hint arrived during a read, which may have been answered before it. */
    let readAgain = false;
    let follow: AbortController | undefined;
    let clock: ReturnType<typeof setInterval> | undefined;
    /** The idle limit sent and not yet answered; a read keeps showing it. */
    let idlePending: number | undefined;
    /** Actions answered and not yet read; the next read to land takes them off the rows. */
    const answered = new Set<string>();

    const set = (change: Partial<HappyAgentSandboxesSnapshot>): void => {
        store.setState(change, false);
    };

    const forget = (
        key: "stop" | "actionFailure" | "idleSaveError" | "actionNotice",
        change: Partial<HappyAgentSandboxesSnapshot> = {},
    ): void => {
        const { [key]: _closed, ...rest } = store.getState();
        store.setState({ ...rest, ...change }, true);
    };

    const pendingWithout = (
        sandboxIds: Iterable<string>,
    ): ReadonlyMap<string, HappyAgentSandboxAction> => {
        const current = store.getState().pending;
        const next = new Map(current);
        for (const sandboxId of sandboxIds) next.delete(sandboxId);
        return next.size === current.size ? current : next.size === 0 ? NO_PENDING : next;
    };

    const read = async (): Promise<void> => {
        const settled = [...answered];
        const [answer, catalog, permissions, config] = await Promise.all([
            deps.request("GET", "v0/sandboxes"),
            deps.request("GET", "v0/sandboxes/tiers"),
            deps.request("GET", "v0/permissions"),
            // Without the config, the page's own `available` decides.
            deps.request("GET", "v0/config").catch(() => undefined),
        ]);
        if (disposed) return;
        // Kept until a read lands, so one that failed leaves no row under way for good.
        for (const sandboxId of settled) answered.delete(sandboxId);
        const page = recordOf(answer);
        const available = happyAgentSandboxesAvailableRead(config, answer);
        const sandboxes = listRead(page?.sandboxes, happyAgentSandboxRead).sort(sandboxCompare);
        const tiers = listRead(recordOf(catalog)?.tiers, happyAgentSandboxTierRead);
        const access = accessRead(permissions);
        const idleMinutes =
            idleMinutesOf(page?.idleMinutes) ?? HAPPY_AGENT_SANDBOX_IDLE_MINUTES_DEFAULT;
        const current = store.getState();
        const { error: _cleared, stop, ...rest } = current;
        const present = (sandboxId: string): boolean =>
            sandboxes.some(
                (sandbox) => sandbox.id === sandboxId && !happyAgentSandboxEnded(sandbox),
            );
        store.setState(
            {
                ...rest,
                // A sandbox that ended elsewhere takes its confirmation with it, unless the stop is out.
                ...(stop && (stop.step === "stopping" || present(stop.sandboxId)) ? { stop } : {}),
                loading: false,
                available,
                now: now(),
                sandboxes: referencesPreserve(current.sandboxes, sandboxes),
                tiers: referencesPreserve(current.tiers, tiers),
                access:
                    current.access.control === access.control &&
                    current.access.settings === access.settings
                        ? current.access
                        : access,
                idleMinutes: idlePending ?? idleMinutes,
                idleSaving: idlePending !== undefined,
                pending: pendingWithout(settled),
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
            for await (const input of sync.follow({
                signal: active.signal,
                events: SANDBOX_EVENTS,
            })) {
                if (
                    input.kind === "bootstrap" ||
                    input.kind === "reconcile" ||
                    (input.kind === "update" && input.update.kind === "event")
                )
                    load();
            }
        })()
            .catch(() => undefined)
            .finally(() => {
                if (follow === active) follow = undefined;
            });
    };

    const watchStop = (): void => {
        retry.reset();
        follow?.abort();
        follow = undefined;
        if (clock !== undefined) clearInterval(clock);
        clock = undefined;
    };

    const sandboxOf = (sandboxId: string): HappyAgentSandbox | undefined =>
        store.getState().sandboxes.find((sandbox) => sandbox.id === sandboxId);

    /** Whether the reader may take `action` on this sandbox now. */
    const offered = (
        sandbox: HappyAgentSandbox | undefined,
        action: HappyAgentSandboxAction,
    ): sandbox is HappyAgentSandbox =>
        sandbox !== undefined &&
        store.getState().access.control &&
        happyAgentSandboxActions(sandbox, store.getState().available).includes(action);

    /** Suspends or resumes at once; the row shows it under way until the read after the answer. */
    const act = (sandboxId: string, action: "suspend" | "resume"): void => {
        const sandbox = sandboxOf(sandboxId);
        if (disposed || !offered(sandbox, action)) return;
        const snapshot = store.getState();
        if (snapshot.pending.has(sandboxId)) return;
        const pending = new Map(snapshot.pending);
        pending.set(sandboxId, action);
        const { actionFailure: _cleared, actionNotice: _replaced, ...rest } = snapshot;
        store.setState({ ...rest, pending }, true);
        const settle = (): void => {
            answered.add(sandboxId);
            load();
        };
        void deps
            .request("POST", sandboxPath(sandboxId, action), {
                mutationId: globalThis.crypto.randomUUID(),
            })
            .then(settle, (error: unknown) => {
                if (disposed) return;
                set({
                    pending: pendingWithout([sandboxId]),
                    ...(refusalStatus(error) === 404
                        ? {
                              actionNotice: t().desktop.sandboxes.noLongerListed({
                                  name: sandbox.name,
                              }),
                          }
                        : {
                              actionFailure: {
                                  sandboxId,
                                  name: sandbox.name,
                                  action,
                                  error: happyAgentUserError(error),
                              },
                          }),
                });
                load();
            });
    };

    return {
        get: () => store.getState(),
        subscribe(listener) {
            if (disposed) return () => undefined;
            listeners.add(listener);
            const unsubscribe = store.subscribe(listener);
            if (listeners.size === 1) {
                followStart();
                clock = setInterval(() => {
                    if (!disposed) set({ now: now() });
                }, CLOCK_INTERVAL_MS);
                load();
            }
            let released = false;
            return () => {
                if (released) return;
                released = true;
                unsubscribe();
                listeners.delete(listener);
                if (listeners.size === 0) watchStop();
            };
        },
        sandboxSuspend(sandboxId) {
            act(sandboxId, "suspend");
        },
        sandboxResume(sandboxId) {
            act(sandboxId, "resume");
        },
        sandboxStopOpen(sandboxId) {
            const sandbox = sandboxOf(sandboxId);
            if (disposed || !offered(sandbox, "stop")) return;
            if (store.getState().stop?.step === "stopping") return;
            set({
                stop: {
                    step: "confirming",
                    sandboxId,
                    name: sandbox.name,
                    mutationId: globalThis.crypto.randomUUID(),
                },
            });
        },
        sandboxStopClose() {
            const stop = store.getState().stop;
            if (disposed || !stop || stop.step === "stopping") return;
            forget("stop");
        },
        sandboxStop() {
            const stop = store.getState().stop;
            if (disposed || !stop || stop.step === "stopping") return;
            // A retry after a refusal sends the same mutation, so the stop is asked at most once.
            const stopping: HappyAgentSandboxStop = {
                step: "stopping",
                sandboxId: stop.sandboxId,
                name: stop.name,
                mutationId: stop.mutationId,
            };
            set({ stop: stopping, actionNotice: undefined });
            void deps
                .request("POST", sandboxPath(stop.sandboxId, "stop"), {
                    mutationId: stop.mutationId,
                })
                .then(
                    () => {
                        if (disposed || store.getState().stop !== stopping) return;
                        forget("stop");
                        load();
                    },
                    (error: unknown) => {
                        if (disposed || store.getState().stop !== stopping) return;
                        if (refusalStatus(error) === 404) {
                            forget("stop", {
                                actionNotice: t().desktop.sandboxes.noLongerListed({
                                    name: stop.name,
                                }),
                            });
                            load();
                            return;
                        }
                        set({
                            stop: {
                                ...stopping,
                                step: "failed",
                                error: happyAgentUserError(error),
                            },
                        });
                    },
                );
        },
        actionFailureDismiss() {
            if (disposed || !store.getState().actionFailure) return;
            forget("actionFailure");
        },
        idleMinutesUpdate(minutes) {
            const snapshot = store.getState();
            if (disposed || !snapshot.available || !snapshot.access.settings) return;
            if (snapshot.idleMinutes === minutes) return;
            if (idleMinutesOf(minutes) === undefined) return;
            idlePending = minutes;
            const { idleSaveError: _cleared, ...rest } = snapshot;
            store.setState({ ...rest, idleMinutes: minutes, idleSaving: true }, true);
            void deps
                .request("PUT", "v0/sandboxes/settings", {
                    idleMinutes: minutes,
                    mutationId: globalThis.crypto.randomUUID(),
                })
                .then(
                    () => undefined,
                    (error: unknown) => {
                        if (!disposed && idlePending === minutes)
                            set({ idleSaveError: happyAgentUserError(error) });
                    },
                )
                .finally(() => {
                    if (idlePending === minutes) idlePending = undefined;
                    if (disposed) return;
                    // Shows the server's limit again, whichever way it went.
                    if (listeners.size === 0) set({ idleSaving: false });
                    load();
                });
        },
        [Symbol.dispose]() {
            disposed = true;
            watchStop();
            listeners.clear();
        },
    };
}

const INERT_SNAPSHOT: HappyAgentSandboxesSnapshot = {
    loading: false,
    available: false,
    now: 0,
    sandboxes: [],
    tiers: [],
    access: NO_ACCESS,
    idleMinutes: HAPPY_AGENT_SANDBOX_IDLE_MINUTES_DEFAULT,
    idleSaving: false,
    pending: NO_PENDING,
};

/** Where there are no Happy Cloud sandboxes: it lists nothing and never changes. */
export const happyAgentSandboxesStoreNoop: HappyAgentSandboxesStore = {
    get: () => INERT_SNAPSHOT,
    subscribe: () => () => undefined,
    sandboxSuspend: () => undefined,
    sandboxResume: () => undefined,
    sandboxStopOpen: () => undefined,
    sandboxStopClose: () => undefined,
    sandboxStop: () => undefined,
    actionFailureDismiss: () => undefined,
    idleMinutesUpdate: () => undefined,
    [Symbol.dispose]: () => undefined,
};
