import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyAgentProviderTokenCounts } from "../happyAgent/happyAgentProviderUsageStore.js";
import type {
    HappyAgentAutomatonId,
    HappyAgentAutomatonModelUsage,
    HappyAgentAutomatonSpanUsage,
    HappyAgentAutomatonUsage,
    HappyAgentAutomatonUsageSnapshot,
    HappyAgentAutomatonUsageSpan,
    HappyAgentAutomatonUsageStore,
} from "./automatonTypes.js";

/** How often a followed automaton's usage is read again. */
const POLL_INTERVAL_MS = 5_000;

const SPANS: readonly HappyAgentAutomatonUsageSpan[] = ["hour", "day", "week", "total"];

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

function count(value: unknown): number {
    return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;
}

function countsRead(value: unknown): HappyAgentProviderTokenCounts | undefined {
    const counts = recordOf(value);
    if (!counts) return undefined;
    return {
        inputTokens: count(counts.input),
        outputTokens: count(counts.output),
        cacheReadTokens: count(counts.cacheRead),
        cacheWriteTokens: count(counts.cacheWrite),
    };
}

/**
 * `{ [provider]: { [model]: { input?, output?, cacheRead?, cacheWrite?, ... } } }`;
 * a field not recorded counts nothing, and `{}` is a span that spent nothing.
 */
function spanRead(value: unknown): HappyAgentAutomatonSpanUsage {
    const models: HappyAgentAutomatonModelUsage[] = [];
    for (const [providerId, byModel] of Object.entries(recordOf(value) ?? {}))
        for (const [modelId, fields] of Object.entries(recordOf(byModel) ?? {})) {
            const counts = countsRead(fields);
            if (!counts) continue;
            const totalTokens =
                counts.inputTokens +
                counts.outputTokens +
                counts.cacheReadTokens +
                counts.cacheWriteTokens;
            if (totalTokens > 0) models.push({ providerId, modelId, counts, totalTokens });
        }
    models.sort((left, right) => right.totalTokens - left.totalTokens);
    return {
        totalTokens: models.reduce((total, model) => total + model.totalTokens, 0),
        models,
    };
}

/**
 * `GET /v0/automata/{id}/usage` as the client models it: `{ usage: { hour,
 * day, week, total }, running }`, each span the usage tree the other usage
 * routes answer, for the automaton's root agent and its whole tree, and
 * whether any agent in that tree has a run going.
 */
export function happyAgentAutomatonUsageRead(answer: unknown): {
    readonly usage: HappyAgentAutomatonUsage;
    readonly running: boolean;
} {
    const body = recordOf(answer);
    const usage = recordOf(body?.usage);
    if (!body || !usage || typeof body.running !== "boolean")
        throw new Error("Happy Cloud answered without the automaton's usage.");
    return {
        usage: {
            hour: spanRead(usage.hour),
            day: spanRead(usage.day),
            week: spanRead(usage.week),
            total: spanRead(usage.total),
        },
        running: body.running,
    };
}

/** Whether two reads say the same, so an unchanged one keeps its object. */
function usageSame(left: HappyAgentAutomatonUsage, right: HappyAgentAutomatonUsage): boolean {
    return SPANS.every((span) => {
        const a = left[span];
        const b = right[span];
        return (
            a.totalTokens === b.totalTokens &&
            a.models.length === b.models.length &&
            a.models.every((model, index) => {
                const other = b.models[index];
                return (
                    other !== undefined &&
                    model.providerId === other.providerId &&
                    model.modelId === other.modelId &&
                    model.counts.inputTokens === other.counts.inputTokens &&
                    model.counts.outputTokens === other.counts.outputTokens &&
                    model.counts.cacheReadTokens === other.counts.cacheReadTokens &&
                    model.counts.cacheWriteTokens === other.counts.cacheWriteTokens
                );
            })
        );
    });
}

const noop = () => undefined;

/** Whether the window that shows it is out of sight, where reading can wait. */
function windowHidden(): boolean {
    return (
        (globalThis as { document?: { visibilityState?: string } }).document?.visibilityState ===
        "hidden"
    );
}

/**
 * One automaton's usage, read when first followed and every few seconds while
 * followed and its window is visible. A `404` stops the reads: the server has
 * no such route, or the automaton is hidden from the reader, which `missing`
 * checks.
 */
export function automatonUsageStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly automatonId: HappyAgentAutomatonId;
    readonly missing?: () => void;
}): HappyAgentAutomatonUsageStore & {
    /** Reads it again now while followed, such as right after a stop. */
    refresh(): void;
    [Symbol.dispose](): void;
} {
    const listeners = new Set<() => void>();
    let snapshot: HappyAgentAutomatonUsageSnapshot = { usage: null, running: null, error: null };
    /** A read on its way, and whether another was asked for meanwhile. */
    let reading: { again: boolean } | undefined;
    let following: AbortController | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let unsupported = false;
    let disposed = false;
    const path = `v0/automata/${encodeURIComponent(deps.automatonId)}/usage`;

    const publish = (next: HappyAgentAutomatonUsageSnapshot): void => {
        if (
            next.usage === snapshot.usage &&
            next.running === snapshot.running &&
            next.error === snapshot.error
        )
            return;
        snapshot = next;
        for (const listener of listeners) listener();
    };

    const schedule = (signal: AbortSignal): void => {
        if (signal.aborted || unsupported) return;
        timer = setTimeout(() => {
            timer = undefined;
            if (windowHidden()) schedule(signal);
            else read(signal);
        }, POLL_INTERVAL_MS);
    };

    function read(signal: AbortSignal): void {
        if (reading) {
            reading.again = true;
            return;
        }
        const entry = { again: false };
        reading = entry;
        if (timer !== undefined) clearTimeout(timer);
        timer = undefined;
        const settled = () => {
            if (reading === entry) reading = undefined;
            if (signal.aborted) return;
            if (entry.again) read(signal);
            else schedule(signal);
        };
        void deps.request("GET", path, undefined, undefined, signal).then(
            (answer) => {
                if (signal.aborted) return settled();
                try {
                    const read = happyAgentAutomatonUsageRead(answer);
                    publish({
                        usage:
                            snapshot.usage && usageSame(snapshot.usage, read.usage)
                                ? snapshot.usage
                                : read.usage,
                        running: read.running,
                        error: null,
                    });
                } catch (error) {
                    publish({ ...snapshot, error: happyAgentUserError(error) });
                }
                settled();
            },
            (error: unknown) => {
                if (
                    !signal.aborted &&
                    error instanceof HappyCloudRequestRefusal &&
                    error.status === 404
                ) {
                    unsupported = true;
                    if (reading === entry) reading = undefined;
                    deps.missing?.();
                    return;
                }
                if (!signal.aborted) publish({ ...snapshot, error: happyAgentUserError(error) });
                settled();
            },
        );
    }

    return {
        get: () => snapshot,
        subscribe(listener) {
            if (disposed) return noop;
            listeners.add(listener);
            if (!following) {
                following = new AbortController();
                if (!unsupported) read(following.signal);
            }
            return () => {
                listeners.delete(listener);
                if (listeners.size > 0) return;
                // Nobody shows it: it is read again when someone does.
                following?.abort();
                following = undefined;
                reading = undefined;
                if (timer !== undefined) clearTimeout(timer);
                timer = undefined;
            };
        },
        refresh() {
            if (!disposed && !unsupported && following) read(following.signal);
        },
        [Symbol.dispose]() {
            disposed = true;
            following?.abort();
            following = undefined;
            if (timer !== undefined) clearTimeout(timer);
            timer = undefined;
            listeners.clear();
        },
    };
}
