import {
    HappyAgentApiError,
    type AnswerClientToolCallRequest,
    type ClientToolCall,
    type ClientToolCallStatus,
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
/** How long one request may take, and how long a status or an answer is tried for. */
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
    readonly call: ClientToolCall;
    readonly over: AbortController;
    /** Set once `running` was accepted: from then on the act has begun. */
    begun: boolean;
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

/** What became of a status or an answer: taken, refused because the call is over, or never heard. */
type Posted = "accepted" | "ended" | "failed";

/**
 * Registers the window's tools with each connection's server and runs the
 * calls that come back.
 *
 * A call is received, then asked about when it must be, then run. It is run
 * only after the server accepted `running`, and once per call ID however often
 * the call arrives: as a frame, and again in the answer to any registration.
 * A cancel, a call the server no longer lists, and a `409` or `404` all end it
 * where it stands: its prompt closes and nothing more is done.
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

    const post = async (
        signal: AbortSignal,
        send: (signal: AbortSignal) => Promise<void>,
    ): Promise<Posted> => {
        const until = clock() + POST_RETRY_FOR_MS;
        let wait = POST_RETRY_FIRST_MS;
        while (!signal.aborted) {
            try {
                await send(AbortSignal.any([signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]));
                return "accepted";
            } catch (error) {
                if (error instanceof HappyAgentApiError && error.happyError) {
                    if (error.status === 404 || error.code === "call_ended") return "ended";
                    // Asking again would be refused the same way.
                    if (error.status < 500 && error.status !== 429) return "failed";
                }
            }
            if (clock() + wait >= until) return "failed";
            await delay(wait, signal);
            wait = Math.min(wait * 2, POST_RETRY_MAX_MS);
        }
        return "failed";
    };

    const statusPost = async (
        owner: Followed,
        record: CallRecord,
        status: ClientToolCallStatus,
    ): Promise<Posted> => {
        const posted = await post(record.over.signal, (signal) =>
            owner.connection.client.reportClientToolCallStatus(
                record.call.id,
                { clientId: deps.clientId, status },
                { signal },
            ),
        );
        if (posted === "ended") callEnd(record);
        return posted;
    };

    /** Says the call's one answer; the same one is said again when the server still lists the call. */
    const answerPost = async (owner: Followed, record: CallRecord): Promise<void> => {
        const { answer } = record;
        if (answer === undefined) return;
        await post(owner.life.signal, (signal) =>
            owner.connection.client.answerClientToolCall(
                record.call.id,
                { clientId: deps.clientId, ...answer },
                { signal },
            ),
        );
    };

    const answerGive = (owner: Followed, record: CallRecord, answer: Answer): void => {
        if (record.over.signal.aborted || record.answer) return;
        record.answer = answer;
        answered.push(record);
        while (answered.length > ANSWERS_KEPT) delete answered.shift()?.answer;
        callEnd(record);
        void answerPost(owner, record);
    };

    const failed = (error: unknown): Answer => ({
        outcome: "failed",
        error: (error instanceof Error && error.message
            ? error.message
            : "The app could not do it."
        ).slice(0, ERROR_MAX_LENGTH),
    });

    /** Asks the server for leave to act and, once it is given, acts: once, and never late. */
    const callRun = async (
        owner: Followed,
        record: CallRecord,
        act: HappyAgentClientToolAct,
    ): Promise<void> => {
        const posted = await statusPost(owner, record, "running");
        if (posted !== "accepted" || record.over.signal.aborted || record.begun) {
            // Leave never came, so nothing was done and nothing may be done later.
            callEnd(record);
            return;
        }
        record.begun = true;
        const { signal } = record.over;
        const timer = setTimeout(() => {
            answerGive(
                owner,
                record,
                failed(new Error("The app did not finish in time. It may have happened.")),
            );
        }, record.call.timeoutMs);
        try {
            const result = await act.run(signal);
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
    };

    const callAsk = (
        owner: Followed,
        record: CallRecord,
        tool: HappyAgentClientTool,
        act: HappyAgentClientToolAct,
    ): void => {
        const { call } = record;
        // Said when it is queued, not when its prompt appears: the server's
        // clock for the person's answer covers the time it waits here too.
        void statusPost(owner, record, "confirming");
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
                    askedDrop(record);
                    void callRun(owner, record, act);
                },
            },
        ];
        publish();
    };

    const callReceive = (owner: Followed, call: ClientToolCall): void => {
        const key = `${owner.happyAgentId}\n${call.id}`;
        const known = records.get(key);
        if (known) {
            if (known.answer) void answerPost(owner, known);
            return;
        }
        const record: CallRecord = { call, over: new AbortController(), begun: false };
        records.set(key, record);
        void (async () => {
            if ((await statusPost(owner, record, "received")) !== "accepted") {
                callEnd(record);
                return;
            }
            if (record.over.signal.aborted) return;
            const tool = clientToolsCatalogFind(deps.catalog, call.tool);
            let act: HappyAgentClientToolAct;
            try {
                if (!tool) throw new Error(`This app has no tool named ${call.tool}.`);
                act = tool.prepare(call.arguments, owner.connection.window);
            } catch (error) {
                answerGive(owner, record, failed(error));
                return;
            }
            // Always allow covers attended runs only, so a run nobody is
            // attending is asked about every time.
            const ask =
                !call.attended ||
                ((call.confirm || tool.confirmation === "always") &&
                    !deps.allowed.toolAllowed(owner.happyAgentId, tool.name));
            if (ask) callAsk(owner, record, tool, act);
            else await callRun(owner, record, act);
        })();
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
        /** Set once the server is known to take registrations, so no other server costs a read. */
        let windowRelease: (() => void) | undefined;

        const timerSet = (ms: number): void => {
            if (timer !== undefined) clearTimeout(timer);
            timer = setTimeout(() => {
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
                        for (const record of before) if (!open.has(record.call.id)) callEnd(record);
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
        void (async () => {
            for await (const input of connection.sync.follow({
                signal: life.signal,
                events: [],
                clientTools: true,
            })) {
                // Health is known from the bootstrap onwards, and a reconcile
                // stands for frames that were dropped: the calls the server
                // still lists make up for them.
                if (input.kind === "bootstrap" || input.kind === "reconcile") register(true);
                if (input.kind !== "update") continue;
                const { update } = input;
                if (update.kind === "connected") {
                    if (update.streamId === streamId) continue;
                    streamSet(update.streamId);
                    register(true);
                } else if (update.kind === "disconnected") streamSet(undefined);
                else if (update.kind === "client_tool") {
                    if (update.frame.type === "client_tool.call")
                        callReceive(owner, update.frame.data.call);
                    else {
                        const record = records.get(`${happyAgentId}\n${update.frame.data.callId}`);
                        if (record) callEnd(record);
                    }
                }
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
