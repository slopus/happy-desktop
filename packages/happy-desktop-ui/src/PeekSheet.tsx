import type { KeyboardEvent, ReactNode } from "react";
import { Button } from "./Button";
import { escapeLayerRef } from "./escapeLayers";
import { commandShortcut, commandShortcutMatches } from "./keyboardShortcut";
import { Tooltip } from "./Tooltip";

/** Cmd+O (Ctrl+O off macOS): the peek's thing becomes main. */
export const PEEK_MAIN_SHORTCUT = commandShortcut("o");

export interface PeekSheetProps {
    /** What is peeked at, drawn by the same view a pane would draw it with. */
    readonly children: ReactNode;
    /** What is shown, for the sheet's accessible name: "Launch plan". */
    readonly label: string;
    /** Puts the screen back exactly as it was. */
    readonly onClose: () => void;
    /** Keeps the thing: it takes main, or the reader goes to it. */
    readonly onMain: () => void;
    /** Keeps the thing as a tab in the side pane. Absent where there is no side for it. */
    readonly onSplit?: () => void;
    readonly "data-testid"?: string;
}

/**
 * C-379 PeekSheet — a quick look at something without opening it for good,
 * laid over a pane the way Arc lays one over its page: the pane dims behind
 * an inset sheet, and three round buttons stand in a column beside the
 * sheet's top right, outside it: Close, Make it main, Split. It has no
 * header, title or Back of its own; the window's Back walks it.
 *
 * It covers its positioned parent and takes no part in its layout, so
 * nothing under it moves or re-wraps when it comes or goes. A press on the
 * dimmed pane closes it, as do Escape (the peek's level in the window's one
 * Escape order) and the close button. Cmd+O while focus is in it makes its
 * thing main. It is not a dialog: the window's shortcuts keep working while
 * it is up.
 */
export function PeekSheet(props: PeekSheetProps) {
    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (!commandShortcutMatches(event.nativeEvent, PEEK_MAIN_SHORTCUT)) return;
        event.preventDefault();
        event.stopPropagation();
        props.onMain();
    };
    return (
        <div
            className="happy-peek-sheet"
            data-happy-desktop-ui="peek-sheet"
            data-testid={props["data-testid"]}
            onKeyDown={onKeyDown}
            ref={escapeLayerRef("peek", props.onClose)}
        >
            <button
                aria-label="Close peek"
                className="happy-peek-sheet__dim"
                data-happy-desktop-ui="peek-sheet-dim"
                onClick={props.onClose}
                tabIndex={-1}
                type="button"
            />
            <section
                aria-label={props.label}
                className="happy-peek-sheet__sheet"
                // The window's find looks in the peeked thing, not in the
                // pane out of reach behind it.
                data-app-shell-pane="workspace"
                data-happy-desktop-ui="peek-sheet-sheet"
                tabIndex={-1}
            >
                {props.children}
            </section>
            <div
                aria-label="Peek"
                className="happy-peek-sheet__actions"
                data-happy-desktop-ui="peek-sheet-actions"
                role="toolbar"
                aria-orientation="vertical"
            >
                <Tooltip label="Close" placement="bottom" align="end">
                    <Button
                        aria-label="Close"
                        className="happy-peek-sheet__action"
                        data-happy-desktop-ui="peek-sheet-close"
                        icon="close"
                        iconOnly
                        onClick={props.onClose}
                        variant="secondary"
                    />
                </Tooltip>
                <Tooltip
                    align="end"
                    label="Make it main"
                    placement="bottom"
                    shortcut={PEEK_MAIN_SHORTCUT}
                >
                    <Button
                        aria-label="Make it main"
                        className="happy-peek-sheet__action"
                        data-happy-desktop-ui="peek-sheet-main"
                        icon="full-screen"
                        iconOnly
                        aria-keyshortcuts={PEEK_MAIN_SHORTCUT.aria}
                        onClick={props.onMain}
                        variant="secondary"
                    />
                </Tooltip>
                {props.onSplit ? (
                    <Tooltip align="end" label="Open in split" placement="bottom">
                        <Button
                            aria-label="Open in split"
                            className="happy-peek-sheet__action"
                            data-happy-desktop-ui="peek-sheet-split"
                            icon="panel-expand"
                            iconOnly
                            onClick={props.onSplit}
                            variant="secondary"
                        />
                    </Tooltip>
                ) : null}
            </div>
        </div>
    );
}
