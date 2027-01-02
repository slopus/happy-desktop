import { createStore } from "zustand/vanilla";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { UserError } from "../types.js";
import {
    projectDecisionRead,
    projectDecisionsRead,
    type HappyAgentProjectDecision,
} from "./projectInbox.js";

const ATTEMPTS = 3;
const RESPONSE_MS = 30_000;
const RETRY_MS = 5_000;
const KEPT_MS = 60_000;
const PAGE = 50;
/** How long a search waits for the next letter. */
const TYPING_MS = 200;
const EVENTS = ["project.decisions.updated", "agent.removed"] as const;

export interface HappyAgentProjectDecisionsSnapshot {
    /** Newest first, replaced ones included; undefined until they were read once. */
    readonly decisions?: readonly HappyAgentProjectDecision[];
    /** What is searched for. */
    readonly query: string;
    /** Whether older ones can be read. */
    readonly more: boolean;
    readonly loadingMore: boolean;
    /** Why a change made here was not kept. */
    readonly failure?: UserError;
}

/** One project's log of decisions, kept current while someone looks. */
export interface HappyAgentProjectDecisionsStore {
    get(): HappyAgentProjectDecisionsSnapshot;
    subscribe(listener: () => void): () => void;
    queryUpdate(query: string): void;
    moreLoad(): void;
    /**
     * Writes a correction over the version it was made from, and says whether
     * it was kept. Where another came first, the entry is shown as it is now
     * and the next try is over that.
     */
    decisionCorrect(
        decisionId: string,
        to: { readonly topic: string; readonly decision: string },
    ): Promise<boolean>;
    /** Says that what another's agent noted of the reader stands as it reads now. */
    decisionConfirm(decisionId: string): void;
    /** Takes an entry away for good, at once; what it replaced is in force again. */
    decisionRemove(decisionId: string): void;
    failureDismiss(): void;
    [Symbol.dispose](): void;
}

/** Constructing it opens nothing; it is read and followed while it is subscribed to. */
export function projectDecisionsStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly idCreate: () => string;
    readonly projectId: string;
}): HappyAgentProjectDecisionsStore {
    const { request, sync, idCreate, projectId } = deps;
    const state = createStore<HappyAgentProjectDecisionsSnapshot>()(() => ({
        query: "",
        more: false,
        loadingMore: false,
    }));
    const path = `v0/projects/${encodeURIComponent(projectId)}/decisions`;
    const life = new AbortController();
    /** As the server last said them, before what was removed here and is not answered yet. */
    let confirmed: readonly HappyAgentProjectDecision[] | undefined;
    const removing = new Set<string>();
    let next: string | null = null;
    /** Counts what was adopted, so a read that began before a change was answered is dropped. */
    let adopted = 0;
    let stream: AbortController | undefined;
    let reading = false;
    let again = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let typing: ReturnType<typeof setTimeout> | undefined;
    let letGo: ReturnType<typeof setTimeout> | undefined;
    let count = 0;

    const show = (): void => {
        if (confirmed === undefined) return;
        const held = new Map(state.getState().decisions?.map((entry) => [entry.id, entry]));
        const decisions = confirmed
            .filter((entry) => !removing.has(entry.id))
            .map((entry) => {
                const back = entry.replacedBy !== null && removing.has(entry.replacedBy);
                const now = back ? { ...entry, replacedBy: null } : entry;
                const same = held.get(entry.id);
                return same !== undefined && JSON.stringify(same) === JSON.stringify(now)
                    ? same
                    : now;
            });
        state.setState({ decisions, more: next !== null });
    };
    const page = async (before: string | null, limit: number, signal: AbortSignal) => {
        const asked = new URLSearchParams({ limit: String(limit) });
        const query = state.getState().query.trim();
        if (query) asked.set("query", query);
        if (before !== null) asked.set("before", before);
        return projectDecisionsRead(
            await request(
                "GET",
                `${path}?${asked.toString()}`,
                undefined,
                undefined,
                AbortSignal.any([signal, AbortSignal.timeout(RESPONSE_MS)]),
            ),
        );
    };
    /** Reads as many as are shown, from the newest on. */
    const read = async (signal: AbortSignal): Promise<void> => {
        if (signal.aborted) return;
        if (reading) {
            again = true;
            return;
        }
        clearTimeout(retry);
        reading = true;
        const before = adopted;
        const { query } = state.getState();
        const wanted = Math.max(PAGE, confirmed?.length ?? 0);
        try {
            const found: HappyAgentProjectDecision[] = [];
            let from: string | null = null;
            do {
                const got = await page(from, Math.min(100, wanted - found.length), signal);
                found.push(...got.decisions);
                from = got.nextBefore;
            } while (from !== null && found.length < wanted);
            if (signal.aborted) return;
            if (adopted === before && state.getState().query === query) {
                adopted += 1;
                confirmed = found;
                next = from;
                show();
            } else again = true;
        } catch (caught) {
            if (signal.aborted) return;
            if (caught instanceof HappyCloudRequestRefusal) {
                confirmed = [];
                next = null;
                show();
            } else retry = setTimeout(() => void read(signal), RETRY_MS);
        } finally {
            reading = false;
            if (again && stream !== undefined) {
                again = false;
                void read(stream.signal);
            }
        }
    };
    const readAgain = (): void => {
        if (stream !== undefined) void read(stream.signal);
    };
    const follow = async (signal: AbortSignal): Promise<void> => {
        let dropped = false;
        for await (const input of sync.follow({ signal, events: [...EVENTS] })) {
            if (input.kind !== "update") continue;
            const { update } = input;
            if (update.kind === "disconnected" || update.kind === "state_lost") dropped = true;
            else if (update.kind === "connected") {
                if (dropped) void read(signal);
                dropped = false;
            } else if (update.kind === "event") {
                const of = update.event.payload as {
                    readonly projectId?: unknown;
                    readonly agentId?: unknown;
                } | null;
                // A deleted conversation takes the answers given in it along.
                if (
                    of?.projectId === projectId ||
                    (update.event.type === "agent.removed" &&
                        confirmed?.some((entry) => entry.agentId === of?.agentId))
                )
                    void read(signal);
            }
        }
    };
    const stop = (): void => {
        stream?.abort();
        stream = undefined;
        clearTimeout(retry);
        clearTimeout(typing);
        again = false;
    };
    /** Sends a change, the same request until it is answered. */
    const send = async (
        method: "PATCH" | "DELETE",
        decisionId: string,
        body: Readonly<Record<string, unknown>>,
    ): Promise<unknown> => {
        const same = { ...body, mutationId: idCreate() };
        for (let attempt = 1; ; attempt += 1) {
            try {
                return await request(
                    method,
                    `${path}/${encodeURIComponent(decisionId)}`,
                    method === "DELETE" ? undefined : same,
                    undefined,
                    AbortSignal.any([life.signal, AbortSignal.timeout(RESPONSE_MS)]),
                );
            } catch (caught) {
                if (
                    life.signal.aborted ||
                    caught instanceof HappyCloudRequestRefusal ||
                    attempt >= ATTEMPTS
                )
                    throw caught;
                await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** (attempt - 1)));
            }
        }
    };
    const put = (decision: HappyAgentProjectDecision | undefined): void => {
        if (decision === undefined) return;
        adopted += 1;
        confirmed = confirmed?.map((entry) => (entry.id === decision.id ? decision : entry));
        show();
    };

    return {
        get: state.getState,
        subscribe(listener) {
            const unsubscribe = state.subscribe(listener);
            clearTimeout(letGo);
            if (++count === 1 && stream === undefined && !life.signal.aborted) {
                stream = new AbortController();
                const { signal } = stream;
                void read(signal);
                void follow(signal).catch(() => undefined);
            }
            let released = false;
            return () => {
                if (released) return;
                released = true;
                unsubscribe();
                if (--count === 0) letGo = setTimeout(stop, KEPT_MS);
            };
        },
        queryUpdate(query) {
            if (query === state.getState().query) return;
            state.setState({ query });
            clearTimeout(typing);
            typing = setTimeout(readAgain, TYPING_MS);
        },
        moreLoad() {
            const from = next;
            const { query, loadingMore } = state.getState();
            if (from === null || loadingMore || stream === undefined) return;
            const before = adopted;
            state.setState({ loadingMore: true });
            void page(from, PAGE, stream.signal)
                .then((got) => {
                    // One read meanwhile begins at the newest again; the reader can ask once more.
                    if (adopted !== before || state.getState().query !== query) return;
                    adopted += 1;
                    confirmed = [...(confirmed ?? []), ...got.decisions];
                    next = got.nextBefore;
                    show();
                })
                .catch((caught: unknown) => {
                    if (!life.signal.aborted)
                        state.setState({ failure: happyAgentUserError(caught) });
                })
                .finally(() => state.setState({ loadingMore: false }));
        },
        async decisionCorrect(decisionId, to) {
            const held = confirmed?.find((entry) => entry.id === decisionId);
            if (held === undefined) return false;
            state.setState({ failure: undefined });
            try {
                const answer = await send("PATCH", decisionId, {
                    decision: to.decision,
                    // The log takes no empty topic, so one cleared stays.
                    ...(to.topic.trim() === "" || to.topic === held.topic
                        ? {}
                        : { topic: to.topic }),
                    version: held.version,
                });
                put(projectDecisionRead(answer));
                return true;
            } catch (caught) {
                if (life.signal.aborted) return false;
                if (caught instanceof HappyCloudRequestRefusal) {
                    put(projectDecisionRead(caught.body));
                    readAgain();
                }
                state.setState({ failure: happyAgentUserError(caught) });
                return false;
            }
        },
        decisionConfirm(decisionId) {
            const held = confirmed?.find((entry) => entry.id === decisionId);
            if (held === undefined) return;
            state.setState({ failure: undefined });
            void send("PATCH", decisionId, { confirm: true, version: held.version })
                .then((answer) => put(projectDecisionRead(answer)))
                .catch((caught: unknown) => {
                    if (life.signal.aborted) return;
                    // Another's correction came first: it is shown, to be confirmed or not.
                    if (caught instanceof HappyCloudRequestRefusal) {
                        put(projectDecisionRead(caught.body));
                        readAgain();
                    }
                    state.setState({ failure: happyAgentUserError(caught) });
                });
        },
        decisionRemove(decisionId) {
            removing.add(decisionId);
            state.setState({ failure: undefined });
            show();
            void send("DELETE", decisionId, {})
                .then(() => {
                    adopted += 1;
                    confirmed = confirmed
                        ?.filter((entry) => entry.id !== decisionId)
                        .map((entry) =>
                            entry.replacedBy === decisionId
                                ? { ...entry, replacedBy: null }
                                : entry,
                        );
                })
                .catch((caught: unknown) => {
                    if (!life.signal.aborted)
                        state.setState({ failure: happyAgentUserError(caught) });
                })
                .finally(() => {
                    removing.delete(decisionId);
                    show();
                });
        },
        failureDismiss() {
            if (state.getState().failure !== undefined) state.setState({ failure: undefined });
        },
        [Symbol.dispose]() {
            clearTimeout(letGo);
            life.abort();
            stop();
        },
    };
}
