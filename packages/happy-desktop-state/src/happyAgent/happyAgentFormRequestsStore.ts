import { createStore } from "zustand/vanilla";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { UserError } from "../types.js";
import { cuid2Create } from "../utils/cuid2Create.js";
import {
    happyAgentFormPendingSummaryRead,
    happyAgentFormRead,
    type HappyAgentForm,
    type HappyAgentFormAnswerValue,
    type HappyAgentFormId,
    type HappyAgentFormPendingSummary,
    type HappyAgentFormPlatform,
} from "./happyAgentFormRequest.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "./happyAgentProviderCredentials.js";
import { t } from "happy-desktop-i18n";

/** One answer as `POST /v0/forms/{id}/answer` takes it. */
export interface HappyAgentFormAnswer {
    readonly formId: HappyAgentFormId;
    /** The same on every retry of this answer, so the server records it once. */
    readonly answerId: string;
    readonly action: string;
    readonly values: ReadonlyMap<string, HappyAgentFormAnswerValue>;
    /** A `secret` form's value: sent once, never stored with the form. */
    readonly secret?: string;
}

/** What the source tells the store as it learns it. */
export interface HappyAgentFormsSourceSink {
    /** A form as it now is, with its chat's summary when the event carried one (`null`: nothing left). */
    formApply(form: HappyAgentForm, summary?: HappyAgentFormPendingSummary | null): void;
    /** Every chat's summary, replacing what was known (`GET /v0/forms/pending`). */
    summariesReplace(summaries: readonly HappyAgentFormPendingSummary[]): void;
}

/**
 * Where GenUI Forms come from and where answers go: the one seam between the
 * forms surface and what serves it. `happyAgentFormsHttpSource` is the
 * server; `happyAgentFormRequestsFixtureSource` serves preview data in the
 * same wire shapes. Nothing above this changes between them.
 */
export interface HappyAgentFormsSource {
    /** Starts delivering summaries and form events; returns the function that stops it. */
    follow(sink: HappyAgentFormsSourceSink): () => void;
    /** One chat's forms, pending and settled, in tray order. */
    chatRead(agentId: string): Promise<{
        readonly forms: readonly HappyAgentForm[];
        readonly summary: HappyAgentFormPendingSummary | null;
    }>;
    /** Records an answer; resolves with the form as the server now has it, settled or not. */
    answer(answer: HappyAgentFormAnswer): Promise<HappyAgentForm>;
}

export interface HappyAgentFormRequestsSnapshot {
    /** Every form this window knows, pending and settled, by ID. */
    readonly forms: ReadonlyMap<HappyAgentFormId, HappyAgentForm>;
    /** What waits in each chat, by agent ID; a chat with nothing waiting is absent. */
    readonly summaries: ReadonlyMap<string, HappyAgentFormPendingSummary>;
    /** Forms whose answer is on its way. */
    readonly sending: ReadonlySet<HappyAgentFormId>;
    /** Why the last answer to a form did not go through. */
    readonly failures: ReadonlyMap<HappyAgentFormId, string>;
}

/**
 * Every GenUI Form this window has seen, and each chat's summary. Only the
 * source settles a form: answering marks it sending until the server's copy
 * comes back.
 */
export interface HappyAgentFormRequestsStore {
    get(): HappyAgentFormRequestsSnapshot;
    subscribe(listener: () => void): () => void;
    /** Reads a chat's forms, for the chat on screen; again on every reconnect while followed. */
    chatOpen(agentId: string): void;
    /**
     * Answers a pending form. Resolves once the server recorded it (or had
     * already settled it); rejects with a `UserError` saying why it did not.
     */
    formAnswer(
        formId: HappyAgentFormId,
        action: string,
        values: ReadonlyMap<string, HappyAgentFormAnswerValue>,
        secret?: string,
    ): Promise<void>;
    [Symbol.dispose](): void;
}

const EMPTY: HappyAgentFormRequestsSnapshot = {
    forms: new Map(),
    summaries: new Map(),
    sending: new Set(),
    failures: new Map(),
};

/**
 * Whether `form` says nothing newer than `known`. A settled form never waits
 * again; otherwise versions are time-ordered, so the lesser one is the older copy.
 */
function formStale(known: HappyAgentForm, form: HappyAgentForm): boolean {
    if (known === form) return true;
    if ((known.status === "pending") !== (form.status === "pending"))
        return form.status === "pending";
    return known.version !== "" && form.version !== "" && form.version <= known.version;
}

export function happyAgentFormRequestsStoreCreate(deps: {
    readonly source: HappyAgentFormsSource;
    readonly now?: () => number;
}): HappyAgentFormRequestsStore {
    const store = createStore<HappyAgentFormRequestsSnapshot>()(() => EMPTY);
    const idCreate = cuid2Create(deps.now ?? Date.now);
    /** Each form's answer ID, kept until the server answers it for good. */
    const answerIds = new Map<HappyAgentFormId, string>();
    const open = new Set<string>();
    /** How many events told each chat's summary, so a read out meanwhile does not undo them. */
    const summariesLearned = new Map<string, number>();
    let stop: (() => void) | undefined;
    let disposed = false;

    const set = (change: Partial<HappyAgentFormRequestsSnapshot>) => {
        if (!disposed) store.setState({ ...store.getState(), ...change }, true);
    };

    const formsApply = (forms: readonly HappyAgentForm[]) => {
        const current = store.getState();
        let next: Map<HappyAgentFormId, HappyAgentForm> | undefined;
        let sending: Set<HappyAgentFormId> | undefined;
        for (const form of forms) {
            const known = current.forms.get(form.id);
            // One that arrives after a newer copy changes nothing.
            if (known && formStale(known, form)) continue;
            next ??= new Map(current.forms);
            next.set(form.id, form);
            if (form.status !== "pending" && current.sending.has(form.id)) {
                sending ??= new Set(current.sending);
                sending.delete(form.id);
            }
        }
        if (next) set({ forms: next, ...(sending ? { sending } : {}) });
    };

    const summaryApply = (agentId: string, summary: HappyAgentFormPendingSummary | null) => {
        const summaries = new Map(store.getState().summaries);
        if (summary) summaries.set(agentId, summary);
        else summaries.delete(agentId);
        set({ summaries });
    };

    const chatRead = (agentId: string) => {
        const learned = summariesLearned.get(agentId);
        deps.source.chatRead(agentId).then(
            (answer) => {
                if (disposed) return;
                formsApply(answer.forms);
                // An event told of this chat while the read was out, so it may say less.
                if (summariesLearned.get(agentId) === learned)
                    summaryApply(agentId, answer.summary);
            },
            // The tray keeps what it had; the next event or reconnect reads again.
            () => undefined,
        );
    };

    const sink: HappyAgentFormsSourceSink = {
        formApply: (form, summary) => {
            formsApply([form]);
            if (summary === undefined) return;
            summariesLearned.set(form.agentId, (summariesLearned.get(form.agentId) ?? 0) + 1);
            summaryApply(form.agentId, summary);
        },
        summariesReplace: (summaries) => {
            set({ summaries: new Map(summaries.map((summary) => [summary.agentId, summary])) });
            // A reconnect may have missed events for the chats on screen.
            for (const agentId of open) chatRead(agentId);
        },
    };

    const failureSet = (formId: HappyAgentFormId, message: string | undefined) => {
        const failures = new Map(store.getState().failures);
        if (message === undefined) failures.delete(formId);
        else failures.set(formId, message);
        return failures;
    };

    const formAnswer: HappyAgentFormRequestsStore["formAnswer"] = async (
        formId,
        action,
        values,
        secret,
    ) => {
        const current = store.getState();
        const form = current.forms.get(formId);
        if (form?.status !== "pending")
            throw new UserError(t().desktop.formRequests.noLongerWaiting);
        if (current.sending.has(formId)) throw new UserError(t().desktop.formRequests.onItsWay);
        const answerId = answerIds.get(formId) ?? idCreate();
        answerIds.set(formId, answerId);
        set({
            sending: new Set([...current.sending, formId]),
            failures: failureSet(formId, undefined),
        });
        try {
            const answered = await deps.source.answer({
                formId,
                answerId,
                action,
                values,
                ...(secret === undefined ? {} : { secret }),
            });
            answerIds.delete(formId);
            formsApply([answered]);
            const sending = new Set(store.getState().sending);
            sending.delete(formId);
            set({ sending });
        } catch (error) {
            // Refused for good: the next answer is a new one.
            if (error instanceof HappyCloudRequestRefusal) answerIds.delete(formId);
            const message =
                error instanceof UserError ? error.message : t().desktop.formRequests.sendFailed;
            const sending = new Set(store.getState().sending);
            sending.delete(formId);
            set({ sending, failures: failureSet(formId, message) });
            throw error instanceof UserError ? error : new UserError(message, undefined, error);
        }
    };

    return {
        get: () => store.getState(),
        subscribe: (listener) => {
            // The source is followed from the first reader on, never by constructing the store.
            if (!stop && !disposed) stop = deps.source.follow(sink);
            return store.subscribe(listener);
        },
        chatOpen: (agentId) => {
            if (disposed || open.has(agentId)) return;
            open.add(agentId);
            chatRead(agentId);
        },
        formAnswer,
        [Symbol.dispose]: () => {
            disposed = true;
            stop?.();
            stop = undefined;
        },
    };
}

/* ---- Server source ------------------------------------------------------------ */

const FORM_EVENTS = ["form.created", "form.updated", "form.resolved"] as const;

/** This installation, as every answer names it in the audit trail. */
export interface HappyAgentFormsDevice {
    readonly deviceId: string;
    readonly platform: HappyAgentFormPlatform;
    readonly appVersion: string;
    readonly name?: string;
}

const record = (value: unknown) =>
    typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Readonly<Record<string, unknown>>)
        : undefined;

/**
 * GenUI Forms from happy-cluster: `GET /v0/forms/pending` on start and on
 * every reconnect, `form.*` events in between, a chat's forms from
 * `GET /v0/agents/{id}/forms`, and answers to `POST /v0/forms/{id}/answer`
 * with this device's headers. Gate it on the `genuiForms` capability.
 */
export function happyAgentFormsHttpSource(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly device: HappyAgentFormsDevice;
}): HappyAgentFormsSource {
    /** The summaries events brought while each read of them is out, which it must not undo. */
    const reads = new Set<Map<string, HappyAgentFormPendingSummary | null>>();
    const summariesRead = async (sink: HappyAgentFormsSourceSink) => {
        const learned = new Map<string, HappyAgentFormPendingSummary | null>();
        reads.add(learned);
        const answer = record(
            await deps.request("GET", "v0/forms/pending").finally(() => reads.delete(learned)),
        );
        const summaries = (Array.isArray(answer?.summaries) ? answer.summaries : []).flatMap(
            (entry: unknown) => {
                const summary = happyAgentFormPendingSummaryRead(entry);
                return summary ? [summary] : [];
            },
        );
        sink.summariesReplace([
            ...summaries.filter((summary) => !learned.has(summary.agentId)),
            ...[...learned.values()].filter((summary) => summary !== null),
        ]);
    };
    return {
        follow: (sink) => {
            const active = new AbortController();
            void (async () => {
                for await (const input of deps.sync.follow({
                    signal: active.signal,
                    events: FORM_EVENTS,
                })) {
                    if (input.kind !== "update") continue;
                    const update = input.update;
                    if (update.kind === "event") {
                        const payload = record(
                            (update.event as { readonly payload?: unknown }).payload,
                        );
                        const form = happyAgentFormRead(payload?.form);
                        if (!form) continue;
                        const summary =
                            payload?.summary === null
                                ? null
                                : happyAgentFormPendingSummaryRead(payload?.summary);
                        if (summary !== undefined)
                            for (const learned of reads) learned.set(form.agentId, summary);
                        sink.formApply(form, summary);
                        continue;
                    }
                    // A gap may have lost events: read the summaries, and the open chats, again.
                    if (update.kind === "connected" || update.kind === "state_lost")
                        void summariesRead(sink).catch(() => undefined);
                }
            })().catch(() => undefined);
            void summariesRead(sink).catch(() => undefined);
            return () => active.abort();
        },
        chatRead: async (agentId) => {
            const answer = record(
                await deps.request(
                    "GET",
                    `v0/agents/${encodeURIComponent(agentId)}/forms?status=all`,
                ),
            );
            return {
                forms: (Array.isArray(answer?.forms) ? answer.forms : []).flatMap(
                    (entry: unknown) => {
                        const form = happyAgentFormRead(entry);
                        return form ? [form] : [];
                    },
                ),
                summary: happyAgentFormPendingSummaryRead(answer?.summary) ?? null,
            };
        },
        answer: async (answer) => {
            const headers: Record<string, string> = {
                "X-Happy-Device-Id": deps.device.deviceId,
                "X-Happy-Platform": deps.device.platform,
                "X-Happy-App-Version": deps.device.appVersion,
                ...(deps.device.name ? { "X-Happy-Device-Name": deps.device.name } : {}),
            };
            const body = {
                answerId: answer.answerId,
                action: answer.action,
                values: Object.fromEntries(answer.values),
                ...(answer.secret === undefined ? {} : { secret: answer.secret }),
            };
            const path = `v0/forms/${encodeURIComponent(answer.formId)}/answer`;
            try {
                const form = happyAgentFormRead(
                    record(await deps.request("POST", path, body, headers))?.form,
                );
                if (!form) throw new UserError(t().desktop.formRequests.unreadable);
                return form;
            } catch (error) {
                // Already settled: by someone else, by its time running out, or by this answer before.
                if (error instanceof HappyCloudRequestRefusal && error.status === 409) {
                    const form = happyAgentFormRead(record(error.body)?.form);
                    if (form) return form;
                }
                if (error instanceof HappyCloudRequestRefusal && error.status === 422) {
                    const fields = record(error.body)?.fields;
                    const first = Array.isArray(fields) ? record(fields[0]) : undefined;
                    if (typeof first?.message === "string")
                        throw new HappyCloudRequestRefusal(
                            first.message,
                            error.code,
                            error.status,
                            error.body,
                        );
                }
                throw error;
            }
        },
    };
}
