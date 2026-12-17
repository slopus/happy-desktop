/**
 * When one message came in while its conversation was followed live, on the
 * monotonic clock (`performance.now()`). The object is the arrival's identity:
 * a surface plays it once per object, and a send keeps the same one when the
 * server's copy of it replaces the local one.
 */
export interface ConversationArrival {
    readonly at: number;
}

/** One row as `ConversationArrivals.follow` reads it. */
export interface ConversationArrivalRow {
    /** The message row's key, as the surface keys the row. */
    readonly key: string;
    /** The send it came from, so its server copy keeps the local copy's arrival. */
    readonly mutation?: string;
    /** A row only this window holds yet, such as a send on its way. */
    readonly local: boolean;
}

/** How long an arrival is kept after it happened; a surface plays only fresh ones. */
const ARRIVAL_KEPT_MS = 10_000;
const NO_ARRIVALS: ReadonlyMap<string, ConversationArrival> = new Map();

/**
 * The live arrivals of one conversation's messages, by row key, so a surface
 * can play a message's arrival once and only for a message that just came.
 *
 * Only the end of a conversation grows live. Each follow walks back from the
 * end past this window's own sends, stamps the server's rows it has not seen,
 * and stops at the first it has; history read in above is never walked.
 * Whether a change is live is the store's to say: a read that brought the
 * conversation's first messages, or caught it up after a gap, brings history,
 * and its rows are only taken note of.
 */
export interface ConversationArrivals {
    follow(
        length: number,
        rowOf: (index: number) => ConversationArrivalRow | undefined,
        live: boolean,
    ): ReadonlyMap<string, ConversationArrival>;
}

export function conversationArrivalsCreate(
    now: () => number = () => performance.now(),
): ConversationArrivals {
    /** The server's rows taken note of; this window's own sends are not among them. */
    const known = new Set<string>();
    /** This window's own rows already stamped, so a send held up for long is not stamped again. */
    const sent = new Set<string>();
    /** Arrivals by the send they came from, or by a local row's key when it names none. */
    const sends = new Map<string, ConversationArrival>();
    let arrivals = NO_ARRIVALS;
    return {
        follow(length, rowOf, live) {
            let added: [string, ConversationArrival][] | undefined;
            for (let index = length - 1; index >= 0; index -= 1) {
                const row = rowOf(index);
                if (row === undefined) continue;
                if (known.has(row.key)) {
                    if (live) break;
                    continue;
                }
                if (!row.local) known.add(row.key);
                if (sent.has(row.key) || !live) continue;
                if (row.local) sent.add(row.key);
                const send = row.mutation ?? (row.local ? row.key : undefined);
                let arrival = send === undefined ? undefined : sends.get(send);
                if (arrival === undefined) {
                    arrival = { at: now() };
                    if (send !== undefined) sends.set(send, arrival);
                }
                if (arrivals.get(row.key) !== arrival) (added ??= []).push([row.key, arrival]);
            }
            if (added === undefined) return arrivals;
            const horizon = now() - ARRIVAL_KEPT_MS;
            const next = new Map<string, ConversationArrival>();
            for (const [key, arrival] of arrivals)
                if (arrival.at >= horizon) next.set(key, arrival);
            for (const [key, arrival] of added) next.set(key, arrival);
            arrivals = next;
            return arrivals;
        },
    };
}
