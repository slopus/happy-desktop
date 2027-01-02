import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentNetworkFailed } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { UserError } from "../types.js";
import { questFollowCreate } from "./questFollow.js";

/** How long a request may go without a sign of life before it is given up. */
const SILENCE_MS = 15_000;
/** How often that doubles while the same request keeps getting no answer: a minute at most. */
const DOUBLED_MOST = 2;
/** How long one may have been silent when the connection is made anew, and still be waited for. */
const RECONNECT_SILENCE_MS = 1_000;
/** How fast a file is expected to go up at first: how much of it was sent is not told. */
const UPLOAD_BYTES_PER_MS = 64;

/** Nothing came back in time, so nobody can say whether the server did what it was asked. */
class QuestRequestSilence extends UserError {
    constructor(
        /** The connection it was sent on went; its time was not up. */
        readonly dropped: boolean,
    ) {
        super(happyAgentNetworkFailed(), "timed_out");
        this.name = "QuestRequestSilence";
    }
}

/** Whether a request got no answer at all, which is no refusal. */
export const questRequestSilent = (error: unknown): boolean => error instanceof QuestRequestSilence;

/** One request on its way. */
interface Waiting {
    /** When it last gave a sign of life. */
    heardAt: number;
    readonly drop: () => void;
}

/**
 * Has no request of quests wait for good. Each surface makes one read at a
 * time and the reader's changes go one after another, so one that is never
 * answered would hold back all that come after it.
 *
 * It counts silence, not the whole time: an answer that keeps arriving is left
 * alone however slow it is. One given up is aborted, and what it may answer
 * after that reaches nobody. The same request made again gets more time, for a
 * server that is slow to begin. One that is silent as the connection is made
 * anew was sent on the one that went, and is given up at once.
 *
 * A read is made again here, once, before anybody hears of it; a write is its
 * sender's to send again, under the same mutation ID.
 */
export function questRequestCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
}): { readonly request: HappyCloudRequest; [Symbol.dispose](): void } {
    /** How often in a row each request got no answer. */
    const unanswered = new Map<string, number>();
    const waiting = new Set<Waiting>();
    /** All on their way, those too whose silence says nothing. */
    const open = new Set<AbortController>();
    let disposed = false;

    const once: HappyCloudRequest = async (method, path, body, headers, signal, progress) => {
        signal?.throwIfAborted();
        if (disposed) throw new DOMException("The connection was let go of.", "AbortError");
        const upload = body instanceof Blob;
        // The parts of a file go to one address, as does what is asked of it between them. How
        // slow they go is the line's, so what one part needed the next ones get from the start.
        const part = upload && body.size > 0;
        const key = `${method} ${path}${part ? " part" : ""}`;
        const times = unanswered.get(key) ?? 0;
        const limit =
            (SILENCE_MS + (upload ? body.size / UPLOAD_BYTES_PER_MS : 0)) *
            2 ** Math.min(times, DOUBLED_MOST);
        const own = new AbortController();
        let timer: ReturnType<typeof setTimeout> | undefined;
        let stop!: () => void;
        // Raced as well as aborted: not everything below hears an abort at once.
        const stopped = new Promise<never>((_, reject) => {
            stop = () => reject(own.signal.aborted ? own.signal.reason : signal?.reason);
            own.signal.addEventListener("abort", stop, { once: true });
            signal?.addEventListener("abort", stop, { once: true });
        });
        const one: Waiting = {
            heardAt: Date.now(),
            drop: () => own.abort(new QuestRequestSilence(true)),
        };
        const heard = (): void => {
            one.heardAt = Date.now();
            clearTimeout(timer);
            timer = setTimeout(() => {
                unanswered.set(key, times + 1);
                own.abort(new QuestRequestSilence(false));
            }, limit);
        };
        // How far a file got is not told, so its silence says nothing.
        if (!upload) waiting.add(one);
        open.add(own);
        heard();
        try {
            const answer = await Promise.race([
                deps.request(
                    method,
                    path,
                    body,
                    headers,
                    signal ? AbortSignal.any([signal, own.signal]) : own.signal,
                    () => {
                        if (own.signal.aborted || signal?.aborted) return;
                        heard();
                        progress?.();
                    },
                ),
                stopped,
            ]);
            if (!part) unanswered.delete(key);
            // The answer began and broke off: the write is done, but nobody knows what came of it.
            if (answer === undefined && method !== "GET")
                throw new UserError(happyAgentNetworkFailed(), "offline");
            return answer;
        } catch (error) {
            // Refused is answered too.
            if (!part && !own.signal.aborted && !signal?.aborted) unanswered.delete(key);
            throw error;
        } finally {
            clearTimeout(timer);
            waiting.delete(one);
            open.delete(own);
            signal?.removeEventListener("abort", stop);
        }
    };

    const follow = questFollowCreate({
        sync: deps.sync,
        concerns: () => false,
        read: () => Promise.resolve("done"),
        connected(connected) {
            if (!connected) return;
            const since = Date.now() - RECONNECT_SILENCE_MS;
            for (const one of waiting) if (one.heardAt <= since) one.drop();
        },
    });
    follow.start();

    return {
        async request(...asked) {
            const [method, , , , signal] = asked;
            for (let silent = 0; ; ) {
                try {
                    return await once(...asked);
                } catch (error) {
                    if (
                        method !== "GET" ||
                        signal?.aborted ||
                        !(error instanceof QuestRequestSilence)
                    )
                        throw error;
                    if (!error.dropped && (silent += 1) > 1) throw error;
                }
            }
        },
        [Symbol.dispose]() {
            disposed = true;
            follow.stop();
            for (const own of open)
                own.abort(new DOMException("The connection was let go of.", "AbortError"));
        },
    };
}
