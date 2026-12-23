import { useEffectEvent, useLayoutEffect, useState, type KeyboardEvent } from "react";
import { hotkeyCaps, hotkeyFromEvent, type Hotkey } from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { KeyCap } from "./Badge";

export type HotkeyFieldProps = {
    "aria-label": string;
    className?: string;
    "data-testid"?: string;
    disabled?: boolean;
    /** The system refused this hotkey: the field wears the error edge. */
    invalid?: boolean;
    onChange: (hotkey: Hotkey) => void;
    /** While a new hotkey is being pressed, the host lets go of the one in use. */
    onRecordingChange?: (recording: boolean) => void;
    value: Hotkey;
};

/**
 * C-422 HotkeyField — a system-wide keyboard shortcut and the way to change
 * it. Pressed, it waits for the next whole shortcut and keeps it; Escape and
 * a press elsewhere leave the shortcut as it was. Its width holds still
 * whatever it shows.
 */
export function HotkeyField(props: HotkeyFieldProps) {
    const [recording, setRecording] = useState(false);
    const recordingChanged = useEffectEvent((next: boolean) => props.onRecordingChange?.(next));
    // eslint-disable-next-line happy-react/no-layout-effect -- the host's hold on the hotkey in use must end with the recording however it ends, unmounting mid-recording included
    useLayoutEffect(() => {
        if (!recording) return;
        recordingChanged(true);
        return () => recordingChanged(false);
    }, [recording]);
    const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
        if (!recording) return;
        const { altKey, code, ctrlKey, metaKey, shiftKey } = event;
        // Tab still leaves the field, which ends the recording.
        if (code === "Tab" && !altKey && !ctrlKey && !metaKey) return;
        event.preventDefault();
        event.stopPropagation();
        if (code === "Escape") {
            setRecording(false);
            return;
        }
        const hotkey = hotkeyFromEvent({ altKey, code, ctrlKey, metaKey, shiftKey });
        if (!hotkey) return;
        setRecording(false);
        props.onChange(hotkey);
    };
    return (
        <button
            aria-label={props["aria-label"]}
            className={["happy-hotkey-field", props.className].filter(Boolean).join(" ")}
            data-escape-own={recording ? "" : undefined}
            data-happy-desktop-ui="hotkey-field"
            data-invalid={props.invalid ? "" : undefined}
            data-recording={recording ? "" : undefined}
            data-testid={props["data-testid"]}
            disabled={props.disabled}
            onBlur={() => setRecording(false)}
            onClick={() => setRecording(true)}
            onKeyDown={onKeyDown}
            type="button"
        >
            {recording ? (
                <span className="happy-hotkey-field__prompt">
                    {t().settingsGeneral.general.hotkeyRecording}
                </span>
            ) : (
                <KeyCap keys={hotkeyCaps(props.value)} />
            )}
        </button>
    );
}
