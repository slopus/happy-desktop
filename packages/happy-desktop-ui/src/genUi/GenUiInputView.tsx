import { useContext, useId, type ReactNode } from "react";
import type { HappyAgentGenUiFormDraft } from "happy-desktop-state";
import { Button } from "../Button";
import { Checkbox } from "../Checkbox";
import { Select } from "../Select";
import { TextField, type TextFieldType } from "../TextField";
import { GenUiFormContext, type GenUiFormView } from "./genUiFormContext";
import { genUiFormPickSends } from "./genUiForm";
import { GenUiIcon } from "./GenUiIcon";
import type {
    GenUiInput,
    GenUiInputOption,
    GenUiSelectInput,
    GenUiTextInput,
    GenUiToggleInput,
} from "./genUiRender";
import { t } from "happy-desktop-i18n";

/*
 * The `input` primitive (FORMS.md): one answer of the card's form. Every
 * input keeps one box in every state, so a form holds its height whether it
 * is open, being sent, answered, expired or cancelled. A mark (a field's
 * error, or the form's status where it has no `submit` row) takes the label
 * row's trailing end rather than a line of its own, and the free-form answer
 * of a select is always drawn, taken up as soon as it is typed in.
 */

type SelectDraft = Extract<HappyAgentGenUiFormDraft, { kind: "select" }>;

/** The label line: the label, its required mark, and the trailing mark. */
function FieldHead(props: { input: GenUiInput; form: GenUiFormView; htmlFor?: string }) {
    const { input, form } = props;
    const error = form.errorOf(input.name);
    const note = form.noteHolder === input.name ? form.note : undefined;
    const mark = error ?? note?.text;
    const label = (
        <>
            {input.label}
            {input.required ? (
                <span aria-hidden="true" className="gen-ui-field__required">
                    *
                </span>
            ) : null}
        </>
    );
    return (
        <div className="gen-ui-field__head">
            {props.htmlFor ? (
                <label className="gen-ui-field__label" htmlFor={props.htmlFor}>
                    {label}
                </label>
            ) : (
                <span className="gen-ui-field__label">{label}</span>
            )}
            <span
                className="gen-ui-field__mark"
                data-tone={error !== undefined ? "danger" : note?.tone}
                role={error !== undefined ? "alert" : undefined}
                title={mark}
            >
                {mark}
            </span>
        </div>
    );
}

function Help(props: { input: GenUiInput }) {
    return props.input.help === undefined ? null : (
        <p className="gen-ui-field__help">{props.input.help}</p>
    );
}

const fieldTypes: Record<GenUiTextInput["kind"], TextFieldType> = {
    text: "text",
    multiline: "text",
    email: "email",
    url: "url",
    number: "text",
    date: "date",
};

function TextInputView(props: { input: GenUiTextInput; form: GenUiFormView }) {
    const { input, form } = props;
    const id = useId();
    const draft = form.draftOf(input);
    const value = draft.kind === "text" ? draft.text : "";
    return (
        <div
            className="gen-ui-field"
            data-gen-ui-key={input.key}
            data-invalid={form.errorOf(input.name) !== undefined ? "" : undefined}
            data-kind={input.kind}
        >
            <FieldHead form={form} htmlFor={id} input={input} />
            <TextField
                fullWidth
                id={id}
                {...(input.kind === "number" ? { inputMode: "decimal" as const } : {})}
                multiline={input.kind === "multiline"}
                name={input.name}
                onValueChange={(text) => form.draftSet(input, { kind: "text", text })}
                {...(input.placeholder === undefined ? {} : { placeholder: input.placeholder })}
                disabled={!form.editable}
                required={input.required}
                rows={3}
                type={fieldTypes[input.kind]}
                value={value}
            />
            <Help input={input} />
        </div>
    );
}

function ToggleInputView(props: { input: GenUiToggleInput; form: GenUiFormView }) {
    const { input, form } = props;
    const id = useId();
    const draft = form.draftOf(input);
    const error = form.errorOf(input.name);
    const note = form.noteHolder === input.name ? form.note : undefined;
    const mark = error ?? note?.text;
    return (
        <div
            className="gen-ui-field"
            data-gen-ui-key={input.key}
            data-invalid={error !== undefined ? "" : undefined}
            data-kind="toggle"
        >
            <div className="gen-ui-toggle">
                <Checkbox
                    checked={draft.kind === "toggle" && draft.on}
                    disabled={!form.editable}
                    id={id}
                    name={input.name}
                    onChange={(on) => form.draftSet(input, { kind: "toggle", on })}
                />
                <label className="gen-ui-toggle__text" htmlFor={id}>
                    <span className="gen-ui-field__label">
                        {input.label}
                        {input.required ? (
                            <span aria-hidden="true" className="gen-ui-field__required">
                                *
                            </span>
                        ) : null}
                    </span>
                    {input.description === undefined ? null : (
                        <span className="gen-ui-toggle__description">{input.description}</span>
                    )}
                </label>
                <span
                    className="gen-ui-field__mark"
                    data-tone={error !== undefined ? "danger" : note?.tone}
                    role={error !== undefined ? "alert" : undefined}
                    title={mark}
                >
                    {mark}
                </span>
            </div>
            <Help input={input} />
        </div>
    );
}

/** A radio dot or a check box, drawn on or off in the same box. */
function Mark(props: { multiple: boolean; on: boolean }) {
    return (
        <span
            aria-hidden="true"
            className="gen-ui-option-mark"
            data-on={props.on ? "" : undefined}
            data-shape={props.multiple ? "check" : "radio"}
        >
            {props.multiple && props.on ? <GenUiIcon name="check" size={12} /> : null}
        </span>
    );
}

function OptionText(props: { option: GenUiInputOption }) {
    const { option } = props;
    return (
        <span className="gen-ui-option__text">
            <span className="gen-ui-option__label">{option.label}</span>
            {option.description === undefined ? null : (
                <span className="gen-ui-option__description">{option.description}</span>
            )}
        </span>
    );
}

function SelectInputView(props: { input: GenUiSelectInput; form: GenUiFormView }) {
    const { input, form } = props;
    const otherId = useId();
    const fieldId = useId();
    const current = form.draftOf(input);
    const draft: SelectDraft =
        current.kind === "select"
            ? current
            : { kind: "select", selected: [], otherPicked: false, otherText: "" };
    const sends = genUiFormPickSends(input, form.inputs);
    const set = (next: SelectDraft) => form.draftSet(input, next);
    const pick = (value: string) => {
        if (!form.editable) return;
        if (!input.multiple) {
            const next: SelectDraft = { ...draft, selected: [value], otherPicked: false };
            set(next);
            // Its failure shows as the form's status; the pick stays to be sent again.
            if (sends) form.send(input.key, { input, draft: next }).catch(() => undefined);
            return;
        }
        const on = draft.selected.includes(value);
        set({
            ...draft,
            selected: on
                ? draft.selected.filter((picked) => picked !== value)
                : // Kept in option order, as the agent listed them.
                  input.options
                      .map((option) => option.value)
                      .filter((option) => option === value || draft.selected.includes(option)),
        });
    };
    const otherPick = (picked: boolean, text = draft.otherText) =>
        set({
            ...draft,
            otherText: text,
            otherPicked: picked,
            selected: picked && !input.multiple ? [] : draft.selected,
        });
    const on = (value: string) => draft.selected.includes(value);
    const role = input.multiple ? "checkbox" : "radio";
    const disabled = !form.editable;
    const busy = sends && form.sending === input.key;
    let options: ReactNode;
    switch (input.layout) {
        case "dropdown":
            options = (
                <Select
                    fullWidth
                    id={fieldId}
                    disabled={disabled}
                    name={input.name}
                    onValueChange={pick}
                    options={input.options.map((option) => ({
                        value: option.value,
                        label: option.label,
                    }))}
                    placeholder={t().conversation.genUiInput.choose}
                    value={draft.selected[0] ?? ""}
                />
            );
            break;
        case "chips":
            options = (
                <div className="gen-ui-chips" role={input.multiple ? "group" : "radiogroup"}>
                    {input.options.map((option) => (
                        <Button
                            aria-checked={on(option.value)}
                            className="gen-ui-button"
                            data-chip=""
                            data-picked={on(option.value) ? "" : undefined}
                            disabled={disabled}
                            key={option.value}
                            onClick={() => pick(option.value)}
                            role={role}
                            size="small"
                            variant="secondary"
                            working={busy && on(option.value)}
                        >
                            {option.icon ? (
                                <GenUiIcon
                                    className="gen-ui-button__glyph"
                                    name={option.icon}
                                    size={14}
                                />
                            ) : null}
                            <span className="gen-ui-button__label">{option.label}</span>
                        </Button>
                    ))}
                </div>
            );
            break;
        case "cards":
            options = (
                <div
                    className="gen-ui-cards"
                    data-count={Math.min(input.options.length, 3)}
                    role={input.multiple ? "group" : "radiogroup"}
                >
                    {input.options.map((option) => (
                        <button
                            aria-checked={on(option.value)}
                            className="gen-ui-card-option"
                            data-busy={busy && on(option.value) ? "" : undefined}
                            data-picked={on(option.value) ? "" : undefined}
                            disabled={disabled}
                            key={option.value}
                            onClick={() => pick(option.value)}
                            role={role}
                            type="button"
                        >
                            <span className="gen-ui-card-option__picture">
                                {option.image ? (
                                    form.picture(
                                        option.image,
                                        `${input.key}.${option.value}`,
                                        "tile",
                                    )
                                ) : (
                                    <span className="gen-ui-card-option__blank">
                                        <GenUiIcon name={option.icon ?? "image"} size={20} />
                                    </span>
                                )}
                                <span className="gen-ui-card-option__check">
                                    <Mark multiple={input.multiple} on={on(option.value)} />
                                </span>
                            </span>
                            <OptionText option={option} />
                        </button>
                    ))}
                </div>
            );
            break;
        default:
            options = (
                <div className="gen-ui-options" role={input.multiple ? "group" : "radiogroup"}>
                    {input.options.map((option) => (
                        <button
                            aria-checked={on(option.value)}
                            className="gen-ui-option"
                            data-picked={on(option.value) ? "" : undefined}
                            disabled={disabled}
                            key={option.value}
                            onClick={() => pick(option.value)}
                            role={role}
                            type="button"
                        >
                            <Mark multiple={input.multiple} on={on(option.value)} />
                            {option.image ? (
                                form.picture(option.image, `${input.key}.${option.value}`, "thumb")
                            ) : option.icon ? (
                                <GenUiIcon
                                    className="gen-ui-option__icon"
                                    name={option.icon}
                                    size={16}
                                />
                            ) : null}
                            <OptionText option={option} />
                        </button>
                    ))}
                </div>
            );
    }
    const other = input.other;
    return (
        <div
            className="gen-ui-field"
            data-gen-ui-key={input.key}
            data-invalid={form.errorOf(input.name) !== undefined ? "" : undefined}
            data-kind="select"
            data-layout={input.layout}
            role={input.layout === "dropdown" ? undefined : "group"}
            aria-label={input.layout === "dropdown" ? undefined : input.label}
        >
            <FieldHead
                form={form}
                input={input}
                {...(input.layout === "dropdown" ? { htmlFor: fieldId } : {})}
            />
            {options}
            {other ? (
                <div className="gen-ui-other" data-picked={draft.otherPicked ? "" : undefined}>
                    <button
                        aria-checked={draft.otherPicked}
                        aria-label={other.label}
                        className="gen-ui-other__mark"
                        disabled={disabled}
                        onClick={() => otherPick(!draft.otherPicked || !input.multiple)}
                        role={role}
                        type="button"
                    >
                        <Mark multiple={input.multiple} on={draft.otherPicked} />
                        <span className="gen-ui-option__label">{other.label}</span>
                    </button>
                    <TextField
                        aria-label={other.label}
                        fullWidth
                        id={otherId}
                        onValueChange={(text) =>
                            otherPick(text.trim() !== "" || draft.otherPicked, text)
                        }
                        placeholder={
                            other.placeholder ?? t().conversation.genUiInput.otherPlaceholder
                        }
                        disabled={disabled}
                        size="small"
                        value={draft.otherText}
                    />
                </div>
            ) : null}
            <Help input={input} />
        </div>
    );
}

/** One `input` element; outside a form's host it is drawn read-only with its defaults. */
export function GenUiInputView(props: { node: GenUiInput }) {
    const form = useContext(GenUiFormContext);
    if (!form) return null;
    const { node } = props;
    switch (node.kind) {
        case "toggle":
            return <ToggleInputView form={form} input={node} />;
        case "select":
            return <SelectInputView form={form} input={node} />;
        default:
            return <TextInputView form={form} input={node} />;
    }
}
