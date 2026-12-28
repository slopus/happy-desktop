import type { Session } from "electron";
import { cloudStreamWatch } from "../shared/cloudStreamWatch";

/** What a request needs of an Electron session. */
type CloudSession = Pick<Session, "fetch" | "resolveProxy" | "closeAllConnections">;

/** One request, from being sent to the end of its answer's body. */
interface CloudRequest {
    /**
     * Whether an answer or more of one is being waited for, which a limit here always ends.
     * Otherwise its reader is busy with what came, or left without a word.
     */
    waiting: boolean;
    /** Since when that is so, or since the last bytes. */
    since: number;
}

/** One session, with connections of its own. */
interface CloudSlot {
    readonly name: string;
    readonly requests: Set<CloudRequest>;
}

/** A request unanswered this long says its connection may be dead. */
const SUSPECT_MS = 8_000;
/** How long a page's read may take when asked again. */
const PAGE_RETRY_MS = 30_000;
/** Any other read: longer than the onboarding's long poll, and than a server gives a computer. */
const READ_MS = 75_000;
const WRITE_MS = 30_000;
/** How long an answer that began may go without another byte. */
const BODY_SILENCE_MS = 30_000;
/** An answer nobody asked more of for this long was left without a word. */
const LEFT_MS = 10 * 60_000;
/** How long requests wait for a session's old connections to be closed. */
const CLOSE_MS = 1_000;

/** Chromium's words for a connection that failed, rather than a name or a network not found. */
const CONNECTION_FAILED =
    /net::ERR_(?:CONNECTION_|EMPTY_RESPONSE|HTTP2_|NETWORK_CHANGED|QUIC_|SOCKET_|SSL_PROTOCOL_ERROR|TIMED_OUT)/u;

export interface CloudNetwork {
    /** Answers, fails or gives up: no request through it waits for good. */
    readonly fetch: typeof globalThis.fetch;
    /** The same for what a person watches load: a quiet read is soon asked again on a new connection. */
    readonly pageFetch: typeof globalThis.fetch;
    readonly resolveProxy: (url: string) => Promise<string>;
}

/**
 * How this process reaches Happy Cloud. Chromium keeps one HTTP/2 connection to a server and
 * sends every request on it. One that broke without closing, as after a network drop, is reused
 * all the same: each request on it hangs, or fails with `ERR_HTTP2_PROTOCOL_ERROR`, until the app
 * is quit. So when a request says its connection is dead, the ones after it go out on another
 * session, which has connections of its own. Streams that are well stay where they are: only a
 * session with nothing going on is closed and used again, and with none a new one is made.
 */
export function cloudNetworkCreate(sessionOf: (name: string) => CloudSession): CloudNetwork {
    let current: CloudSlot = { name: "happy-cloud", requests: new Set() };
    /** A session used again gets a slot of its own, so what is left of its old requests says nothing. */
    const slots = [current];
    /** Settles once the session in use has none of its old connections left. */
    let ready: Promise<unknown> = Promise.resolve();

    const idle = (slot: CloudSlot): boolean => {
        for (const request of slot.requests)
            if (!request.waiting && Date.now() - request.since >= LEFT_MS)
                slot.requests.delete(request);
        return slot.requests.size === 0;
    };

    /** Leaves the session a failed request used, unless another request already did. */
    const slotLeave = (used: CloudSlot): void => {
        if (used !== current) return;
        const free = slots.findIndex((slot) => slot !== used && idle(slot));
        const next = slots[free];
        if (!next) {
            current = { name: `happy-cloud-${String(slots.length + 1)}`, requests: new Set() };
            slots.push(current);
            return;
        }
        current = { name: next.name, requests: new Set() };
        slots[free] = current;
        ready = Promise.race([
            sessionOf(next.name)
                .closeAllConnections()
                .catch(() => undefined),
            new Promise((resolve) => setTimeout(resolve, CLOSE_MS)),
        ]);
    };

    const attempt = async (
        input: string | Request,
        init: RequestInit | undefined,
        answerMs: number,
    ): Promise<Response> => {
        await ready;
        const used = current;
        const request: CloudRequest = { waiting: true, since: Date.now() };
        used.requests.add(request);
        const given = new AbortController();
        const timer = setTimeout(
            () =>
                given.abort(
                    new DOMException("Happy Cloud did not answer in time.", "TimeoutError"),
                ),
            answerMs,
        );
        const failed = (error: unknown): void => {
            // A caller that gave up after as long a silence says as much as the limits here.
            if (
                given.signal.aborted ||
                connectionFailed(error) ||
                (request.waiting && Date.now() - request.since >= SUSPECT_MS)
            )
                slotLeave(used);
        };
        const asked = init?.signal ?? (input instanceof Request ? input.signal : undefined);
        try {
            const response = await sessionOf(used.name).fetch(input, {
                ...init,
                signal: asked ? AbortSignal.any([asked, given.signal]) : given.signal,
            });
            return cloudStreamWatch(response, BODY_SILENCE_MS, {
                reading(waiting) {
                    request.waiting = waiting;
                    request.since = Date.now();
                    // One taken for left may be read again.
                    used.requests.add(request);
                },
                ended(error) {
                    used.requests.delete(request);
                    if (error !== undefined) failed(error);
                    // Cancelling the body alone leaves Electron's request open.
                    given.abort();
                },
            });
        } catch (error) {
            used.requests.delete(request);
            failed(error);
            throw error;
        } finally {
            clearTimeout(timer);
        }
    };

    const fetchCreate =
        (page: boolean): typeof globalThis.fetch =>
        async (target, init) => {
            const input = target instanceof URL ? target.href : target;
            const request = input instanceof Request ? input : undefined;
            // A write may have been carried out: only its sender knows whether to send it again.
            if ((init?.method ?? request?.method ?? "GET").toUpperCase() !== "GET")
                return attempt(input, init, WRITE_MS);
            try {
                return await attempt(input, init, page ? SUSPECT_MS : READ_MS);
            } catch (error) {
                const asked = init?.signal ?? request?.signal;
                const quiet = error instanceof DOMException && error.name === "TimeoutError";
                if (asked?.aborted || !((page && quiet) || connectionFailed(error))) throw error;
                return attempt(input, init, page ? PAGE_RETRY_MS : READ_MS);
            }
        };

    return {
        fetch: fetchCreate(false),
        pageFetch: fetchCreate(true),
        resolveProxy: (url) => sessionOf(current.name).resolveProxy(url),
    };
}

function connectionFailed(error: unknown): boolean {
    return error instanceof Error && CONNECTION_FAILED.test(error.message);
}
