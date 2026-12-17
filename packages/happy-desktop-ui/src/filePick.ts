/**
 * Opens the system's file picker from a menu choice, which leaves no control
 * of its own to hold an `<input type="file">`. It must be called in the event
 * that chose, as the browser opens a picker only for a person's own act.
 * `onPick` hears of the file picked; a picker closed without one says nothing.
 */
export function filePick(accept: string, onPick: (file: File) => void): void {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.addEventListener(
        "change",
        () => {
            const file = input.files?.[0];
            if (file) onPick(file);
        },
        { once: true },
    );
    input.click();
}
