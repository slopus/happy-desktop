import { createStore } from "zustand/vanilla";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { UserError } from "../types.js";
import {
    projectInboxRead,
    projectQuestionEndRead,
    type HappyAgentProjectInbox,
    type HappyAgentProjectInboxItem,
    type HappyAgentProjectQuestionEnd,
} from "./projectInbox.js";

/** How often an answer is sent before the reader is told it was not. */
const ATTEMPTS = 3;
const RESPONSE_MS = 30_000;
/** How long after a read failed it is tried again. */
const RETRY_MS = 5_000;
/** How long one nobody looks at is followed on. */
const KEPT_MS = 60_000;
/** How long reads of one burst of changes wait for each other. */
const SOON_MS = 400;
/** The same where a change only may be about what waits. */
const LATER_MS = 5_000;

const EVENTS = [
    "question.created",
    "question.updated",
    "form.created",
    "form.updated",
    "form.resolved",
    "agent.updated",
    "agent.removed",
    "project.updated",
] as const;

/** One question's answer as the reader makes it: the options ticked, and words of their own. */
export interface HappyAgentProjectInboxDraft {
    readonly selected: readonly string[];
    readonly text: string;
}

/** What waits, or waited a moment ago, with what the reader does about it. */
export interface HappyAgentProjectInboxEntry {
    readonly item: HappyAgentProjectInboxItem;
    readonly yours: boolean;
    /** By question ID. Kept after someone else answered first, until the reader puts it away. */
    readonly drafts: ReadonlyMap<string, HappyAgentProjectInboxDraft>;
    readonly sending: boolean;
    /** Why the last answer did not arrive. */
    readonly failure?: UserError;
    /** Set once it waits no longer; it stays in its place while the reader looks. */
    readonly settled?: HappyAgentProjectInboxSettled;
}

export interface HappyAgentProjectInboxSettled extends HappyAgentProjectQuestionEnd {
    /** The answer that counts is the reader's own, given here or in the conversation. */
    readonly mine: boolean;
}

export interface HappyAgentProjectInboxSnapshot {
    /** The reader's own first, then the others', each oldest first; undefined until read once. */
    readonly entries?: readonly HappyAgentProjectInboxEntry[];
    /** How many wait for the reader, and for somebody else, listed or not. */
    readonly yours: number;
    readonly others: number;
}

/** What one project's agents wait for, kept current while someone looks. */
export interface HappyAgentProjectInboxStore {
    get(): HappyAgentProjectInboxSnapshot;
    subscribe(listener: () => void): () => void;
    /**
     * As `subscribe`, for the surface that shows the entries: what settles
     * stays in its place until nobody looks any more, so nothing jumps.
     */
    watch(listener: () => void): () => void;
    optionToggle(itemId: string, questionId: string, label: string): void;
    textUpdate(itemId: string, questionId: string, text: string): void;
    /** Sends the drafts as the answer, where every question has one. */
    answerSubmit(itemId: string): void;
    /** Puts away one that settled. */
    settledDismiss(itemId: string): void;
    [Symbol.dispose](): void;
}

const NO_DRAFTS: ReadonlyMap<string, HappyAgentProjectInboxDraft> = new Map();
const NO_DRAFT: HappyAgentProjectInboxDraft = { selected: [], text: "" };

/** What a draft answers with: the ticked options, then the reader's own words. */
export function happyAgentProjectInboxDraftValues(
    draft: HappyAgentProjectInboxDraft | undefined,
): readonly string[] {
    const text = draft?.text.trim() ?? "";
    return [...(draft?.selected ?? []), ...(text === "" ? [] : [text])];
}

interface Own {
    readonly drafts: ReadonlyMap<string, HappyAgentProjectInboxDraft>;
    readonly sending: boolean;
    readonly failure?: UserError;
}
const NOTHING: Own = { drafts: NO_DRAFTS, sending: false };

/** Constructing it opens nothing; it is read and followed while it is subscribed to. */
export function projectInboxStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly idCreate: () => string;
    readonly viewerId: () => string | undefined;
    readonly projectId: string;
}): HappyAgentProjectInboxStore {
    const { request, sync, projectId } = deps;
    const state = createStore<HappyAgentProjectInboxSnapshot>()(() => ({ yours: 0, others: 0 }));
    const path = `v0/projects/${encodeURIComponent(projectId)}/inbox`;
    const life = new AbortController();
    /** As the server last said it. */
    let confirmed: HappyAgentProjectInbox | undefined;
    /** Those that settled while the reader looks. */
    const settled = new Map<
        string,
        { readonly item: HappyAgentProjectInboxItem; readonly end: HappyAgentProjectInboxSettled }
    >();
    /** What the reader does with each. */
    const own = new Map<string, Own>();
    /** How questions ended that the server told of before a read missed them. */
    const ends = new Map<string, HappyAgentProjectQuestionEnd>();
    /** The one ID an answer is sent under, by item, until the server answers it. */
    const mutations = new Map<string, string>();
    /** Counts what was adopted, so a read that began before an answer arrived is dropped. */
    let adopted = 0;
    let stream: AbortController | undefined;
    let reading = false;
    let again = false;
    /** The next read, and when it is due. */
    let due: { readonly at: number; readonly timer: ReturnType<typeof setTimeout> } | undefined;
    let letGo: ReturnType<typeof setTimeout> | undefined;
    let leave: ReturnType<typeof setTimeout> | undefined;
    let count = 0;
    let watching = 0;

    const isYours = (item: HappyAgentProjectInboxItem): boolean => {
        const viewer = deps.viewerId();
        return viewer !== undefined && item.forUserIds.includes(viewer);
    };
    const show = (): void => {
        if (confirmed === undefined) return;
        const before = state.getState();
        const held = new Map(before.entries?.map((entry) => [entry.item.id, entry]));
        const waiting = confirmed.items.filter((item) => !settled.has(item.id));
        // One settled here that the server counted still is counted no more.
        const gone = confirmed.items.filter((item) => settled.has(item.id));
        const items = [...waiting, ...[...settled.values()].map(({ item }) => item)].sort(
            (left, right) =>
                Number(isYours(right)) - Number(isYours(left)) ||
                left.createdAt - right.createdAt ||
                (left.id < right.id ? -1 : 1),
        );
        const entries = items.map((item): HappyAgentProjectInboxEntry => {
            const now: HappyAgentProjectInboxEntry = {
                item,
                yours: isYours(item),
                ...(own.get(item.id) ?? NOTHING),
                ...(settled.has(item.id) ? { settled: settled.get(item.id)!.end } : {}),
            };
            const was = held.get(item.id);
            if (was === undefined) return now;
            const kept =
                was.item === item || JSON.stringify(was.item) === JSON.stringify(item)
                    ? { ...now, item: was.item }
                    : now;
            return kept.item === was.item &&
                kept.yours === was.yours &&
                kept.drafts === was.drafts &&
                kept.sending === was.sending &&
                kept.failure === was.failure &&
                kept.settled === was.settled
                ? was
                : kept;
        });
        const yours = confirmed.yours - gone.filter(isYours).length;
        const others = confirmed.others - gone.filter((item) => !isYours(item)).length;
        const same =
            before.entries?.length === entries.length &&
            entries.every((entry, index) => entry === before.entries![index]);
        if (same && before.yours === yours && before.others === others) return;
        state.setState({ entries: same ? before.entries! : entries, yours, others });
    };
    const settle = (item: HappyAgentProjectInboxItem, end: HappyAgentProjectQuestionEnd): void => {
        mutations.delete(item.id);
        const mine = end.userId !== null && end.userId === deps.viewerId();
        settled.set(item.id, { item, end: { ...end, mine } });
        const held = own.get(item.id);
        if (held !== undefined) own.set(item.id, { drafts: held.drafts, sending: false });
    };
    /** Whether the reader wrote words for one that another answer settled. */
    const written = (itemId: string): boolean =>
        settled.get(itemId)?.end.mine !== true &&
        [...(own.get(itemId)?.drafts.values() ?? [])].some((draft) => draft.text.trim() !== "");
    /** Lets go of one that settled and of what the reader wrote for it. */
    const release = (itemId: string): void => {
        settled.delete(itemId);
        own.delete(itemId);
        // Listed still by a read from before it settled, it does not wait again.
        const gone = confirmed?.items.find((item) => item.id === itemId);
        if (confirmed !== undefined && gone !== undefined)
            confirmed = {
                items: confirmed.items.filter((item) => item !== gone),
                yours: confirmed.yours - Number(isYours(gone)),
                others: confirmed.others - Number(!isYours(gone)),
            };
    };
    const adopt = (inbox: HappyAgentProjectInbox): void => {
        adopted += 1;
        const now = new Set(inbox.items.map((item) => item.id));
        // This was read after they settled, so what it lists does wait.
        for (const itemId of now) settled.delete(itemId);
        for (const item of confirmed?.items ?? []) {
            if (now.has(item.id) || settled.has(item.id)) continue;
            // Its own answer is on its way, and says better how it ended.
            const sent = own.get(item.id)?.sending === true;
            const end = item.ask.kind === "question" && ends.get(item.ask.request.requestId);
            settle(item, end || { answers: null, userId: null });
            if (sent) own.set(item.id, { ...(own.get(item.id) ?? NOTHING), sending: true });
            else if (watching === 0 && !written(item.id)) release(item.id);
        }
        confirmed = inbox;
        const asked = new Set(
            inbox.items.flatMap(({ ask }) =>
                ask.kind === "question" ? [ask.request.requestId] : [],
            ),
        );
        for (const questionId of ends.keys()) if (!asked.has(questionId)) ends.delete(questionId);
        show();
    };
    const readSoon = (wait: number): void => {
        if (stream === undefined) return;
        const at = Date.now() + wait;
        if (due !== undefined) {
            if (due.at <= at) return;
            clearTimeout(due.timer);
        }
        const { signal } = stream;
        due = {
            at,
            timer: setTimeout(() => {
                due = undefined;
                void read(signal);
            }, wait),
        };
    };
    const read = async (signal: AbortSignal): Promise<void> => {
        if (signal.aborted) return;
        if (reading) {
            again = true;
            return;
        }
        reading = true;
        const before = adopted;
        try {
            const inbox = projectInboxRead(
                await request(
                    "GET",
                    path,
                    undefined,
                    undefined,
                    AbortSignal.any([signal, AbortSignal.timeout(RESPONSE_MS)]),
                ),
            );
            if (signal.aborted) return;
            if (adopted === before) adopt(inbox);
            else again = true;
        } catch (caught) {
            if (signal.aborted) return;
            // A reader who lost the project, or whose server has no Inbox, is shown an empty one.
            if (caught instanceof HappyCloudRequestRefusal)
                adopt({ items: [], yours: 0, others: 0 });
            else readSoon(RETRY_MS);
        } finally {
            reading = false;
            if (again) {
                again = false;
                readSoon(SOON_MS);
            }
        }
    };
    const heard = (type: string, payload: unknown): void => {
        const of = (payload ?? {}) as Readonly<Record<string, unknown>>;
        const changes = (of.changes ?? {}) as Readonly<Record<string, unknown>>;
        const asks = (agentId: unknown): boolean =>
            confirmed?.items.some((item) => item.agentId === agentId) === true;
        switch (type) {
            case "question.updated": {
                const held = confirmed?.items.some(
                    (item) =>
                        item.ask.kind === "question" &&
                        item.ask.request.requestId === of.questionId,
                );
                if (!held) return;
                const end = projectQuestionEndRead(changes);
                if (end !== undefined) ends.set(String(of.questionId), end);
                readSoon(0);
                return;
            }
            case "agent.updated":
                // What asks without an event of its own, such as for a secret, is there by the turn's end.
                if (asks(of.agentId)) readSoon(SOON_MS);
                else if (changes.status === "idle") readSoon(LATER_MS);
                return;
            case "agent.removed":
                if (asks(of.agentId)) readSoon(SOON_MS);
                return;
            case "project.updated":
                if (of.projectId === projectId) readSoon(SOON_MS);
                return;
            default:
                readSoon(SOON_MS);
        }
    };
    const follow = async (signal: AbortSignal): Promise<void> => {
        let dropped = false;
        for await (const input of sync.follow({ signal, events: [...EVENTS] })) {
            if (input.kind !== "update") continue;
            const { update } = input;
            if (update.kind === "disconnected" || update.kind === "state_lost") dropped = true;
            else if (update.kind === "connected") {
                if (dropped) readSoon(0);
                dropped = false;
            } else if (update.kind === "event") heard(update.event.type, update.event.payload);
        }
    };
    const stop = (): void => {
        stream?.abort();
        stream = undefined;
        if (due !== undefined) clearTimeout(due.timer);
        due = undefined;
        again = false;
    };
    const waiting = (itemId: string): HappyAgentProjectInboxItem | undefined =>
        settled.has(itemId) ? undefined : confirmed?.items.find((item) => item.id === itemId);
    const draft = (
        itemId: string,
        questionId: string,
        change: (draft: HappyAgentProjectInboxDraft) => HappyAgentProjectInboxDraft,
    ): void => {
        const held = own.get(itemId) ?? NOTHING;
        if (waiting(itemId) === undefined || held.sending) return;
        const drafts = new Map(held.drafts);
        drafts.set(questionId, change(drafts.get(questionId) ?? NO_DRAFT));
        // Something else is answered with something else.
        mutations.delete(itemId);
        own.set(itemId, { drafts, sending: false });
        show();
    };
    const answer = async (
        item: HappyAgentProjectInboxItem,
        questionId: string,
        answers: Readonly<Record<string, readonly string[]>>,
    ): Promise<void> => {
        const mutationId = mutations.get(item.id) ?? deps.idCreate();
        mutations.set(item.id, mutationId);
        const route = `v0/agents/${encodeURIComponent(item.agentId)}/question/${encodeURIComponent(questionId)}/answer`;
        for (let attempt = 1; ; attempt += 1) {
            try {
                const got = (await request(
                    "POST",
                    route,
                    { answers, mutationId },
                    undefined,
                    AbortSignal.any([life.signal, AbortSignal.timeout(RESPONSE_MS)]),
                )) as { readonly question?: unknown } | null;
                adopted += 1;
                settle(
                    item,
                    projectQuestionEndRead(got?.question) ?? {
                        answers,
                        userId: deps.viewerId() ?? null,
                    },
                );
                break;
            } catch (caught) {
                if (life.signal.aborted) return;
                const refused = caught instanceof HappyCloudRequestRefusal ? caught : undefined;
                if (refused?.status === 409 || refused?.status === 404) {
                    // Somebody was first, or nothing asks any more: that is shown, and no failure.
                    const body = refused.body as { readonly question?: unknown } | null | undefined;
                    adopted += 1;
                    settle(
                        item,
                        projectQuestionEndRead(body?.question) ?? { answers: null, userId: null },
                    );
                    break;
                }
                if ((refused !== undefined && refused.status < 500) || attempt >= ATTEMPTS) {
                    if (refused !== undefined) mutations.delete(item.id);
                    own.set(item.id, {
                        drafts: own.get(item.id)?.drafts ?? NO_DRAFTS,
                        sending: false,
                        failure: happyAgentUserError(caught),
                    });
                    break;
                }
                await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** (attempt - 1)));
            }
        }
        if (watching === 0 && settled.has(item.id) && !written(item.id)) release(item.id);
        show();
        readSoon(SOON_MS);
    };
    const subscribe = (listener: () => void): (() => void) => {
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
    };

    return {
        get: state.getState,
        subscribe,
        watch(listener) {
            clearTimeout(leave);
            watching += 1;
            const unsubscribe = subscribe(listener);
            let released = false;
            return () => {
                if (released) return;
                released = true;
                unsubscribe();
                if (--watching > 0) return;
                // A surface drawn again at once is the same look.
                leave = setTimeout(() => {
                    for (const itemId of settled.keys()) {
                        if (own.get(itemId)?.sending !== true && !written(itemId)) release(itemId);
                    }
                    show();
                }, 0);
            };
        },
        optionToggle(itemId, questionId, label) {
            const item = waiting(itemId);
            if (item?.ask.kind !== "question") return;
            const question = item.ask.request.questions.find((entry) => entry.id === questionId);
            if (question === undefined) return;
            draft(itemId, questionId, (held) => ({
                ...held,
                selected: held.selected.includes(label)
                    ? held.selected.filter((entry) => entry !== label)
                    : question.multiSelect
                      ? [...held.selected, label]
                      : [label],
            }));
        },
        textUpdate(itemId, questionId, text) {
            draft(itemId, questionId, (held) => ({ ...held, text }));
        },
        answerSubmit(itemId) {
            const item = waiting(itemId);
            const held = own.get(itemId);
            if (item?.ask.kind !== "question" || held === undefined || held.sending) return;
            const { request: asked } = item.ask;
            const answers = Object.fromEntries(
                asked.questions.map((question) => [
                    question.id,
                    happyAgentProjectInboxDraftValues(held.drafts.get(question.id)),
                ]),
            );
            if (Object.values(answers).some((values) => values.length === 0)) return;
            own.set(itemId, { drafts: held.drafts, sending: true });
            show();
            void answer(item, asked.requestId, answers);
        },
        settledDismiss(itemId) {
            if (!settled.has(itemId)) return;
            release(itemId);
            show();
        },
        [Symbol.dispose]() {
            clearTimeout(letGo);
            clearTimeout(leave);
            life.abort();
            stop();
        },
    };
}
