import { useState } from "react";
import {
    HAPPY_AGENT_GEN_UI_FORM_EMPTY,
    type HappyAgentGenUiFormAnswer,
    type HappyAgentGenUiFormLocal,
    type HappyAgentGenUiFormState,
    type HappyAgentGenUiFormSubmission,
} from "happy-desktop-state";
import { genUiFormCollect, genUiFormDraftOf, genUiFormInputs } from "../../src/genUi/genUiForm";
import type { GenUiFormHost } from "../../src/genUi/genUiFormContext";
import { GenUiRenderView } from "../../src/genUi/GenUiRenderView";
import { GenUiScreen, genUiFixtureRead, type GenUiFixture } from "../genUiFixtures";
import { ComponentPage, Specimen } from "../kit";

export const componentNumber = "C-399";

/*
 * Gen UI forms in every state they can be in, each a document from
 * `assets/genui/forms/`. A form's state is drawn from props alone; the open
 * specimens keep their answers locally and "send" them after a moment, as a
 * server's answer would arrive, so a form can be filled in and sent here.
 */

const fixtures: readonly GenUiFixture[] = Object.entries(
    import.meta.glob<string>("../assets/genui/forms/*.json", {
        eager: true,
        import: "default",
        query: "?raw",
    }),
)
    .map(([path, text]) =>
        genUiFixtureRead((path.split("/").at(-1) ?? path).replace(/\.render\.json$/u, ""), text),
    )
    .sort((left, right) => left.name.localeCompare(right.name));

/** What each form was answered with, as the server records a submission. */
const SUBMITTED: Readonly<
    Record<
        string,
        { readonly element: string; readonly values: Record<string, HappyAgentGenUiFormAnswer> }
    >
> = {
    "18-form": {
        element: "button",
        values: {
            city: { selected: [], other: "Porto" },
            start: "2027-03-02",
            people: "14",
            food: { selected: ["veg", "gf"], other: null },
            notes: "Two of us need step-free rooms.",
            plus_one: true,
        },
    },
    "19-form-pick": { element: "select", values: { cover: { selected: ["forest"], other: null } } },
    "20-form-approve": {
        element: "choices.0",
        values: { note: "Sorry about the dent: credit is on its way.", decision: "credit" },
    },
    "20-form-welcome": {
        element: "button",
        values: {
            picture: { selected: [], other: "A window over a quiet harbour" },
            launch: "2027-03-02",
            extras: { selected: ["tips", "shortcuts"], other: null },
            contact: "maya@example.com",
            tour: true,
        },
    },
    "21-form-approval": {
        element: "button-2",
        values: {
            rollout: "25",
            note: "Crash rate doubled on Windows; hold until the fix lands.",
            agree: true,
            decision: "reject",
        },
    },
    "22-form-pick-once": {
        element: "select",
        values: { choice: { selected: ["b"], other: null } },
    },
    "23-form-lists": {
        element: "button",
        values: {
            audience: { selected: ["team"], other: null },
            sections: { selected: ["shipped", "risks"], other: null },
            day: { selected: ["friday"], other: null },
            link: "https://dash.example.com/weekly",
            title: "Weekly report",
        },
    },
};

type Variant =
    | "open"
    | "invalid"
    | "sending"
    | "failed"
    | "submitted"
    | "expired"
    | "cancelled"
    | "unserved";

const VARIANTS: readonly {
    readonly variant: Variant;
    readonly label: string;
    readonly detail: string;
}[] = [
    {
        variant: "open",
        label: "Open",
        detail: "Fill it in and send it: the answer comes back after a moment.",
    },
    {
        variant: "invalid",
        label: "Checked",
        detail: "Sent untouched: the client's checks mark every field that can't go.",
    },
    {
        variant: "sending",
        label: "Sending",
        detail: "On its way: fields read-only, the activated submit holds its spinner.",
    },
    {
        variant: "failed",
        label: "Not sent",
        detail: "The server couldn't be reached: the answers stay, the reason sits in the status.",
    },
    {
        variant: "submitted",
        label: "Submitted",
        detail: "Read-only with the recorded answers; the submit that sent it is marked, the others spent.",
    },
    {
        variant: "expired",
        label: "Expired",
        detail: "A waiting form whose time ran out: defaults, read-only, a muted note.",
    },
    {
        variant: "cancelled",
        label: "Cancelled",
        detail: "The run was stopped: defaults, read-only, a muted note.",
    },
    {
        variant: "unserved",
        label: "Server without forms",
        detail: "No forms capability: inputs read-only, submit disabled.",
    },
];

function submissionOf(name: string): HappyAgentGenUiFormSubmission {
    const recorded = SUBMITTED[name] ?? { element: "button", values: {} };
    return {
        element: recorded.element,
        values: new Map(Object.entries(recorded.values)),
        userId: "blueprint",
        at: 1_797_000_000_000,
    };
}

function FormSpecimen(props: {
    fixture: GenUiFixture;
    variant: Variant;
    number: string;
    label: string;
    detail: string;
}) {
    const { fixture, variant } = props;
    const document = "error" in fixture.document ? undefined : fixture.document;
    const inputs = genUiFormInputs(document?.root);
    const initial = (): HappyAgentGenUiFormLocal => {
        if (variant === "invalid") {
            const collected = genUiFormCollect(inputs, (input) =>
                genUiFormDraftOf(input, undefined),
            );
            return {
                ...HAPPY_AGENT_GEN_UI_FORM_EMPTY,
                errors: "errors" in collected ? collected.errors : new Map(),
            };
        }
        if (variant === "sending")
            return {
                ...HAPPY_AGENT_GEN_UI_FORM_EMPTY,
                sending: SUBMITTED[fixture.name]?.element ?? "button",
            };
        if (variant === "failed")
            return {
                ...HAPPY_AGENT_GEN_UI_FORM_EMPTY,
                failure: "Couldn’t reach the server. Try again.",
            };
        return HAPPY_AGENT_GEN_UI_FORM_EMPTY;
    };
    const [local, setLocal] = useState<HappyAgentGenUiFormLocal>(initial);
    const [state, setState] = useState<HappyAgentGenUiFormState>(
        variant === "submitted"
            ? "submitted"
            : variant === "expired"
              ? "expired"
              : variant === "cancelled"
                ? "cancelled"
                : "open",
    );
    const [submission, setSubmission] = useState<HappyAgentGenUiFormSubmission | null>(
        variant === "submitted" ? submissionOf(fixture.name) : null,
    );
    const host: GenUiFormHost = {
        state,
        writable: variant !== "unserved",
        submission,
        local,
        draftUpdate: (name, draft) =>
            setLocal((current) => {
                const drafts = new Map(current.drafts).set(name, draft);
                const errors = new Map(current.errors);
                errors.delete(name);
                return { ...current, drafts, errors };
            }),
        errorsUpdate: (errors) => setLocal((current) => ({ ...current, errors })),
        submit: (element, answers) => {
            setLocal((current) => ({
                ...current,
                sending: element,
                failure: undefined,
                errors: new Map(),
            }));
            return new Promise((resolve) =>
                setTimeout(() => {
                    setSubmission({
                        element,
                        values: answers,
                        userId: "blueprint",
                        at: Date.now(),
                    });
                    setState("submitted");
                    setLocal((current) => ({ ...current, sending: undefined }));
                    resolve();
                }, 700),
            );
        },
        ...(variant === "unserved"
            ? { unavailable: "This server can’t take answers from Happy yet." }
            : {}),
    };
    return (
        <Specimen
            detail={props.detail}
            label={`${fixture.name} · ${props.label}`}
            number={props.number}
            stage="surface"
        >
            {document ? (
                <GenUiScreen name={`${fixture.name}-${variant}`}>
                    <GenUiRenderView
                        document={document}
                        fileUrl={fixture.fileUrl}
                        form={host}
                        framed
                        still
                    />
                </GenUiScreen>
            ) : null}
        </Specimen>
    );
}

export function GenUiFormsPage() {
    return (
        <ComponentPage
            number={componentNumber}
            title="Gen UI forms"
            summary="Forms in Gen UI cards (FORMS.md): text fields, toggles and selects in every layout, checked on the client and sent once by a submit. Each form shows open, checked, sending, not sent, submitted, expired, cancelled and on a server without forms; a form's height is the same in every state."
            width={GEN_UI_FORMS_WIDTH}
        >
            {fixtures.flatMap((fixture, index) =>
                VARIANTS.map((entry, step) => (
                    <FormSpecimen
                        detail={entry.detail}
                        fixture={fixture}
                        key={`${fixture.name}-${entry.variant}`}
                        label={entry.label}
                        number={`${String(index + 1).padStart(2, "0")}${String.fromCharCode(97 + step)}`}
                        variant={entry.variant}
                    />
                )),
            )}
        </ComponentPage>
    );
}

const GEN_UI_FORMS_WIDTH = 720 + 2 * 12 + 2 * 16 + 96;
