import { createStore } from "zustand/vanilla";
import { UserError } from "../types.js";
import { cuid2Create } from "../utils/cuid2Create.js";
import type { HappyAgentGenUiToolCall } from "./happyAgentGenUiActionResult.js";
import {
    happyAgentGenUiFormAnswerJson,
    happyAgentGenUiFormRead,
    type HappyAgentGenUiForm,
    type HappyAgentGenUiFormAnswers,
    type HappyAgentGenUiFormDraft,
} from "./happyAgentGenUiForm.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "./happyAgentProviderCredentials.js";
import { t } from "happy-desktop-i18n";

/** One form's local state on this client: never synced, gone with the window. */
export interface HappyAgentGenUiFormLocal {
    /** What the person has typed or picked, by input name; an input not here shows its default. */
    readonly drafts: ReadonlyMap<string, HappyAgentGenUiFormDraft>;
    /** Why each marked input cannot be sent, by input name: the client's checks or the server's 422. */
    readonly errors: ReadonlyMap<string, string>;
    /** The element whose submission is on its way. */
    readonly sending: string | undefined;
    /** Why the last submission did not go through, when it failed for a reason other than its fields. */
    readonly failure: string | undefined;
    /** The form as the server's answer to a submission had it, until the call's own update says the same. */
    readonly answered: HappyAgentGenUiForm | undefined;
}

/** Every form this window has touched, by `happyAgentGenUiFormKey`. */
export type HappyAgentGenUiFormsSnapshot = ReadonlyMap<string, HappyAgentGenUiFormLocal>;

/**
 * The forms of Gen UI cards in conversations. Edits stay here; a submission
 * goes to the call's form route under one ID across every retry, and what the
 * server answers (the recorded form, or the fields it refused) comes back here.
 */
export interface HappyAgentGenUiFormsStore {
    get(): HappyAgentGenUiFormsSnapshot;
    subscribe(listener: () => void): () => void;
    /** Sets one input's local value, and clears that input's mark. */
    formDraftUpdate(
        call: HappyAgentGenUiToolCall,
        name: string,
        draft: HappyAgentGenUiFormDraft,
    ): void;
    /** Marks the inputs the client's own checks refused; an empty map clears every mark. */
    formErrorsUpdate(call: HappyAgentGenUiToolCall, errors: ReadonlyMap<string, string>): void;
    /**
     * Sends the answers once. Resolves when the server recorded a submission,
     * this one or one before it; rejects with a `UserError` when it refused the
     * fields (now marked) or could not be reached.
     */
    formSubmit(
        call: HappyAgentGenUiToolCall,
        element: string,
        answers: HappyAgentGenUiFormAnswers,
    ): Promise<void>;
    [Symbol.dispose](): void;
}

export function happyAgentGenUiFormKey(call: HappyAgentGenUiToolCall): string {
    return `${call.agentId}/${call.callId}`;
}

export const HAPPY_AGENT_GEN_UI_FORM_EMPTY: HappyAgentGenUiFormLocal = {
    drafts: new Map(),
    errors: new Map(),
    sending: undefined,
    failure: undefined,
    answered: undefined,
};

/** Retries of a submission the server may not have seen, after the first attempt. */
const RETRY_DELAYS_MS = [1_000, 3_000];

const record = (value: unknown) =>
    typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Readonly<Record<string, unknown>>)
        : undefined;

/** Whether a submission that failed so may not have reached the server, and goes again. */
export const happyAgentGenUiFormRetriable = (error: unknown): boolean =>
    error instanceof HappyCloudRequestRefusal
        ? error.status >= 500
        : error instanceof UserError && error.code === "offline";

/** Why a submission not known to have arrived did not go through, in words for its form. */
export function happyAgentGenUiFormFailureText(error: unknown): string {
    return error instanceof UserError && error.code === "offline"
        ? t().desktop.genUiForms.unreachable
        : error instanceof Error && error.message !== ""
          ? error.message
          : t().desktop.genUiForms.sendFailed;
}

/** Retries of a form submission the server may not have seen, after the first attempt. */
export const HAPPY_AGENT_GEN_UI_FORM_RETRY_DELAYS_MS: readonly number[] = RETRY_DELAYS_MS;

/** The inputs a 422 names, with the server's reason for each. */
export function happyAgentGenUiFormFieldErrorsRead(body: unknown): ReadonlyMap<string, string> {
    const errors = new Map<string, string>();
    const fields = record(body)?.fields;
    if (!Array.isArray(fields)) return errors;
    for (const field of fields) {
        const entry = record(field);
        const name = entry?.name;
        if (typeof name !== "string" || name === "") continue;
        const message = entry?.message;
        errors.set(
            name,
            typeof message === "string" && message !== ""
                ? message
                : t().desktop.genUiForms.checkAnswer,
        );
    }
    return errors;
}

export function happyAgentGenUiFormsStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly now?: () => number;
    readonly wait?: (ms: number) => Promise<void>;
}): HappyAgentGenUiFormsStore {
    const store = createStore<HappyAgentGenUiFormsSnapshot>()(() => new Map());
    const idCreate = cuid2Create(deps.now ?? Date.now);
    const wait = deps.wait ?? ((ms: number) => new Promise<void>((done) => setTimeout(done, ms)));
    /** Each form's submission ID, kept until the server answers it for good. */
    const ids = new Map<string, string>();
    let disposed = false;

    const update = (
        call: HappyAgentGenUiToolCall,
        change: (local: HappyAgentGenUiFormLocal) => HappyAgentGenUiFormLocal,
    ) => {
        if (disposed) return;
        const key = happyAgentGenUiFormKey(call);
        const next = new Map(store.getState());
        next.set(key, change(next.get(key) ?? HAPPY_AGENT_GEN_UI_FORM_EMPTY));
        store.setState(next, true);
    };

    const post = async (call: HappyAgentGenUiToolCall, body: object): Promise<unknown> => {
        const path = `v0/agents/${encodeURIComponent(call.agentId)}/tool-calls/${encodeURIComponent(call.callId)}/form`;
        for (let attempt = 0; ; attempt += 1) {
            try {
                return await deps.request("POST", path, body);
            } catch (error) {
                const delay = RETRY_DELAYS_MS[attempt];
                if (disposed || delay === undefined || !happyAgentGenUiFormRetriable(error))
                    throw error;
                await wait(delay);
            }
        }
    };

    return {
        get: store.getState,
        subscribe: (listener) => store.subscribe(listener),
        formDraftUpdate(call, name, draft) {
            update(call, (local) => {
                const drafts = new Map(local.drafts);
                drafts.set(name, draft);
                if (!local.errors.has(name)) return { ...local, drafts };
                const errors = new Map(local.errors);
                errors.delete(name);
                return { ...local, drafts, errors };
            });
        },
        formErrorsUpdate(call, errors) {
            update(call, (local) => ({ ...local, errors: new Map(errors) }));
        },
        async formSubmit(call, element, answers) {
            const key = happyAgentGenUiFormKey(call);
            const current = store.getState().get(key);
            // One submission at a time, and none once the server answered that the form closed.
            if (current?.sending !== undefined) return;
            if (current?.answered !== undefined && current.answered.state !== "open") return;
            let id = ids.get(key);
            if (id === undefined) {
                id = idCreate();
                ids.set(key, id);
            }
            update(call, (local) => ({
                ...local,
                errors: new Map(),
                sending: element,
                failure: undefined,
            }));
            const values = Object.fromEntries(
                [...answers].map(([name, answer]) => [name, happyAgentGenUiFormAnswerJson(answer)]),
            );
            try {
                const answer = await post(call, { id, element, values });
                // Recorded: the call's update brings the same form, this shows it first.
                ids.delete(key);
                const form = happyAgentGenUiFormRead(record(answer)?.form);
                update(call, (local) => ({ ...local, sending: undefined, answered: form }));
            } catch (error) {
                if (error instanceof HappyCloudRequestRefusal && error.status === 409) {
                    // Already answered, expired or cancelled: show that, as the server has it.
                    ids.delete(key);
                    const form = happyAgentGenUiFormRead(record(error.body)?.form);
                    update(call, (local) => ({ ...local, sending: undefined, answered: form }));
                    return;
                }
                if (error instanceof HappyCloudRequestRefusal && error.status === 422) {
                    // Refused outright, nothing recorded: a corrected answer goes as a new submission.
                    ids.delete(key);
                    const errors = happyAgentGenUiFormFieldErrorsRead(error.body);
                    update(call, (local) => ({
                        ...local,
                        sending: undefined,
                        errors,
                        failure: errors.size === 0 ? error.message : undefined,
                    }));
                    throw new UserError(
                        errors.size === 0 ? error.message : t().desktop.genUiForms.checkMarked,
                        "invalid",
                        error,
                    );
                }
                // Not known to have arrived: the same ID goes again on the next try.
                const message = happyAgentGenUiFormFailureText(error);
                update(call, (local) => ({ ...local, sending: undefined, failure: message }));
                throw error instanceof UserError ? error : new UserError(message, undefined, error);
            }
        },
        [Symbol.dispose]() {
            disposed = true;
        },
    };
}
