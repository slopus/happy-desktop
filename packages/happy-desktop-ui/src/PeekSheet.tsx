import type { ReactNode } from "react";
import { Button } from "./Button";
import { escapeLayerRegister } from "./escapeLayers";
import { WindowOverlay } from "./WindowOverlay";
import { commandShortcut, commandShortcutMatches } from "./keyboardShortcut";
import { Tooltip } from "./Tooltip";
import { t } from "happy-desktop-i18n";

/** Cmd+O (Ctrl+O off macOS): the peek's thing is kept, as main or else as a side tab. */
export const PEEK_MAIN_SHORTCUT = commandShortcut("o");

/**
 * Takes focus into a sheet over the whole window as it opens, so its keys work
 * at once, and hands it back as it goes. Over a pane, the pane's layout does.
 */
function windowFocusRef(sheet: HTMLElement | null) {
    if (!sheet) return;
    const before = document.activeElement;
    sheet.focus({ preventScroll: true });
    return () => {
        const now = document.activeElement;
        // A page peeked at is drawn in a box of its own over the sheet.
        const inside = now !== null && (sheet.contains(now) || now.closest(".happy-page-guest"));
        if (now !== null && now !== document.body && !inside) return;
        if (before instanceof HTMLElement && before.isConnected)
            before.focus({ preventScroll: true });
    };
}

export interface PeekSheetProps {
    /** What is peeked at, drawn by the same view a pane would draw it with. */
    readonly children: ReactNode;
    /** What is shown, for the sheet's accessible name: "Launch plan". */
    readonly label: string;
    /** Puts the screen back exactly as it was. */
    readonly onClose: () => void;
    /** Keeps the thing: it takes main, or the reader goes to it. Absent where it has no main. */
    readonly onMain?: () => void;
    /** Keeps the thing as a tab in the side pane. Absent where there is no side for it. */
    readonly onSplit?: () => void;
    /**
     * `pane` (default) covers the sheet's positioned parent; `window` covers
     * the whole window from its overlay lane, above every pane and the
     * sidebar, for a page that has no pane of its own to peek over.
     */
    readonly cover?: "pane" | "window";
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
 * thing main, or a side tab where it has no main. It is not a dialog: the window's shortcuts keep working while
 * it is up. Covering the window, it hangs from the shell's overlay lane.
 */
export function PeekSheet(props: PeekSheetProps) {
    const onMain = props.onMain;
    const onKeep = onMain ?? props.onSplit;
    const onClose = props.onClose;
    const sheetRef = (sheet: HTMLDivElement | null) => {
        if (!sheet) return;
        const escapeEnd = escapeLayerRegister(sheet, "peek", onClose);
        // Heard from the DOM: the view in the sheet is drawn by the window's
        // host of movable views, whose keys React does not send through here.
        const keyDown = (event: KeyboardEvent) => {
            if (!onKeep || !commandShortcutMatches(event, PEEK_MAIN_SHORTCUT)) return;
            event.preventDefault();
            event.stopPropagation();
            onKeep();
        };
        sheet.addEventListener("keydown", keyDown);
        return () => {
            escapeEnd();
            sheet.removeEventListener("keydown", keyDown);
        };
    };
    const sheet = (
        <div
            className="happy-peek-sheet"
            data-cover={props.cover === "window" ? "window" : undefined}
            data-happy-desktop-ui="peek-sheet"
            data-testid={props["data-testid"]}
            ref={sheetRef}
        >
            <button
                aria-label={t().conversation.peekSheet.closePeek}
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
                // Where the layout puts focus when the peek opens.
                data-task-layout-focus=""
                ref={props.cover === "window" ? windowFocusRef : undefined}
                tabIndex={-1}
            >
                {props.children}
            </section>
            <div
                aria-label={t().conversation.peekSheet.peek}
                className="happy-peek-sheet__actions"
                data-happy-desktop-ui="peek-sheet-actions"
                role="toolbar"
                aria-orientation="vertical"
            >
                <Tooltip label={t().common.action.close} placement="bottom" align="end">
                    <Button
                        aria-label={t().common.action.close}
                        className="happy-peek-sheet__action"
                        icon="close"
                        iconOnly
                        onClick={props.onClose}
                        variant="secondary"
                    />
                </Tooltip>
                {onMain ? (
                    <Tooltip
                        align="end"
                        label={t().conversation.peekSheet.makeMain}
                        placement="bottom"
                        shortcut={PEEK_MAIN_SHORTCUT}
                    >
                        <Button
                            aria-label={t().conversation.peekSheet.makeMain}
                            className="happy-peek-sheet__action"
                            icon="full-screen"
                            iconOnly
                            aria-keyshortcuts={PEEK_MAIN_SHORTCUT.aria}
                            onClick={onMain}
                            variant="secondary"
                        />
                    </Tooltip>
                ) : null}
                {props.onSplit ? (
                    <Tooltip
                        align="end"
                        label={t().conversation.peekSheet.openInSplit}
                        placement="bottom"
                        {...(onMain ? {} : { shortcut: PEEK_MAIN_SHORTCUT })}
                    >
                        <Button
                            aria-label={t().conversation.peekSheet.openInSplit}
                            className="happy-peek-sheet__action"
                            icon="panel-expand"
                            iconOnly
                            {...(onMain ? {} : { "aria-keyshortcuts": PEEK_MAIN_SHORTCUT.aria })}
                            onClick={props.onSplit}
                            variant="secondary"
                        />
                    </Tooltip>
                ) : null}
            </div>
        </div>
    );
    return props.cover === "window" ? <WindowOverlay>{sheet}</WindowOverlay> : sheet;
}
