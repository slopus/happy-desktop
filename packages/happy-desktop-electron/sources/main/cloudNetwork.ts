import type { Session } from "electron";
import { cloudStreamWatch } from "../shared/cloudStreamWatch";

/** What a request needs of an Electron session. */
type CloudSession = Pick<Session, "fetch" | "resolveProxy" | "closeAllConnections">;

/** Two are enough: one in use, and one to turn to when its connections stop answering. */
const SESSION_NAMES = ["happy-cloud", "happy-cloud-spare"] as const;

/** A request unanswered this long says its connection may be dead. */
const SUSPECT_MS = 8_000;
/** How long a page's read may take when asked again. */
const PAGE_RETRY_MS = 30_000;
/** Any other read: longer than the onboarding's long poll, and than a server gives a computer. */
const READ_MS = 75_000;
const WRITE_MS = 30_000;
/** How long an answer that began may go without another byte. */
const BODY_SILENCE_MS = 30_000;
/** Turning back sooner would cut off what the other session is still answering. */
const TURN_MIN_MS = 30_000;
/** How long requests wait for the other session's old connections to be closed. */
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
 * session, which has connections of its own. Closing the connections instead would also cut off
 * streams that are well.
 */
export function cloudNetworkCreate(sessionOf: (name: string) => CloudSession): CloudNetwork {
    let turn = 0;
    let turnedAt = -Infinity;
    /** Settles once the session in use has none of its old connections left. */
    let ready: Promise<unknown> = Promise.resolve();
    const session = () => sessionOf(SESSION_NAMES[turn % SESSION_NAMES.length]!);

    /** Leaves the session a failed request used, unless another request already did. */
    const sessionLeave = (used: number): void => {
        if (used !== turn || Date.now() - turnedAt < TURN_MIN_MS) return;
        turn += 1;
        turnedAt = Date.now();
        // Whatever it still holds is from before the last turn, and may be dead too.
        ready = Promise.race([
            session()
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
        const used = turn;
        const startedAt = Date.now();
        const unanswered = new AbortController();
        const timer = setTimeout(
            () =>
                unanswered.abort(
                    new DOMException("Happy Cloud did not answer in time.", "TimeoutError"),
                ),
            answerMs,
        );
        const asked = init?.signal ?? (input instanceof Request ? input.signal : undefined);
        try {
            const response = await session().fetch(input, {
                ...init,
                signal: asked ? AbortSignal.any([asked, unanswered.signal]) : unanswered.signal,
            });
            return cloudStreamWatch(response, BODY_SILENCE_MS);
        } catch (error) {
            // A caller that gave up after as long a silence says as much as the limit here.
            if (connectionFailed(error) || Date.now() - startedAt >= SUSPECT_MS) sessionLeave(used);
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
        resolveProxy: (url) => session().resolveProxy(url),
    };
}

function connectionFailed(error: unknown): boolean {
    return error instanceof Error && CONNECTION_FAILED.test(error.message);
}
