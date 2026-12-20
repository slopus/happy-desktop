import { t } from "happy-desktop-i18n";
import { useRef, useState, type DragEvent, type ReactNode } from "react";
import { Box } from "./Box";
import { Button } from "./Button";
import { dotEnvRead, type DotEnvVariable } from "./dotEnv";

export interface DotEnvDropProps {
    readonly disabled: boolean;
    /** The variable rows the file fills in. */
    readonly children: ReactNode;
    /** Controls set after the rows, beside "Import .env", such as "Add variable". */
    readonly actions?: ReactNode;
    /** The variables a dropped or picked `.env` file sets, in file order. */
    onImport(variables: readonly DotEnvVariable[]): void;
}

function dragHasFiles(event: DragEvent<HTMLDivElement>): boolean {
    return Array.from(event.dataTransfer.types).includes("Files");
}

/**
 * Variable rows a `.env` file can be dropped on, or picked with the button
 * after them, to fill them in. The file is read here and never leaves the
 * form; only the variables it sets reach `onImport`.
 *
 * `dragenter` and `dragleave` fire on every child the pointer crosses, so the
 * zone counts them and is left only when the count is back to nothing.
 */
export function DotEnvDrop(props: DotEnvDropProps) {
    const [dropping, setDropping] = useState(false);
    const [error, setError] = useState<string>();
    const depth = useRef(0);
    const input = useRef<HTMLInputElement | null>(null);
    const take = (file: File | undefined) => {
        if (file === undefined) return;
        void dotEnvRead(file).then(
            (variables) => {
                setError(undefined);
                props.onImport(variables);
            },
            (reason: unknown) =>
                setError(reason instanceof Error ? reason.message : String(reason)),
        );
    };
    const answer = (event: DragEvent<HTMLDivElement>): boolean => {
        if (props.disabled || !dragHasFiles(event)) return false;
        // An unanswered drag leaves the browser's default in charge, which
        // opens the dropped file over the page.
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
        return true;
    };
    return (
        <Box
            className="happy-dot-env-drop"
            data-dropping={dropping && !props.disabled ? "" : undefined}
            data-happy-desktop-ui="dot-env-drop"
            onDragEnter={(event) => {
                if (!answer(event)) return;
                depth.current += 1;
                setDropping(true);
            }}
            onDragLeave={() => {
                if (depth.current === 0) return;
                depth.current -= 1;
                if (depth.current === 0) setDropping(false);
            }}
            onDragOver={(event) => {
                answer(event);
            }}
            onDrop={(event) => {
                depth.current = 0;
                setDropping(false);
                if (!answer(event)) return;
                take(event.dataTransfer.files[0]);
            }}
        >
            {props.children}
            <Box className="happy-dot-env-drop__actions">
                {props.actions}
                <Button
                    disabled={props.disabled}
                    icon="doc"
                    onClick={() => input.current?.click()}
                    size="small"
                    variant="ghost"
                >
                    {t().onboarding.dotEnvDrop.import}
                </Button>
                <input
                    aria-hidden="true"
                    className="happy-dot-env-drop__input"
                    onChange={(event) => {
                        take(event.currentTarget.files?.[0]);
                        // The same file picked again is a new import.
                        event.currentTarget.value = "";
                    }}
                    ref={input}
                    tabIndex={-1}
                    type="file"
                />
                <span className="happy-dot-env-drop__hint">
                    {t().onboarding.dotEnvDrop.dropHint}
                </span>
            </Box>
            {error ? <span className="happy-dot-env-drop__error">{error}</span> : null}
            {dropping && !props.disabled ? (
                <Box aria-hidden="true" className="happy-dot-env-drop__veil">
                    {t().onboarding.dotEnvDrop.dropping}
                </Box>
            ) : null}
        </Box>
    );
}
