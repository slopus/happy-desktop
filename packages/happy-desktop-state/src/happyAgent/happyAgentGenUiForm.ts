import type { HappyAgentGenUiToolCall } from "./happyAgentGenUiActionResult.js";

/*
 * Gen UI forms (happy-cluster docs/genui/FORMS.md): a card the `gen_ui` tool
 * showed that collects answers and sends them once. The form's state is the
 * server's, carried on its tool call and kept current by the call's updates;
 * what the person types before sending stays on this client.
 */

/** Where a form stands; only `open` takes answers. */
export type HappyAgentGenUiFormState = "open" | "submitted" | "expired" | "cancelled";

/** A select's answer: the options picked, and the free-form answer when that was picked. */
export interface HappyAgentGenUiFormSelectAnswer {
    readonly selected: readonly string[];
    readonly other: string | null;
}

/**
 * One answer as the server records it: a text field's string (`null` when an
 * optional one was left empty), a toggle's boolean, a select's picks, or a
 * fixed value a `submit` element added (string, number, boolean or strings).
 */
export type HappyAgentGenUiFormAnswer =
    | string
    | number
    | boolean
    | null
    | readonly string[]
    | HappyAgentGenUiFormSelectAnswer;

export type HappyAgentGenUiFormAnswers = ReadonlyMap<string, HappyAgentGenUiFormAnswer>;

/** What the first submission recorded: the element that sent it and every answer. */
export interface HappyAgentGenUiFormSubmission {
    /** The render key of the `submit` element, or of a `submitOnPick` select. */
    readonly element: string;
    readonly values: HappyAgentGenUiFormAnswers;
    readonly userId: string;
    readonly at: number;
}

/** A form's state as the server keeps it on its tool call. */
export interface HappyAgentGenUiForm {
    /** `wait`: the call waits for the answer; `background`: it arrives as a message. */
    readonly mode: "wait" | "background";
    readonly state: HappyAgentGenUiFormState;
    readonly expiresAt: number | null;
    readonly submission: HappyAgentGenUiFormSubmission | null;
}

/**
 * One input's local value while the form is open. A select keeps the
 * free-form text apart from whether it is picked, so picking an option and
 * back again keeps what was typed.
 */
export type HappyAgentGenUiFormDraft =
    | { readonly kind: "text"; readonly text: string }
    | { readonly kind: "toggle"; readonly on: boolean }
    | {
          readonly kind: "select";
          readonly selected: readonly string[];
          readonly otherPicked: boolean;
          readonly otherText: string;
      };

/**
 * The answer message the server delivers for a background form
 * (`metadata.genUiForm`): the call it answers and what was submitted.
 */
export interface HappyAgentGenUiFormAnswerMessage {
    readonly toolCall: HappyAgentGenUiToolCall;
    readonly element: string;
    readonly status: "submitted";
    readonly values: HappyAgentGenUiFormAnswers;
    readonly submittedBy: string;
    readonly at: number;
}

type Wire = Readonly<Record<string, unknown>>;
const record = (value: unknown): Wire | undefined =>
    typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Wire)
        : undefined;
const text = (value: unknown): string | undefined =>
    typeof value === "string" && value.length > 0 ? value : undefined;
const time = (value: unknown): number | undefined =>
    typeof value === "number" && Number.isFinite(value) ? value : undefined;

function answerRead(value: unknown): HappyAgentGenUiFormAnswer | undefined {
    if (value === null || typeof value === "string" || typeof value === "boolean") return value;
    if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
    if (Array.isArray(value))
        return value.every((item) => typeof item === "string") ? (value as string[]) : undefined;
    const pick = record(value);
    if (!pick || !Array.isArray(pick.selected)) return undefined;
    if (!pick.selected.every((item) => typeof item === "string")) return undefined;
    if (pick.other !== null && typeof pick.other !== "string") return undefined;
    return { selected: pick.selected as string[], other: pick.other };
}

/** Answers by input name; a malformed answer is left out. */
function answersRead(value: unknown): HappyAgentGenUiFormAnswers | undefined {
    const source = record(value);
    if (!source) return undefined;
    const answers = new Map<string, HappyAgentGenUiFormAnswer>();
    for (const [name, answer] of Object.entries(source)) {
        const read = answerRead(answer);
        if (read !== undefined) answers.set(name, read);
    }
    return answers;
}

const STATES: ReadonlySet<string> = new Set(["open", "submitted", "expired", "cancelled"]);

/** Reads a tool call's `form` off the wire; `undefined` when absent or malformed. Never throws. */
export function happyAgentGenUiFormRead(value: unknown): HappyAgentGenUiForm | undefined {
    const form = record(value);
    if (!form) return undefined;
    const { mode, state, expiresAt } = form;
    if ((mode !== "wait" && mode !== "background") || typeof state !== "string") return undefined;
    if (!STATES.has(state)) return undefined;
    if (expiresAt !== null && time(expiresAt) === undefined) return undefined;
    let submission: HappyAgentGenUiFormSubmission | null = null;
    const recorded = record(form.submission);
    if (recorded) {
        const element = text(recorded.element);
        const values = answersRead(recorded.values);
        const userId = text(recorded.userId);
        const at = time(recorded.at);
        if (element && values && userId && at !== undefined)
            submission = { element, values, userId, at };
    }
    return {
        mode,
        state: state as HappyAgentGenUiFormState,
        expiresAt: expiresAt as number | null,
        submission,
    };
}

/** Reads a message's `metadata.genUiForm`; `undefined` when absent or malformed. Never throws. */
export function happyAgentGenUiFormAnswerMessageRead(
    value: unknown,
): HappyAgentGenUiFormAnswerMessage | undefined {
    const answer = record(value);
    const call = record(answer?.toolCall);
    const agentId = text(call?.agentId);
    const callId = text(call?.callId);
    const element = text(answer?.element);
    const values = answersRead(answer?.values);
    const submittedBy = text(answer?.submittedBy);
    const at = time(answer?.at);
    if (
        !agentId ||
        !callId ||
        !element ||
        answer?.status !== "submitted" ||
        !values ||
        !submittedBy ||
        at === undefined
    )
        return undefined;
    return {
        toolCall: { agentId, callId },
        element,
        status: "submitted",
        values,
        submittedBy,
        at,
    };
}

/**
 * The form as it stands: the call's own state, unless an answer this client
 * received already says it closed. A form only ever leaves `open`, so a closed
 * state is never taken back by an older open one.
 */
export function happyAgentGenUiFormCurrent(
    fromCall: HappyAgentGenUiForm,
    answered: HappyAgentGenUiForm | undefined,
): HappyAgentGenUiForm {
    if (!answered || fromCall.state !== "open") return fromCall;
    return answered.state === "open" ? fromCall : answered;
}

/** One answer as JSON for the submission's body. */
export function happyAgentGenUiFormAnswerJson(answer: HappyAgentGenUiFormAnswer): unknown {
    if (answer === null || typeof answer !== "object") return answer;
    if (Array.isArray(answer)) return [...(answer as readonly string[])];
    const pick = answer as HappyAgentGenUiFormSelectAnswer;
    return { selected: [...pick.selected], other: pick.other };
}
