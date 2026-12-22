/**
 * Which model configurations the person sends with most, kept on this client
 * only, so the model picker can offer the top few as quick picks.
 *
 * A configuration is an account, its model, and the effort a message went out
 * on. Each send adds one to its score, and every score halves every
 * `HAPPY_AGENT_MODEL_USE_HALF_LIFE_MS`: the exponentially decayed count that
 * "trending" lists use. A model sent with heavily today climbs past one that
 * was used a lot last month, and one left alone fades. Following the state
 * principles, the constructor opens nothing: it reads the host's record once,
 * then again before each use it writes back, since every window on one Happy
 * Agent counts in the same record.
 */
import type { HappyAgentThinkingLevel } from "./happyAgentTypes.js";

/** One configuration a message was sent with. */
export interface HappyAgentModelUse {
    readonly providerId: string;
    readonly modelId: string;
    readonly effort?: HappyAgentThinkingLevel;
}

/** How long a send takes to count half as much: three days. */
export const HAPPY_AGENT_MODEL_USE_HALF_LIFE_MS = 3 * 24 * 60 * 60 * 1000;

/**
 * A version 1 record kept lifetime counts. Those are dropped: each entry
 * starts over with the score of its place among them, most used first, as if
 * sent `LIFETIME_SEED_AGE_MS` before the upgrade. The order carries over and
 * fresh use overtakes it within a day or so.
 */
const LIFETIME_SEED_SCORES = [50, 30, 20];
const LIFETIME_SEED_SCORE_REST = 10;
const LIFETIME_SEED_AGE_MS = 5 * 60 * 60 * 1000;

export interface HappyAgentModelUseScore extends HappyAgentModelUse {
    /** The decayed count as of `at`. */
    readonly score: number;
    /** When `score` was last brought up to date, in epoch milliseconds. */
    readonly at: number;
}

/** The tally, in the order each configuration was first used. */
export interface HappyAgentModelUsesDocument {
    readonly version: 2;
    readonly uses: readonly HappyAgentModelUseScore[];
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

const EMPTY: HappyAgentModelUsesDocument = { version: 2, uses: [] };

/** A use's score carried forward to `now`. */
export function happyAgentModelUseScoreAt(use: HappyAgentModelUseScore, now: number): number {
    return use.score * 2 ** (-Math.max(0, now - use.at) / HAPPY_AGENT_MODEL_USE_HALF_LIFE_MS);
}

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
function documentParse(value: unknown, now: number): HappyAgentModelUsesDocument | undefined {
    if (typeof value !== "object" || value === null) return undefined;
    const record = value as { version?: unknown; uses?: unknown };
    if ((record.version !== 1 && record.version !== 2) || !Array.isArray(record.uses))
        return undefined;
    const entries = record.uses as unknown[];
    const lifetimeCount = (entry: unknown) => {
        const count = (entry as { count?: unknown } | null)?.count;
        return typeof count === "number" && count > 0 ? count : 0;
    };
    // Each version 1 entry's place by count; sorting is stable, so a tie keeps first use first.
    const lifetimeRank = new Map(
        entries
            .map((entry, index) => ({ count: lifetimeCount(entry), index }))
            .sort((left, right) => right.count - left.count)
            .map(({ index }, rank) => [index, rank]),
    );
    const uses: HappyAgentModelUseScore[] = [];
    for (const [index, entry] of entries.entries()) {
        if (typeof entry !== "object" || entry === null) continue;
        const use = entry as Record<string, unknown>;
        if (
            typeof use.providerId !== "string" ||
            typeof use.modelId !== "string" ||
            (use.effort !== undefined && typeof use.effort !== "string")
        )
            continue;
        const scored =
            record.version === 1
                ? lifetimeCount(use) > 0
                    ? {
                          score:
                              LIFETIME_SEED_SCORES[lifetimeRank.get(index) ?? Infinity] ??
                              LIFETIME_SEED_SCORE_REST,
                          at: now - LIFETIME_SEED_AGE_MS,
                      }
                    : undefined
                : typeof use.score === "number" &&
                    use.score > 0 &&
                    typeof use.at === "number" &&
                    Number.isFinite(use.at)
                  ? { score: use.score, at: use.at }
                  : undefined;
        if (scored === undefined) continue;
        uses.push({
            providerId: use.providerId,
            modelId: use.modelId,
            ...(use.effort === undefined ? {} : { effort: use.effort as HappyAgentThinkingLevel }),
            ...scored,
        });
    }
    return { version: 2, uses };
}

export function happyAgentModelUsesStoreCreate(
    persistence?: HappyAgentModelUsesPersistence,
    clock: () => number = Date.now,
): HappyAgentModelUsesStore {
    const stored = (): HappyAgentModelUsesDocument | undefined => {
        try {
            return documentParse(persistence?.read(), clock());
        } catch {
            return undefined;
        }
    };
    let snapshot: HappyAgentModelUsesDocument = stored() ?? EMPTY;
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
            const now = clock();
            // What another window counted since; a host that kept nothing leaves this window's own.
            const { uses } = stored() ?? snapshot;
            const known = uses.some((entry) => useSame(entry, use));
            snapshot = {
                version: 2,
                uses: known
                    ? uses.map((entry) =>
                          useSame(entry, use)
                              ? {
                                    ...entry,
                                    score: happyAgentModelUseScoreAt(entry, now) + 1,
                                    at: now,
                                }
                              : entry,
                      )
                    : [
                          ...uses,
                          {
                              providerId: use.providerId,
                              modelId: use.modelId,
                              ...(use.effort === undefined ? {} : { effort: use.effort }),
                              score: 1,
                              at: now,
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

/** Where the catalog puts one configuration, which decides where its quick pick sits. */
export interface HappyAgentModelUsePlace {
    /** The family its provider belongs to, such as Claude; a family's picks sit together. */
    readonly family: string;
    /** The model's place in its family as the catalog lists it, strongest first. */
    readonly model: number;
    /** The effort's place among the model's own, least to most. */
    readonly effort: number;
    /** The account's place in the catalog, which settles one model served by two accounts. */
    readonly account: number;
}

/**
 * The configurations with the highest decayed score at `now` that the catalog
 * can still serve, gathered by family. Families are ordered by their top
 * pick, so the family the person reaches for most lately leads. Inside a family the picks read strongest
 * first whatever their counts: the catalog's model order, then the higher
 * effort of one model. Ties in use keep the order each was first used, so the
 * list does not shuffle between equal counts.
 *
 * `place` answers where the catalog puts a configuration, and nothing for one
 * it can no longer serve.
 */
export function happyAgentModelUsesTop(
    document: HappyAgentModelUsesDocument,
    place: (use: HappyAgentModelUse) => HappyAgentModelUsePlace | undefined,
    limit = 3,
    now = Date.now(),
): readonly HappyAgentModelUse[] {
    const top = document.uses
        .flatMap((use, index) => {
            const placed = place(use);
            return placed === undefined
                ? []
                : [{ use, index, score: happyAgentModelUseScoreAt(use, now), place: placed }];
        })
        .sort((left, right) => right.score - left.score || left.index - right.index)
        .slice(0, limit);
    const families = new Map<string, (typeof top)[number][]>();
    for (const entry of top) {
        const family = families.get(entry.place.family) ?? [];
        family.push(entry);
        families.set(entry.place.family, family);
    }
    return [...families.values()].flatMap((family) =>
        family
            // The family arrives most used first; sorting is stable, so that order settles a tie.
            .sort(
                (left, right) =>
                    left.place.model - right.place.model ||
                    right.place.effort - left.place.effort ||
                    left.place.account - right.place.account,
            )
            .map(({ use }) => ({
                providerId: use.providerId,
                modelId: use.modelId,
                ...(use.effort === undefined ? {} : { effort: use.effort }),
            })),
    );
}
