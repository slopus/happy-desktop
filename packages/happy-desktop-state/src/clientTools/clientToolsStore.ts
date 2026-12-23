import {
    HappyAgentApiError,
    type AnswerClientToolCallRequest,
    type ClientToolCall,
    type ClientToolFrame,
    type ClientToolPlatform,
    type HappyAgentClient,
    type PutClientToolsRequest,
    type UserDeviceKind,
} from "happy-desktop-client";
import { happyAgentHealthCapability } from "../happyAgentConnection/happyAgentHealthCapability.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { HappyAgentViewersActivity } from "../viewers/viewersStore.js";
import type { HappyAgentClientToolsAllowedStore } from "./clientToolsAllowedStore.js";
import {
    clientToolsCatalogFind,
    type HappyAgentClientTool,
    type HappyAgentClientToolAct,
    type HappyAgentClientToolPromptWords,
    type HappyAgentClientToolsCatalog,
    type HappyAgentClientToolsWindow,
} from "./clientToolsCatalog.js";

/** How often a window registers its tools again. */
export const CLIENT_TOOLS_REGISTER_MS = 60_000;
/** How long several changes to what a window offers wait, to be sent as one. */
const CHANGE_SETTLE_MS = 250;
/** How soon a registration that got no answer, or a server's failure, is tried again: longer each time. */
const REGISTER_RETRY_FIRST_MS = 5_000;
/** How long one request may take, and how long an answer is tried for. */
const REQUEST_TIMEOUT_MS = 10_000;
const POST_RETRY_FOR_MS = 45_000;
const POST_RETRY_FIRST_MS = 500;
const POST_RETRY_MAX_MS = 5_000;
/**
 * A prompt takes no "allow" this soon after it appears, so a click meant for
 * what was under it, or for the prompt before it, never allows anything.
 */
export const CLIENT_TOOLS_PROMPT_GUARD_MS = 500;
const RESULT_MAX_BYTES = 64 * 1024;
const ERROR_MAX_LENGTH = 1024;
/** Answers kept to be given again, should the server ask for one it lost. */
const ANSWERS_KEPT = 32;
/** How far the two clocks part, or how late a timer runs, once this window was suspended. */
const SUSPENDED_CLOCK_MS = 2_000;
const SUSPENDED_TIMER_MS = 65_000;

/** What a window says about itself when it registers. */
export interface HappyAgentClientToolsDevice {
    readonly deviceId: string;
    readonly deviceKind: UserDeviceKind;
    readonly platform: ClientToolPlatform;
    readonly name?: string;
    readonly appVersion?: string;
}

/** One call the person is being asked about. */
export interface HappyAgentClientToolPrompt {
    readonly callId: string;
    /** The connection and the conversation asking. */
    readonly happyAgentId: string;
    readonly agentId: string;
    /** Whether the run was started by a message the person sent; only then can it be always allowed. */
    readonly attended: boolean;
    readonly words: HappyAgentClientToolPromptWords;
}

export interface HappyAgentClientToolsSnapshot {
    /** The one prompt on screen; the rest wait behind it, oldest first. */
    readonly prompt?: HappyAgentClientToolPrompt;
}

export interface HappyAgentClientToolsConnection {
    readonly client: Pick<
        HappyAgentClient,
        "putClientTools" | "reportClientToolCallStatus" | "answerClientToolCall"
    >;
    readonly sync: HappyAgentSync;
    readonly window: HappyAgentClientToolsWindow;
}

/**
 * One window's side of client tools, for every connection in it. Constructing
 * it opens nothing; each connection is followed until its release is called.
 */
export interface HappyAgentClientToolsStore {
    get(): HappyAgentClientToolsSnapshot;
    subscribe(listener: () => void): () => void;
    connectionFollow(happyAgentId: string, connection: HappyAgentClientToolsConnection): () => void;
    promptAllowOnce(callId: string): void;
    promptAllowAlways(callId: string): void;
    promptDeny(callId: string): void;
    [Symbol.dispose](): void;
}

export interface HappyAgentClientToolsStoreDeps {
    readonly catalog: HappyAgentClientToolsCatalog;
    readonly allowed: HappyAgentClientToolsAllowedStore;
    readonly device: HappyAgentClientToolsDevice;
    /** Names this window for its life. Never kept: a reloaded page must not take over its calls. */
    readonly clientId: string;
    /** Absent, the person counts as always at the window. */
    readonly activity?: HappyAgentViewersActivity;
    readonly now?: () => number;
}

type Answer = Omit<AnswerClientToolCallRequest, "clientId">;

/**
 * One call this window has seen, remembered for the window's life so no call
 * is ever done twice. `over` aborts once nothing more may happen for it.
 */
interface CallRecord {
    readonly id: string;
    readonly over: AbortController;
    /** What this window answered, until it is old enough to forget. */
    answer?: Answer;
}

interface Asked {
    readonly record: CallRecord;
    readonly prompt: HappyAgentClientToolPrompt;
    readonly tool: HappyAgentClientTool;
    readonly allow: () => void;
    shownAt?: number;
}

interface Followed {
    readonly happyAgentId: string;
    readonly connection: HappyAgentClientToolsConnection;
    readonly life: AbortController;
    register(force: boolean): void;
}

const EMPTY: HappyAgentClientToolsSnapshot = {};

/**
 * Registers the window's tools with each connection's server and runs the
 * calls that come back.
 *
 * A call acts, or its prompt shows, in the turn it arrives: nothing is asked
 * of the server first. Once allowed it acts at once, and `running` goes out
 * beside the act. It is run once per call ID however often the call arrives:
 * as a frame, and again in the answer to any registration. A cancel, a call
 * the server no longer lists, and a `409` or `404` to `running` all end it
 * where it stands: its prompt closes and nothing more is done or said.
 *
 * Nothing is sent to a server whose health does not say `clientTools`.
 */
export function happyAgentClientToolsStoreCreate(
    deps: HappyAgentClientToolsStoreDeps,
): HappyAgentClientToolsStore {
    const clock = deps.now ?? Date.now;
    const listeners = new Set<() => void>();
    const followed = new Map<string, Followed>();
    const records = new Map<string, CallRecord>();
    /** Answered calls, oldest first, whose answers are still held. */
    const answered: CallRecord[] = [];
    let queue: readonly Asked[] = [];
    let snapshot = EMPTY;
    let disposed = false;
    let activityRelease: (() => void) | undefined;

    const publish = (): void => {
        const first = queue[0];
        if (first && first.shownAt === undefined) first.shownAt = clock();
        if (snapshot.prompt === first?.prompt) return;
        snapshot = first ? { prompt: first.prompt } : EMPTY;
        for (const listener of listeners) listener();
    };

    const askedDrop = (record: CallRecord): void => {
        if (!queue.some((entry) => entry.record === record)) return;
        queue = queue.filter((entry) => entry.record !== record);
        publish();
    };

    /** Nothing more happens for this call: its prompt closes and what waits on it stops. */
    const callEnd = (record: CallRecord): void => {
        if (!record.over.signal.aborted) record.over.abort();
        askedDrop(record);
    };

    const answerSend = async (owner: Followed, record: CallRecord, answer: Answer) => {
        const { signal } = owner.life;
        const until = clock() + POST_RETRY_FOR_MS;
        let wait = POST_RETRY_FIRST_MS;
        while (!signal.aborted) {
            try {
                await owner.connection.client.answerClientToolCall(
                    record.id,
                    { clientId: deps.clientId, ...answer },
                    { signal: AbortSignal.any([signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]) },
                );
                return;
            } catch (error) {
                // Asking again would be refused the same way.
                if (
                    error instanceof HappyAgentApiError &&
                    error.happyError &&
                    error.status < 500 &&
                    error.status !== 429
                )
                    return;
            }
            if (clock() + wait >= until) return;
            await delay(wait, signal);
            wait = Math.min(wait * 2, POST_RETRY_MAX_MS);
        }
    };

    /** Says the call's one answer; the same one is said again when the server still lists the call. */
    const answerPost = (owner: Followed, record: CallRecord): void => {
        if (record.answer) void answerSend(owner, record, record.answer);
    };

    /** Says once that the person allowed the call, and waits for nothing but a refusal. */
    const runningPost = (owner: Followed, record: CallRecord): void => {
        void owner.connection.client
            .reportClientToolCallStatus(
                record.id,
                { clientId: deps.clientId, status: "running" },
                {
                    signal: AbortSignal.any([
                        owner.life.signal,
                        AbortSignal.timeout(REQUEST_TIMEOUT_MS),
                    ]),
                },
            )
            .catch((error: unknown) => {
                if (
                    error instanceof HappyAgentApiError &&
                    error.happyError &&
                    (error.status === 404 || error.code === "call_ended")
                )
                    callEnd(record);
            });
    };

    const answerGive = (owner: Followed, record: CallRecord, answer: Answer): void => {
        if (record.over.signal.aborted || record.answer) return;
        record.answer = answer;
        answered.push(record);
        while (answered.length > ANSWERS_KEPT) delete answered.shift()?.answer;
        callEnd(record);
        answerPost(owner, record);
    };

    const failed = (error: unknown): Answer => ({
        outcome: "failed",
        error: (error instanceof Error && error.message
            ? error.message
            : "The app could not do it."
        ).slice(0, ERROR_MAX_LENGTH),
    });

    /** Acts, in this turn, and answers with what came of it. */
    const callRun = (
        owner: Followed,
        record: CallRecord,
        call: ClientToolCall,
        act: HappyAgentClientToolAct,
    ): void => {
        const timer = setTimeout(() => {
            answerGive(
                owner,
                record,
                failed(new Error("The app did not finish in time. It may have happened.")),
            );
        }, call.timeoutMs);
        void (async () => {
            try {
                const result = await act.run(record.over.signal);
                const size = new TextEncoder().encode(JSON.stringify(result)).byteLength;
                answerGive(
                    owner,
                    record,
                    size > RESULT_MAX_BYTES
                        ? failed(new Error("It was done, but the result is too large to send."))
                        : { outcome: "completed", result },
                );
            } catch (error) {
                answerGive(owner, record, failed(error));
            } finally {
                clearTimeout(timer);
            }
        })();
    };

    const callAsk = (
        owner: Followed,
        record: CallRecord,
        call: ClientToolCall,
        tool: HappyAgentClientTool,
        act: HappyAgentClientToolAct,
    ): void => {
        const until = clock() + call.confirmMs;
        const timer = setTimeout(() => callEnd(record), call.confirmMs);
        record.over.signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
        queue = [
            ...queue,
            {
                record,
                tool,
                prompt: {
                    callId: call.id,
                    happyAgentId: owner.happyAgentId,
                    agentId: call.agentId,
                    attended: call.attended,
                    words: act.prompt(),
                },
                allow() {
                    clearTimeout(timer);
                    // A timer runs late in a window that slept; the answer's time is up all the same.
                    if (clock() >= until) {
                        callEnd(record);
                        return;
                    }
                    askedDrop(record);
                    callRun(owner, record, call, act);
                    runningPost(owner, record);
                },
            },
        ];
        publish();
    };

    const callKey = (owner: Followed, callId: string): string => `${owner.happyAgentId}\n${callId}`;

    const callReceive = (owner: Followed, call: ClientToolCall): void => {
        const key = callKey(owner, call.id);
        const known = records.get(key);
        if (known) {
            answerPost(owner, known);
            return;
        }
        const record: CallRecord = { id: call.id, over: new AbortController() };
        records.set(key, record);
        try {
            const tool = clientToolsCatalogFind(deps.catalog, call.tool);
            if (!tool) throw new Error(`This app has no tool named ${call.tool}.`);
            const act = tool.prepare(call.arguments, owner.connection.window);
            if (!call.confirm) callRun(owner, record, call, act);
            // Always allow covers attended runs only, so a run nobody is
            // attending is asked about every time.
            else if (call.attended && deps.allowed.toolAllowed(owner.happyAgentId, tool.name)) {
                callRun(owner, record, call, act);
                runningPost(owner, record);
            } else callAsk(owner, record, call, tool, act);
        } catch (error) {
            answerGive(owner, record, failed(error));
        }
    };

    /** Ends a call, or remembers that it is over should it come after its cancel. */
    const callCancel = (owner: Followed, callId: string): void => {
        const key = callKey(owner, callId);
        let record = records.get(key);
        if (!record) records.set(key, (record = { id: callId, over: new AbortController() }));
        callEnd(record);
    };

    const callsOpen = (happyAgentId: string): CallRecord[] =>
        [...records]
            .filter(
                ([key, record]) =>
                    key.startsWith(`${happyAgentId}\n`) && !record.over.signal.aborted,
            )
            .map(([, record]) => record);

    const connectionFollow = (
        happyAgentId: string,
        connection: HappyAgentClientToolsConnection,
    ): (() => void) => {
        const life = new AbortController();
        let streamId: string | undefined;
        /** The registration the server refused on this stream: not said again before the next tick. */
        let refused: string | undefined;
        let retryMs = REGISTER_RETRY_FIRST_MS;
        let sent: string | undefined;
        let inflight: AbortController | undefined;
        let again: "changed" | "forced" | undefined;
        let timer: ReturnType<typeof setTimeout> | undefined;
        let changeTimer: ReturnType<typeof setTimeout> | undefined;
        /**
         * Set when this window was suspended, as by a computer that slept: calls
         * may have waited unread in the stream and be long over. Until the server
         * has said again which are open, a frame only makes it be asked.
         */
        let suspended = false;
        let suspensions = 0;
        let clocksApart = Date.now() - performance.now();
        let timerDue = Number.POSITIVE_INFINITY;
        /** Set once the server is known to take registrations, so no other server costs a read. */
        let windowRelease: (() => void) | undefined;

        /**
         * The monotonic clock stands still while most computers sleep, and a
         * timer long overdue tells of the others.
         */
        const suspendedCheck = (): void => {
            const apart = Date.now() - performance.now();
            if (
                Math.abs(apart - clocksApart) > SUSPENDED_CLOCK_MS ||
                Date.now() - timerDue > SUSPENDED_TIMER_MS
            ) {
                suspended = true;
                suspensions += 1;
            }
            clocksApart = apart;
        };

        const timerSet = (ms: number): void => {
            if (timer !== undefined) clearTimeout(timer);
            timerDue = Date.now() + ms;
            timer = setTimeout(() => {
                suspendedCheck();
                refused = undefined;
                timerSet(CLIENT_TOOLS_REGISTER_MS);
                register(true);
            }, ms);
        };

        const register = (force: boolean): void => {
            const stream = streamId;
            if (
                life.signal.aborted ||
                stream === undefined ||
                !happyAgentHealthCapability(connection.sync.health(), "clientTools")
            )
                return;
            if (inflight) {
                again = force || again === "forced" ? "forced" : "changed";
                return;
            }
            const { window } = connection;
            windowRelease ??= window.subscribe(() => {
                changeTimer ??= setTimeout(() => {
                    changeTimer = undefined;
                    register(false);
                }, CHANGE_SETTLE_MS);
            });
            const request: PutClientToolsRequest = {
                clientId: deps.clientId,
                ...deps.device,
                active: deps.activity?.active() ?? true,
                tools: window.ready()
                    ? deps.catalog.flatMap((tool) => tool.declare(window) ?? [])
                    : [],
            };
            const said = JSON.stringify(request);
            if (said === refused || (!force && said === sent)) return;
            const abort = new AbortController();
            inflight = abort;
            timerSet(CLIENT_TOOLS_REGISTER_MS);
            // Calls that were open before the server was asked, and that it does
            // not list, ended while no cancel could reach this window.
            const before = callsOpen(happyAgentId);
            const suspensionsBefore = suspensions;
            void connection.client
                .putClientTools(stream, request, {
                    signal: AbortSignal.any([
                        life.signal,
                        abort.signal,
                        AbortSignal.timeout(REQUEST_TIMEOUT_MS),
                    ]),
                })
                .then(
                    (answer) => {
                        if (abort.signal.aborted || life.signal.aborted) return;
                        sent = said;
                        refused = undefined;
                        retryMs = REGISTER_RETRY_FIRST_MS;
                        const open = new Set(answer.calls.map((call) => call.id));
                        for (const record of before) if (!open.has(record.id)) callEnd(record);
                        suspendedCheck();
                        if (suspensions !== suspensionsBefore) {
                            // It may itself have waited unread.
                            again = "forced";
                            return;
                        }
                        // Asked again already, that answer covers what came meanwhile.
                        if (again !== "forced") suspended = false;
                        for (const call of answer.calls) callReceive(owner, call);
                    },
                    (error: unknown) => {
                        if (abort.signal.aborted || life.signal.aborted) return;
                        sent = undefined;
                        // Refused, it waits for the next tick, stream or change to what
                        // it says. Only a lost answer or a failing server is asked sooner.
                        if (error instanceof HappyAgentApiError && error.status < 500) {
                            refused = said;
                            return;
                        }
                        timerSet(retryMs);
                        retryMs = Math.min(retryMs * 2, CLIENT_TOOLS_REGISTER_MS);
                    },
                )
                .finally(() => {
                    if (inflight !== abort) return;
                    inflight = undefined;
                    const next = again;
                    again = undefined;
                    if (next) register(next === "forced");
                });
        };

        const streamSet = (next: string | undefined): void => {
            inflight?.abort();
            inflight = undefined;
            again = undefined;
            refused = undefined;
            retryMs = REGISTER_RETRY_FIRST_MS;
            sent = undefined;
            suspended = false;
            streamId = next;
        };

        const owner: Followed = { happyAgentId, connection, life, register };
        followed.get(happyAgentId)?.life.abort();
        followed.set(happyAgentId, owner);
        activityRelease ??= deps.activity?.subscribe(() => {
            for (const entry of followed.values()) entry.register(false);
        });
        timerSet(CLIENT_TOOLS_REGISTER_MS);
        life.signal.addEventListener(
            "abort",
            () => {
                if (timer !== undefined) clearTimeout(timer);
                if (changeTimer !== undefined) clearTimeout(changeTimer);
                windowRelease?.();
                inflight?.abort();
                for (const record of callsOpen(happyAgentId)) callEnd(record);
                if (followed.get(happyAgentId) === owner) followed.delete(happyAgentId);
            },
            { once: true },
        );
        const frameReceive = (frame: ClientToolFrame): void => {
            if (frame.type === "client_tool.cancel") callCancel(owner, frame.data.callId);
            else {
                suspendedCheck();
                if (suspended) register(true);
                else callReceive(owner, frame.data.call);
            }
        };
        void (async () => {
            for await (const input of connection.sync.follow({
                signal: life.signal,
                events: [],
                onClientTool: frameReceive,
            })) {
                // Health is known from the bootstrap onwards.
                if (input.kind === "bootstrap" || input.kind === "reconcile") register(true);
                if (input.kind !== "update") continue;
                const { update } = input;
                if (update.kind === "connected") {
                    if (update.streamId === streamId) continue;
                    streamSet(update.streamId);
                    register(true);
                } else if (update.kind === "disconnected") streamSet(undefined);
            }
        })().catch(() => undefined);
        return () => life.abort();
    };

    const askedFind = (callId: string): Asked | undefined => {
        // Only the prompt on screen can be answered.
        const first = queue[0];
        return first?.prompt.callId === callId ? first : undefined;
    };
    const askedAllowable = (callId: string): Asked | undefined => {
        const asked = askedFind(callId);
        return asked?.shownAt !== undefined &&
            clock() - asked.shownAt >= CLIENT_TOOLS_PROMPT_GUARD_MS
            ? asked
            : undefined;
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        connectionFollow(happyAgentId, connection) {
            return disposed ? () => undefined : connectionFollow(happyAgentId, connection);
        },
        promptAllowOnce: (callId) => askedAllowable(callId)?.allow(),
        promptAllowAlways(callId) {
            const asked = askedAllowable(callId);
            if (!asked?.prompt.attended) return;
            const { happyAgentId } = asked.prompt;
            deps.allowed.toolAllow(happyAgentId, asked.tool.name);
            // The same choice answers the calls of this tool waiting behind it.
            for (const entry of queue)
                if (
                    entry.prompt.attended &&
                    entry.prompt.happyAgentId === happyAgentId &&
                    entry.tool.name === asked.tool.name
                )
                    entry.allow();
        },
        promptDeny(callId) {
            const asked = askedFind(callId);
            const owner = asked && followed.get(asked.prompt.happyAgentId);
            if (asked && owner) answerGive(owner, asked.record, { outcome: "denied" });
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            for (const entry of followed.values()) entry.life.abort();
            activityRelease?.();
            listeners.clear();
        },
    };
}

async function delay(ms: number, signal: AbortSignal): Promise<void> {
    await new Promise<void>((resolve) => {
        const finish = (): void => {
            clearTimeout(timer);
            signal.removeEventListener("abort", finish);
            resolve();
        };
        const timer = setTimeout(finish, ms);
        signal.addEventListener("abort", finish, { once: true });
    });
}
