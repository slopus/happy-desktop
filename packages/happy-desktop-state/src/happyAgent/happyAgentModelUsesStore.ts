/**
 * Which model configurations the person sends with most, kept on this client
 * only, so the model picker can offer the top few as quick picks.
 *
 * A configuration is an account, its model, and the effort a message went out
 * on. Each send counts once. Following the state principles, the constructor
 * opens nothing: it reads the host's record once, and writes back on each use.
 */
import type { HappyAgentThinkingLevel } from "./happyAgentTypes.js";

/** One configuration a message was sent with. */
export interface HappyAgentModelUse {
    readonly providerId: string;
    readonly modelId: string;
    readonly effort?: HappyAgentThinkingLevel;
}

export interface HappyAgentModelUseCount extends HappyAgentModelUse {
    readonly count: number;
}

/** The tally, in the order each configuration was first used. */
export interface HappyAgentModelUsesDocument {
    readonly version: 1;
    readonly uses: readonly HappyAgentModelUseCount[];
}

/**
 * Where the tally is kept. The state package never names a storage medium: the
 * host supplies one, and omitting it keeps the tally for this window only.
 */
export interface HappyAgentModelUsesPersistence {
    read(): HappyAgentModelUsesDocument | undefined;
    write(document: HappyAgentModelUsesDocument): void;
}

export interface HappyAgentModelUsesStore {
    get(): HappyAgentModelUsesDocument;
    subscribe(listener: () => void): () => void;
    /** Counts one message sent with this configuration. */
    modelUseRecord(use: HappyAgentModelUse): void;
}

const EMPTY: HappyAgentModelUsesDocument = { version: 1, uses: [] };

function useSame(left: HappyAgentModelUse, right: HappyAgentModelUse) {
    return (
        left.providerId === right.providerId &&
        left.modelId === right.modelId &&
        left.effort === right.effort
    );
}

/**
 * A stored record read back. It comes from the host's storage, which a person
 * can edit by hand, so an entry this version does not understand is dropped.
 */
function documentParse(value: unknown): HappyAgentModelUsesDocument | undefined {
    if (typeof value !== "object" || value === null) return undefined;
    const record = value as { version?: unknown; uses?: unknown };
    if (record.version !== 1 || !Array.isArray(record.uses)) return undefined;
    const uses: HappyAgentModelUseCount[] = [];
    for (const entry of record.uses as unknown[]) {
        if (typeof entry !== "object" || entry === null) continue;
        const use = entry as Record<string, unknown>;
        if (
            typeof use.providerId !== "string" ||
            typeof use.modelId !== "string" ||
            typeof use.count !== "number" ||
            !(use.count > 0) ||
            (use.effort !== undefined && typeof use.effort !== "string")
        )
            continue;
        uses.push({
            providerId: use.providerId,
            modelId: use.modelId,
            ...(use.effort === undefined ? {} : { effort: use.effort as HappyAgentThinkingLevel }),
            count: use.count,
        });
    }
    return { version: 1, uses };
}

export function happyAgentModelUsesStoreCreate(
    persistence?: HappyAgentModelUsesPersistence,
): HappyAgentModelUsesStore {
    let snapshot: HappyAgentModelUsesDocument = (() => {
        try {
            return documentParse(persistence?.read()) ?? EMPTY;
        } catch {
            return EMPTY;
        }
    })();
    const listeners = new Set<() => void>();
    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
        modelUseRecord(use) {
            const known = snapshot.uses.some((entry) => useSame(entry, use));
            snapshot = {
                version: 1,
                uses: known
                    ? snapshot.uses.map((entry) =>
                          useSame(entry, use) ? { ...entry, count: entry.count + 1 } : entry,
                      )
                    : [
                          ...snapshot.uses,
                          {
                              providerId: use.providerId,
                              modelId: use.modelId,
                              ...(use.effort === undefined ? {} : { effort: use.effort }),
                              count: 1,
                          },
                      ],
            };
            try {
                persistence?.write(snapshot);
            } catch {
                // Storage the host refused still counts for this window.
            }
            for (const listener of listeners) listener();
        },
    };
}

/**
 * The most used configurations the catalog can still serve, most used first,
 * then gathered by model: a model's other efforts follow its most used one,
 * so a model sits in one place however its efforts rank. Ties keep the order
 * each was first used, so the list does not shuffle between equal counts.
 */
export function happyAgentModelUsesTop(
    document: HappyAgentModelUsesDocument,
    available: (use: HappyAgentModelUse) => boolean,
    limit = 3,
): readonly HappyAgentModelUse[] {
    const top = document.uses
        .map((use, index) => ({ use, index }))
        .filter((entry) => available(entry.use))
        .sort((left, right) => right.use.count - left.use.count || left.index - right.index)
        .slice(0, limit)
        .map((entry) => entry.use);
    const families = new Map<string, HappyAgentModelUse[]>();
    for (const use of top) {
        const key = `${use.providerId}\n${use.modelId}`;
        const family = families.get(key) ?? [];
        family.push({
            providerId: use.providerId,
            modelId: use.modelId,
            ...(use.effort === undefined ? {} : { effort: use.effort }),
        });
        families.set(key, family);
    }
    return [...families.values()].flat();
}
