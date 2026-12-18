import { partitionComponentProps } from "./componentProps";
import { useCallback, useId, useRef, type CSSProperties, type ReactNode } from "react";
import { Icon, type IconName } from "./Icon";
import { useFocusOnType } from "./useFocusOnType";
export type TextFieldType = "text" | "email" | "password" | "search" | "url" | "date";
export type TextFieldSize = "small" | "medium" | "large";
export type TextFieldProps = {
    "aria-label"?: string;
    /**
     * Takes the focus as the field mounts. It exists so a surface whose whole
     * purpose is this one field — a dialog asking for a folder — puts the caret
     * where a reader is about to type instead of on the control that closes it.
     * Declared rather than done through a handle, so the field exposes no element.
     */
    autoFocus?: boolean;
    className?: string;
    "data-testid"?: string;
    /**
     * Makes this field the surface's last resort for typing, as the chat's
     * composer is: a character typed while no control that wants it has focus
     * lands here. Turn it on for at most one field on screen.
     */
    focusOnType?: boolean;
    /** Puts the caret here whenever it changes; see `useFocusOnType`. */
    focusKey?: string;
    style?: CSSProperties;
    value?: string;
    onValueChange?: (value: string) => void;
    /** Fires when the field loses focus, for commit-on-blur controls. */
    onBlur?: () => void;
    /**
     * Fires on Enter, for commit-on-submit controls. In a multiline field
     * Shift+Enter still starts a new line.
     */
    onSubmit?: () => void;
    label?: string;
    /** Drawn after the label on its line, such as a status badge. */
    labelAside?: ReactNode;
    placeholder?: string;
    type?: TextFieldType;
    multiline?: boolean;
    rows?: number;
    size?: TextFieldSize;
    hint?: string;
    error?: string;
    disabled?: boolean;
    /** Shows a value to select and copy, such as a link, without letting it be edited. */
    readOnly?: boolean;
    required?: boolean;
    leadingIcon?: IconName;
    /** Fixed text before the value, such as `@` before a handle; not part of the value. */
    leadingText?: string;
    /**
     * A mark inside the control at its trailing edge, after the value, such as
     * a check saying the value is settled. Decorative: the field's own words
     * say what it means.
     */
    trailing?: ReactNode;
    fullWidth?: boolean;
    id?: string;
    name?: string;
    autoComplete?: string;
    /** The on-screen keyboard and input hint, such as `numeric` for a code. */
    inputMode?: "text" | "email" | "numeric" | "decimal";
};
/** Leading-icon glyph box by control size (matches Button's 14/16/18 ramp). */
const iconSizes: Record<TextFieldSize, 14 | 16 | 18> = {
    small: 14,
    medium: 16,
    large: 18,
};
/*
 * Multiline line box. The textarea is given an explicit height of
 * rows × MULTILINE_LINE_HEIGHT so its box is deterministic across engines
 * (native `rows` sizing drifts a pixel or two between Blink/Gecko/WebKit).
 */
const MULTILINE_LINE_HEIGHT = 20;
/**
 * C-018 TextField — labeled text input / textarea on the Happy inset well.
 * Three contract heights (28/36/44), optional label with required marker,
 * leading icon, hint, and error message. Props-only and fully controlled.
 */
export function TextField(props: TextFieldProps) {
    const controlEl = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
    const textareaAttach = useCallback((element: HTMLTextAreaElement | null) => {
        controlEl.current = element;
    }, []);
    const [local] = partitionComponentProps(props, [
        "aria-label",
        "autoComplete",
        "inputMode",
        "autoFocus",
        "className",
        "data-testid",
        "disabled",
        "error",
        "focusKey",
        "focusOnType",
        "fullWidth",
        "hint",
        "id",
        "label",
        "labelAside",
        "leadingIcon",
        "leadingText",
        "multiline",
        "name",
        "onBlur",
        "onSubmit",
        "onValueChange",
        "placeholder",
        "readOnly",
        "required",
        "rows",
        "size",
        "style",
        "trailing",
        "type",
        "value",
    ]);
    const size = () => local.size ?? "medium";
    const invalid = () => local.error !== undefined && local.error !== "";
    const message = () => (invalid() ? local.error : local.hint);
    const rows = () => local.rows ?? 3;
    const generatedId = useId();
    const fallbackId = `happy-text-field-${generatedId}`;
    const fieldId = () => local.id ?? fallbackId;
    const messageId = () => `${fieldId()}-message`;
    const describedBy = () => (message() ? messageId() : undefined);
    useFocusOnType(
        controlEl,
        local.focusOnType === true && !local.disabled,
        local.disabled ? undefined : local.focusKey,
    );
    return (
        <div
            className={["happy-text-field", local.className].filter(Boolean).join(" ")}
            data-disabled={local.disabled ? "" : undefined}
            data-full-width={local.fullWidth ? "" : undefined}
            data-invalid={invalid() ? "" : undefined}
            data-multiline={local.multiline ? "" : undefined}
            data-happy-desktop-ui="text-field"
            data-size={size()}
            data-testid={local["data-testid"]}
            style={local.style}
        >
            {local.label ? (
                <label
                    className="happy-text-field__label"
                    data-happy-desktop-ui="text-field-label"
                    htmlFor={fieldId()}
                >
                    {local.label}
                    {local.labelAside}
                    {local.required ? (
                        <span
                            aria-hidden="true"
                            className="happy-text-field__required"
                            data-happy-desktop-ui="text-field-required"
                        >
                            *
                        </span>
                    ) : null}
                </label>
            ) : null}

            <div
                className="happy-text-field__control"
                data-invalid={invalid() ? "" : undefined}
                data-multiline={local.multiline ? "" : undefined}
                data-happy-desktop-ui="text-field-control"
                data-size={size()}
            >
                {local.leadingIcon
                    ? ((name) => (
                          <span
                              aria-hidden="true"
                              className="happy-text-field__icon"
                              data-happy-desktop-ui="text-field-icon"
                          >
                              <Icon name={name} size={iconSizes[size()]} />
                          </span>
                      ))(local.leadingIcon)
                    : null}
                {local.leadingText ? (
                    <span
                        aria-hidden="true"
                        className="happy-text-field__leading-text"
                        data-happy-desktop-ui="text-field-leading-text"
                    >
                        {local.leadingText}
                    </span>
                ) : null}

                {local.multiline ? (
                    <div className="happy-text-field__textarea-scroll">
                        <textarea
                            aria-label={local["aria-label"]}
                            aria-describedby={describedBy()}
                            aria-invalid={invalid() ? "true" : undefined}
                            autoFocus={local.autoFocus}
                            className="happy-text-field__input"
                            data-happy-desktop-ui="text-field-input"
                            data-scrollbar-axes="vertical"
                            data-scrollbar-viewport=""
                            disabled={local.disabled}
                            id={fieldId()}
                            name={local.name}
                            onBlur={() => local.onBlur?.()}
                            onInput={(event) => local.onValueChange?.(event.currentTarget.value)}
                            onKeyDown={(event) => {
                                if (event.key !== "Enter" || local.onSubmit === undefined) return;
                                if (event.shiftKey || event.nativeEvent.isComposing) return;
                                event.preventDefault();
                                local.onSubmit();
                            }}
                            placeholder={local.placeholder}
                            readOnly={local.readOnly}
                            ref={textareaAttach}
                            required={local.required}
                            rows={rows()}
                            style={{ height: `${rows() * MULTILINE_LINE_HEIGHT}px` }}
                            value={local.value ?? ""}
                        />
                    </div>
                ) : (
                    <input
                        aria-label={local["aria-label"]}
                        aria-describedby={describedBy()}
                        aria-invalid={invalid() ? "true" : undefined}
                        autoComplete={local.autoComplete}
                        autoFocus={local.autoFocus}
                        className="happy-text-field__input"
                        inputMode={local.inputMode}
                        data-happy-desktop-ui="text-field-input"
                        disabled={local.disabled}
                        id={fieldId()}
                        name={local.name}
                        onBlur={() => local.onBlur?.()}
                        onInput={(event) => local.onValueChange?.(event.currentTarget.value)}
                        onKeyDown={(event) => {
                            if (event.key !== "Enter" || local.onSubmit === undefined) return;
                            // The Enter is the submit's. Left to the browser, it
                            // would also reach whatever the submit puts focus in —
                            // a new document's text, opened to be written in.
                            event.preventDefault();
                            local.onSubmit();
                        }}
                        placeholder={local.placeholder}
                        readOnly={local.readOnly}
                        ref={(element) => {
                            controlEl.current = element;
                        }}
                        required={local.required}
                        type={local.type ?? "text"}
                        value={local.value ?? ""}
                    />
                )}
                {local.trailing ? (
                    <span
                        aria-hidden="true"
                        className="happy-text-field__trailing"
                        data-happy-desktop-ui="text-field-trailing"
                    >
                        {local.trailing}
                    </span>
                ) : null}
            </div>

            {message() ? (
                <div
                    className="happy-text-field__message"
                    data-happy-desktop-ui={invalid() ? "text-field-error" : "text-field-hint"}
                    data-tone={invalid() ? "error" : "hint"}
                    id={messageId()}
                >
                    {message()}
                </div>
            ) : null}
        </div>
    );
}
