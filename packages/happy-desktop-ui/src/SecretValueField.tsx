import { t } from "happy-desktop-i18n";
import { useId, useRef, useState, type DragEvent } from "react";
import { Box } from "./Box";
import { Button } from "./Button";
import { TextField, type TextFieldProps } from "./TextField";

export type SecretValueFieldProps = Omit<TextFieldProps, "type"> & {
    /** Starts with the value shown, for fixtures; a person always starts with it hidden. */
    readonly initialShown?: boolean;
    /**
     * The value is a file's contents, such as a service account key or a
     * certificate: the field says it takes the file dropped on it.
     */
    readonly file?: boolean;
};

/** The largest file read into a value; the form's own limits still apply to its text. */
const FILE_MAX_BYTES = 1_048_576;

function dragHasFiles(event: DragEvent<HTMLDivElement>): boolean {
    return Array.from(event.dataTransfer.types).includes("Files");
}

/**
 * A write-only value being typed, hidden until the person shows it. A single
 * line hides as a password; several lines stay a textarea masked by CSS, so a
 * pasted key or certificate keeps its line breaks. One row of a textarea reads
 * as a single-line field that does not wrap, yet keeps those line breaks.
 * Showing or hiding never touches the value. A labelled field keeps its
 * show/hide toggle beside the label, so the well spans the row; an unlabelled
 * one keeps it beside the well.
 *
 * A file dropped on the field becomes its value, read as text; it never
 * leaves the form. The drop is the field's alone, so a zone around it, such as
 * a `.env` import, does not take it too.
 */
export function SecretValueField(props: SecretValueFieldProps) {
    const { initialShown, file, ...field } = props;
    const words = t().onboarding.secretValue;
    const [shown, setShown] = useState(initialShown ?? false);
    const [dropping, setDropping] = useState(false);
    const [fileError, setFileError] = useState<string>();
    /* The file the value was read from, named until the person types over it. */
    const [fileName, setFileName] = useState<string>();
    const depth = useRef(0);
    const generatedId = useId();
    const fieldId = field.id ?? `happy-secret-value-field-${generatedId}`;
    const type = field.multiline || shown ? "text" : "password";
    const answer = (event: DragEvent<HTMLDivElement>): boolean => {
        if (field.disabled || field.readOnly || !dragHasFiles(event)) return false;
        // Unanswered, the browser opens the dropped file over the page.
        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = "copy";
        return true;
    };
    const take = (dropped: File | undefined) => {
        if (dropped === undefined) return;
        if (dropped.size > FILE_MAX_BYTES) {
            setFileError(words.tooBig({ name: dropped.name }));
            return;
        }
        void dropped.text().then(
            (text) => {
                setFileError(undefined);
                setFileName(dropped.name);
                field.onValueChange?.(text);
            },
            () => setFileError(words.unreadable({ name: dropped.name })),
        );
    };
    const dropProps = {
        "data-dropping": dropping && !field.disabled ? "" : undefined,
        onDragEnter: (event: DragEvent<HTMLDivElement>) => {
            if (!answer(event)) return;
            depth.current += 1;
            setDropping(true);
        },
        onDragLeave: (event: DragEvent<HTMLDivElement>) => {
            if (depth.current === 0) return;
            event.stopPropagation();
            depth.current -= 1;
            if (depth.current === 0) setDropping(false);
        },
        onDragOver: (event: DragEvent<HTMLDivElement>) => {
            answer(event);
        },
        onDrop: (event: DragEvent<HTMLDivElement>) => {
            depth.current = 0;
            setDropping(false);
            if (!answer(event)) return;
            take(event.dataTransfer.files[0]);
        },
    };
    const hint =
        fileName !== undefined
            ? words.readFrom({ name: fileName })
            : file
              ? [field.hint, words.fileHint].filter(Boolean).join(" ")
              : field.hint;
    const error = fileError ?? field.error;
    const message = {
        ...(hint === undefined ? {} : { hint }),
        ...(error === undefined ? {} : { error }),
        onValueChange: (value: string) => {
            setFileName(undefined);
            field.onValueChange?.(value);
        },
    };
    const toggle = (size: "small" | "medium") => (
        <Box className="happy-secret-value-field__toggle">
            <Button
                aria-label={shown ? words.hide : words.show}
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
    const oneLine = field.multiline && field.rows === 1 ? "" : undefined;
    if (!field.label) {
        return (
            <Box
                {...dropProps}
                className="happy-secret-value-field"
                data-happy-desktop-ui="secret-value-field"
                data-one-line={oneLine}
                data-shown={shown ? "" : undefined}
            >
                <TextField {...field} {...message} type={type} />
                {toggle("medium")}
            </Box>
        );
    }
    const { label, ...unlabelled } = field;
    return (
        <Box
            {...dropProps}
            className="happy-secret-value-field"
            data-happy-desktop-ui="secret-value-field"
            data-labelled=""
            data-one-line={oneLine}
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
            <TextField {...unlabelled} {...message} id={fieldId} type={type} />
        </Box>
    );
}
