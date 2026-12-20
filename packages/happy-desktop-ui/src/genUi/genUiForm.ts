import type {
    HappyAgentGenUiFormAnswer,
    HappyAgentGenUiFormAnswers,
    HappyAgentGenUiFormDraft,
} from "happy-desktop-state";
import type { GenUiInput, GenUiRenderNode, GenUiSelectInput } from "./genUiRender";
import { t } from "happy-desktop-i18n";

/*
 * The form a render document holds (FORMS.md): every `input` in it, what each
 * shows before and after it is answered, and the checks run before anything
 * is sent. The document holds one form, so every input belongs to it.
 */

/** Every input in the document, the first of each name, in document order. */
export function genUiFormInputs(root: GenUiRenderNode | undefined): readonly GenUiInput[] {
    const inputs: GenUiInput[] = [];
    const names = new Set<string>();
    const visit = (node: GenUiRenderNode) => {
        if (node.type === "input") {
            if (!names.has(node.name)) {
                names.add(node.name);
                inputs.push(node);
            }
            return;
        }
        // Both layouts of a `switch` hold the same inputs; either names them.
        if (node.type === "switch") {
            if (node.regular) visit(node.regular);
            if (node.compact) visit(node.compact);
            return;
        }
        if ("children" in node) for (const child of node.children) visit(child);
    };
    if (root) visit(root);
    return inputs;
}

/** Whether a pick sends the form: a `submitOnPick` select that is the form's only input. */
export function genUiFormPickSends(
    input: GenUiInput,
    inputs: readonly GenUiInput[],
): input is GenUiSelectInput {
    return input.kind === "select" && input.submitOnPick && inputs.length === 1;
}

/** What an input shows before anyone touches it. */
export function genUiFormDraftDefault(input: GenUiInput): HappyAgentGenUiFormDraft {
    switch (input.kind) {
        case "toggle":
            return { kind: "toggle", on: input.default };
        case "select":
            return { kind: "select", selected: input.default, otherPicked: false, otherText: "" };
        default:
            return { kind: "text", text: input.default };
    }
}

/** An input's draft, when it is one of the input's own kind; otherwise its default. */
export function genUiFormDraftOf(
    input: GenUiInput,
    draft: HappyAgentGenUiFormDraft | undefined,
): HappyAgentGenUiFormDraft {
    const kind = input.kind === "toggle" || input.kind === "select" ? input.kind : "text";
    return draft?.kind === kind ? draft : genUiFormDraftDefault(input);
}

/** What a submitted answer shows as, for the read-only form. */
export function genUiFormDraftFromAnswer(
    input: GenUiInput,
    answer: HappyAgentGenUiFormAnswer | undefined,
): HappyAgentGenUiFormDraft {
    switch (input.kind) {
        case "toggle":
            return { kind: "toggle", on: answer === true };
        case "select": {
            const pick =
                typeof answer === "object" && answer !== null && !Array.isArray(answer)
                    ? (answer as {
                          readonly selected: readonly string[];
                          readonly other: string | null;
                      })
                    : undefined;
            return {
                kind: "select",
                selected: pick?.selected ?? [],
                otherPicked: pick?.other !== null && pick?.other !== undefined,
                otherText: pick?.other ?? "",
            };
        }
        default:
            return {
                kind: "text",
                text:
                    typeof answer === "string"
                        ? answer
                        : typeof answer === "number"
                          ? String(answer)
                          : "",
            };
    }
}

/** The answer an input sends from its draft. */
export function genUiFormAnswerOf(
    input: GenUiInput,
    draft: HappyAgentGenUiFormDraft,
): HappyAgentGenUiFormAnswer {
    if (draft.kind === "toggle") return draft.on;
    if (draft.kind === "select")
        return {
            selected: draft.selected,
            other: draft.otherPicked ? draft.otherText.trim() : null,
        };
    // An optional field left empty is no answer.
    return draft.text.trim() === "" && !input.required ? null : draft.text;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;
const NUMBER = /^[+-]?(\d+(\.\d*)?|\.\d+)$/u;
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/u;

function dateValid(value: string): boolean {
    const parts = DATE.exec(value);
    if (!parts) return false;
    const [year, month, day] = [Number(parts[1]), Number(parts[2]), Number(parts[3])];
    const date = new Date(Date.UTC(year, month - 1, day));
    return (
        date.getUTCFullYear() === year &&
        date.getUTCMonth() === month - 1 &&
        date.getUTCDate() === day
    );
}

/** Why an input cannot be sent as it stands, or `undefined` when it can. */
export function genUiFormCheck(
    input: GenUiInput,
    draft: HappyAgentGenUiFormDraft,
): string | undefined {
    const words = t().conversation.genUiForm;
    if (input.kind === "toggle")
        return input.required && !(draft.kind === "toggle" && draft.on)
            ? words.required
            : undefined;
    if (input.kind === "select") {
        if (draft.kind !== "select") return undefined;
        if (draft.otherPicked && draft.otherText.trim() === "") return words.writeAnswer;
        const picked = draft.selected.length + (draft.otherPicked ? 1 : 0);
        if (input.required && picked === 0) return words.pickOne;
        if (input.multiple && picked > 0) {
            if (input.min !== undefined && picked < input.min)
                return words.pickAtLeast({ count: String(input.min) });
            if (input.max !== undefined && picked > input.max)
                return words.pickAtMost({ count: String(input.max) });
        }
        return undefined;
    }
    const value = draft.kind === "text" ? draft.text : "";
    if (value.trim() === "") return input.required ? words.required : undefined;
    const length = [...value].length;
    if (input.minLength !== undefined && length < input.minLength)
        return words.minCharacters({ count: String(input.minLength) });
    const maxLength = input.maxLength ?? 20_000;
    if (length > maxLength) return words.maxCharacters({ count: String(maxLength) });
    switch (input.kind) {
        case "email":
            return EMAIL.test(value.trim()) ? undefined : words.email;
        case "url": {
            const url = URL.parse(value.trim());
            return url && (url.protocol === "https:" || url.protocol === "http:")
                ? undefined
                : words.webAddress;
        }
        case "number": {
            if (!NUMBER.test(value.trim())) return words.number;
            const number = Number(value.trim());
            if (input.min !== undefined && number < input.min)
                return words.atLeast({ value: String(input.min) });
            if (input.max !== undefined && number > input.max)
                return words.atMost({ value: String(input.max) });
            return undefined;
        }
        case "date":
            return dateValid(value.trim()) ? undefined : words.date;
        default:
            return undefined;
    }
}

/** Every input's answer, or the inputs that cannot be sent and why. */
export function genUiFormCollect(
    inputs: readonly GenUiInput[],
    draftOf: (input: GenUiInput) => HappyAgentGenUiFormDraft,
):
    | { readonly answers: HappyAgentGenUiFormAnswers }
    | { readonly errors: ReadonlyMap<string, string> } {
    const answers = new Map<string, HappyAgentGenUiFormAnswer>();
    const errors = new Map<string, string>();
    for (const input of inputs) {
        const draft = draftOf(input);
        const error = genUiFormCheck(input, draft);
        if (error !== undefined) errors.set(input.name, error);
        else answers.set(input.name, genUiFormAnswerOf(input, draft));
    }
    return errors.size > 0 ? { errors } : { answers };
}
