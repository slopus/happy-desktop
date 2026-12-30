import { useCallback } from "react";

/** A ref that focuses a field as it appears, with the caret after what it holds. */
export function useCaretAtEnd(): (field: HTMLTextAreaElement | HTMLInputElement | null) => void {
    return useCallback((field) => {
        if (!field) return;
        field.focus({ preventScroll: true });
        field.setSelectionRange(field.value.length, field.value.length);
    }, []);
}
