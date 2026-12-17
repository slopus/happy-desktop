import { createContext, type ReactNode } from "react";
import type {
    HappyAgentGenUiFormAnswers,
    HappyAgentGenUiFormDraft,
    HappyAgentGenUiFormLocal,
    HappyAgentGenUiFormState,
    HappyAgentGenUiFormSubmission,
} from "happy-desktop-state";
import type { GenUiInput, GenUiInputImage } from "./genUiRender";

/**
 * What a host gives a document that holds a form: the form's state as the
 * server has it, this client's local answers, and the way to send them.
 * Without it, inputs are drawn read-only and `submit` disabled.
 */
export type GenUiFormHost = {
    readonly state: HappyAgentGenUiFormState;
    /** Whether answers can be sent from here: the server takes forms and the chat takes input. */
    readonly writable: boolean;
    readonly submission: HappyAgentGenUiFormSubmission | null;
    readonly local: HappyAgentGenUiFormLocal;
    readonly draftUpdate: (name: string, draft: HappyAgentGenUiFormDraft) => void;
    readonly errorsUpdate: (errors: ReadonlyMap<string, string>) => void;
    /** Rejects when nothing was recorded; the marks and the failure come back through `local`. */
    readonly submit: (element: string, answers: HappyAgentGenUiFormAnswers) => Promise<void>;
    /** Why an open form cannot be answered here, said where its status shows. */
    readonly unavailable?: string;
};

/** The form as the renderer draws it, for the inputs and the `submit` elements. */
export type GenUiFormView = {
    readonly inputs: readonly GenUiInput[];
    /** Whether inputs take edits now: open, answerable here, and nothing on its way. */
    readonly editable: boolean;
    /** Whether `submit` can run at all: open and answerable here. */
    readonly open: boolean;
    /** Whether the form left `open`: answered, expired or cancelled. */
    readonly closed: boolean;
    readonly draftOf: (input: GenUiInput) => HappyAgentGenUiFormDraft;
    readonly draftSet: (input: GenUiInput, draft: HappyAgentGenUiFormDraft) => void;
    readonly errorOf: (name: string) => string | undefined;
    /** The form's status line, and where it shows: the `submit` row, or the first input's label row. */
    readonly note: { readonly text: string; readonly tone: "muted" | "danger" } | undefined;
    readonly noteHolder: "actions" | string | undefined;
    /** The element whose submission is on its way. */
    readonly sending: string | undefined;
    /** The element the recorded submission came from. */
    readonly chosen: string | undefined;
    /** An option's picture: a list row's square `thumb`, or a card's landscape `tile`. */
    readonly picture: (image: GenUiInputImage, key: string, role: "thumb" | "tile") => ReactNode;
    /**
     * Checks every input and sends the answers as `element`'s submission;
     * `change` is a draft set in the same gesture, such as the pick that sends.
     * Rejects when nothing was sent.
     */
    readonly send: (
        element: string,
        change?: { readonly input: GenUiInput; readonly draft: HappyAgentGenUiFormDraft },
    ) => Promise<void>;
};

export const GenUiFormContext = createContext<GenUiFormView | undefined>(undefined);
