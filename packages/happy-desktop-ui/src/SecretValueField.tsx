import { useId, useState } from "react";
import { Box } from "./Box";
import { Button } from "./Button";
import { TextField, type TextFieldProps } from "./TextField";

export type SecretValueFieldProps = Omit<TextFieldProps, "type"> & {
    /** Starts with the value shown, for fixtures; a person always starts with it hidden. */
    readonly initialShown?: boolean;
};

/**
 * A write-only value being typed, hidden until the person shows it. A single
 * line hides as a password; several lines stay a textarea masked by CSS, so a
 * pasted key or certificate keeps its line breaks. Showing or hiding never
 * touches the value. One row of a textarea reads as a single-line field that
 * does not wrap, yet keeps a pasted value's line breaks. A labelled field keeps its show/hide toggle beside the
 * label, so the well spans the row; an unlabelled one keeps it beside the well.
 */
export function SecretValueField(props: SecretValueFieldProps) {
    const { initialShown, ...field } = props;
    const [shown, setShown] = useState(initialShown ?? false);
    const generatedId = useId();
    const fieldId = field.id ?? `happy-secret-value-field-${generatedId}`;
    const type = field.multiline || shown ? "text" : "password";
    const toggle = (size: "small" | "medium") => (
        <Box className="happy-secret-value-field__toggle">
            <Button
                aria-label={shown ? "Hide value" : "Show value"}
                aria-pressed={shown}
                disabled={field.disabled}
                icon={shown ? "eye-off" : "eye"}
                iconOnly
                onClick={() => setShown(!shown)}
                size={size}
                variant="ghost"
            />
        </Box>
    );
    if (!field.label) {
        return (
            <Box
                className="happy-secret-value-field"
                data-happy-desktop-ui="secret-value-field"
                data-one-line={field.multiline && field.rows === 1 ? "" : undefined}
                data-shown={shown ? "" : undefined}
            >
                <TextField {...field} type={type} />
                {toggle("medium")}
            </Box>
        );
    }
    const { label, ...unlabelled } = field;
    return (
        <Box
            className="happy-secret-value-field"
            data-happy-desktop-ui="secret-value-field"
            data-labelled=""
            data-one-line={field.multiline && field.rows === 1 ? "" : undefined}
            data-shown={shown ? "" : undefined}
        >
            <Box className="happy-secret-value-field__label-row">
                <label
                    className="happy-text-field__label"
                    data-happy-desktop-ui="text-field-label"
                    htmlFor={fieldId}
                >
                    {label}
                    {field.required ? (
                        <span aria-hidden="true" className="happy-text-field__required">
                            *
                        </span>
                    ) : null}
                </label>
                {toggle("small")}
            </Box>
            <TextField {...unlabelled} id={fieldId} type={type} />
        </Box>
    );
}
