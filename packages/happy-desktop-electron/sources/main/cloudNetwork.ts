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
    /** When a request last began here or bytes last came. */
    used: number;
    /** Settles once none of its old connections is left. */
    ready: Promise<unknown>;
}

/** One request sent, and the way to take it back. */
interface CloudAttempt {
    readonly slot: CloudSlot;
    readonly response: Promise<Response>;
    readonly cancel: () => void;
}

/** A connection quiet for this long may have died unseen, so it is never used again. */
const IDLE_MS = 4_000;
/** A page's read unanswered this long is also asked on another connection. The usual answer takes a fifth of a second. */
const HEDGE_MS = 500;

/** A request its caller gave up on after this long says its connection may be dead. */
const SUSPECT_MS = 8_000;
/** How long a page's read may take on either connection. */
const PAGE_MS = 30_000;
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
    /** The same for what a person watches load: a quiet read is at once asked on a second connection too. */
    readonly pageFetch: typeof globalThis.fetch;
    readonly resolveProxy: (url: string) => Promise<string>;
}

/**
 * How this process reaches Happy Cloud. Chromium keeps one HTTP/2 connection to a server and
 * sends every request on it. One that broke without closing, as after a network drop, is reused
 * all the same: each request on it hangs, or fails with `ERR_HTTP2_PROTOCOL_ERROR`, until the app
 * is quit. So a connection that has been quiet is closed rather than used again, a page's read
 * that is not answered at once is asked on a second connection too, and when a request says its
 * connection is dead, the ones after it go out on another session, which has connections of its
 * own. Streams that are well stay where they are: only a session with nothing going on is closed.
 */
export function cloudNetworkCreate(sessionOf: (name: string) => CloudSession): CloudNetwork {
    const slotCreate = (name: string): CloudSlot => ({
        name,
        requests: new Set(),
        used: Date.now(),
        ready: Promise.resolve(),
    });
    let current = slotCreate("happy-cloud");
    /** Where second tries go; it takes over once it answers what the session in use did not. */
    let spare: CloudSlot | undefined;
    /** A session used again gets a slot of its own, so what is left of its old requests says nothing. */
    const slots = [current];

    const idle = (slot: CloudSlot): boolean => {
        for (const request of slot.requests)
            if (!request.waiting && Date.now() - request.since >= LEFT_MS)
                slot.requests.delete(request);
        return slot.requests.size === 0;
    };

    const connectionsClose = (slot: CloudSlot): void => {
        slot.used = Date.now();
        slot.ready = Promise.race([
            sessionOf(slot.name)
                .closeAllConnections()
                .catch(() => undefined),
            new Promise((resolve) => setTimeout(resolve, CLOSE_MS)),
        ]);
    };

    const slotSpare = (): CloudSlot => {
        if (spare) return spare;
        const free = slots.findIndex((slot) => slot !== current && idle(slot));
        const old = slots[free];
        if (old) {
            spare = slotCreate(old.name);
            slots[free] = spare;
            connectionsClose(spare);
        } else {
            spare = slotCreate(`happy-cloud-${String(slots.length + 1)}`);
            slots.push(spare);
        }
        return spare;
    };

    /** Leaves the session a failed request used, unless another request already did. */
    const slotLeave = (used: CloudSlot): void => {
        if (used === spare) spare = undefined;
        if (used !== current) return;
        current = slotSpare();
        spare = undefined;
    };

    const attempt = (
        input: string | Request,
        init: RequestInit | undefined,
        answerMs: number,
        slot: CloudSlot = current,
    ): CloudAttempt => {
        if (Date.now() - slot.used >= IDLE_MS && idle(slot)) connectionsClose(slot);
        const request: CloudRequest = { waiting: true, since: Date.now() };
        slot.requests.add(request);
        slot.used = Date.now();
        const given = new AbortController();
        let canceled = false;
        const timer = setTimeout(
            () =>
                given.abort(
                    new DOMException("Happy Cloud did not answer in time.", "TimeoutError"),
                ),
            answerMs,
        );
        const failed = (error: unknown): void => {
            if (canceled) return;
            // A caller that gave up after as long a silence says as much as the limits here.
            if (
                given.signal.aborted ||
                connectionFailed(error) ||
                (request.waiting && Date.now() - request.since >= SUSPECT_MS)
            )
                slotLeave(slot);
        };
        const asked = init?.signal ?? (input instanceof Request ? input.signal : undefined);
        const send = async (): Promise<Response> => {
            try {
                await slot.ready;
                const response = await sessionOf(slot.name).fetch(input, {
                    ...init,
                    signal: asked ? AbortSignal.any([asked, given.signal]) : given.signal,
                });
                slot.used = Date.now();
                return cloudStreamWatch(response, BODY_SILENCE_MS, {
                    reading(waiting) {
                        request.waiting = waiting;
                        request.since = slot.used = Date.now();
                        // One taken for left may be read again.
                        slot.requests.add(request);
                    },
                    ended(error) {
                        slot.requests.delete(request);
                        if (error !== undefined) failed(error);
                        // Cancelling the body alone leaves Electron's request open.
                        given.abort();
                    },
                });
            } catch (error) {
                slot.requests.delete(request);
                failed(error);
                throw error;
            } finally {
                clearTimeout(timer);
            }
        };
        return {
            slot,
            response: send(),
            cancel() {
                canceled = true;
                given.abort();
            },
        };
    };

    /** Asks on the connection in use, and on another as well once that one is slow or fails. */
    const pageRead = async (
        input: string | Request,
        init: RequestInit | undefined,
    ): Promise<Response> => {
        const first = attempt(input, init, PAGE_MS);
        let timer: ReturnType<typeof setTimeout> | undefined;
        const slow = new Promise<undefined>((resolve) => {
            timer = setTimeout(resolve, HEDGE_MS, undefined);
        });
        try {
            const response = await Promise.race([first.response, slow]);
            if (response) return response;
        } catch (error) {
            const asked = init?.signal ?? (input instanceof Request ? input.signal : undefined);
            if (asked?.aborted || !connectionFailed(error)) throw error;
        } finally {
            clearTimeout(timer);
        }
        // The first may have failed and been left already: then the one in use now is the other.
        const second = attempt(
            input,
            init,
            PAGE_MS,
            first.slot === current ? slotSpare() : current,
        );
        try {
            const [winner, response] = await Promise.any(
                [first, second].map(async (each) => [each, await each.response] as const),
            );
            if (winner === second) {
                first.cancel();
                slotLeave(first.slot);
            } else second.cancel();
            return response;
        } catch (error) {
            throw error instanceof AggregateError ? error.errors[1] : error;
        }
    };

    const fetchCreate =
        (page: boolean): typeof globalThis.fetch =>
        async (target, init) => {
            const input = target instanceof URL ? target.href : target;
            const request = input instanceof Request ? input : undefined;
            // A write may have been carried out: only its sender knows whether to send it again.
            if ((init?.method ?? request?.method ?? "GET").toUpperCase() !== "GET")
                return attempt(input, init, WRITE_MS).response;
            if (page) return pageRead(input, init);
            try {
                return await attempt(input, init, READ_MS).response;
            } catch (error) {
                const asked = init?.signal ?? request?.signal;
                if (asked?.aborted || !connectionFailed(error)) throw error;
                return attempt(input, init, READ_MS).response;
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
