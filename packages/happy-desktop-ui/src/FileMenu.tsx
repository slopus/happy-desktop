import { t } from "happy-desktop-i18n";
import { createContext, useRef, useState, type MouseEvent, type ReactNode } from "react";
import type { ConversationAttachment, ConversationMediaItem } from "happy-desktop-state";
import { Button } from "./Button";
import { SHARE_MENU_ID, shareMenuItem } from "./shareMenu";
import { ContextMenu } from "./ContextMenu";
import type { KeyboardShortcut } from "./keyboardShortcut";
import type { MenuItem } from "./Menu";

/**
 * What a right-click on one file can do with it. Each action is present only
 * where it makes sense for that file: Copy image for a picture, Copy text for
 * a text file. A rejection is the host's to report; the menu is already down.
 */
export interface FileMenuActions {
    readonly imageCopy?: () => Promise<void>;
    readonly textCopy?: () => Promise<void>;
    /** Saves the whole file, original bytes, under its own name, asking where. */
    readonly save?: () => Promise<void>;
    /** Shares the message the file is in, as its Share menu's row says. */
    readonly share?: () => Promise<void>;
    /** Answers the message the file is in, as that message's own menu does. */
    readonly reply?: MessageForwardAction;
    /** Forwards the message the file is in, as that message's own menu does. */
    readonly forward?: MessageForwardAction;
}

/** Answering or forwarding one message, from its own menu or a file's in it. */
export interface MessageForwardAction {
    /** Whether it can be done right now, asked as a menu opens: one still being written can't. */
    readonly offered: () => boolean;
    readonly run: () => void;
}

/** What a file's menu does with the message the file is in. */
export type FileMessageActions = Pick<FileMenuActions, "reply" | "forward">;

/**
 * What can be done with the message each file of a media block is in, by the
 * file's place in the block: a grid may hold the pictures of several. Absent
 * where none can be answered or forwarded.
 */
export const ConversationMediaMessageContext = createContext<
    ((index: number) => FileMessageActions) | undefined
>(undefined);

export const REPLY_MENU_ID = "reply";
export const FORWARD_MENU_ID = "forward";

/** Reply as one row of a message's or a file's menu. */
export function replyMenuItem() {
    return {
        kind: "item",
        id: REPLY_MENU_ID,
        icon: "reply",
        label: t().conversation.entryView.reply,
    } as const satisfies MenuItem;
}

/** Forward as one row of a message's or a file's menu. */
export function forwardMenuItem() {
    return {
        kind: "item",
        id: FORWARD_MENU_ID,
        icon: "forward",
        label: t().conversation.entryView.forward,
    } as const satisfies MenuItem;
}

type LinkedAttachment = Extract<ConversationAttachment, { kind: "linked" }>;

/**
 * How a conversation reaches the bytes of the files it shows, for their
 * context menu. The application supplies it, since only it can read a file
 * the server keeps behind the reader's sign-in; absent, a file in the
 * transcript has no menu of its own.
 */
export interface ConversationFileActions {
    /** Puts the picture at this address on the clipboard. */
    readonly imageCopy: (url: string) => Promise<void>;
    /** Puts the text at this address on the clipboard. Absent, no text file offers it. */
    readonly textCopy?: (url: string) => Promise<void>;
    /** Saves one file a tool call presented. */
    readonly mediaSave: (item: ConversationMediaItem) => Promise<void>;
    /** Saves one file a message carries. */
    readonly attachmentSave: (attachment: LinkedAttachment) => Promise<void>;
}
export const ConversationFileActionsContext = createContext<ConversationFileActions | undefined>(
    undefined,
);

/** Whether a file's declared media type is text a reader would paste. */
export function fileMenuTextual(mediaType: string | undefined): boolean {
    if (mediaType === undefined) return false;
    const type = mediaType.split(";")[0]!.trim().toLowerCase();
    return (
        type.startsWith("text/") ||
        type === "application/json" ||
        type === "application/xml" ||
        type === "application/yaml" ||
        type === "application/x-yaml" ||
        type === "image/svg+xml"
    );
}

/** The menu actions for one file a tool call presented. */
export function conversationMediaMenu(
    actions: ConversationFileActions | undefined,
    item: ConversationMediaItem,
): FileMenuActions | undefined {
    if (actions === undefined) return undefined;
    return {
        save: () => actions.mediaSave(item),
        ...(item.kind === "image" ? { imageCopy: () => actions.imageCopy(item.url) } : {}),
        ...(actions.textCopy && fileMenuTextual(item.mimeType)
            ? { textCopy: () => actions.textCopy!(item.url) }
            : {}),
    };
}

/** The menu actions for one file a message carries; a web link or an applet is no file. */
export function conversationAttachmentMenu(
    actions: ConversationFileActions | undefined,
    attachment: LinkedAttachment,
): FileMenuActions | undefined {
    if (actions === undefined) return undefined;
    if (attachment.attachmentKind === "url" || attachment.attachmentKind === "applet")
        return undefined;
    const url = attachment.openUrl;
    return {
        save: () => actions.attachmentSave(attachment),
        ...(attachment.attachmentKind === "image" && url !== undefined
            ? { imageCopy: () => actions.imageCopy(url) }
            : {}),
        ...(actions.textCopy && url !== undefined && fileMenuTextual(attachment.mediaType)
            ? { textCopy: () => actions.textCopy!(url) }
            : {}),
    };
}

/** One thing a file can be asked to do, wherever it is drawn. */
export type FileActionKind = "imageCopy" | "textCopy" | "save";

/**
 * The words and glyph each action wears, the same in every header and every
 * menu: a header button says what it does ("Download"), the menu row says how
 * ("Save as…"), and both draw the same glyph.
 */
function fileActions() {
    const words = t().shell.fileMenu;
    return {
        imageCopy: {
            label: words.copyImage,
            menuLabel: words.copyImage,
            failed: words.copyImageFailed,
            done: t().common.state.copied,
            icon: "copy",
        },
        textCopy: {
            label: words.copyText,
            menuLabel: words.copyText,
            failed: words.copyTextFailed,
            done: t().common.state.copied,
            icon: "copy",
        },
        save: {
            label: t().common.action.download,
            menuLabel: words.saveAs,
            failed: words.downloadFailed,
            done: words.downloadStarted,
            icon: "download",
        },
    } as const;
}

/**
 * Saving a file as its own menu row, for a menu that lists a file by its name
 * or link rather than one built from `fileMenuItems`: the same words and glyph.
 */
export const FILE_SAVE_MENU_ITEM = {
    kind: "item",
    id: "save",
    // A getter, so the row reads the window's language each time it is drawn.
    get label() {
        return t().shell.fileMenu.saveAs;
    },
    icon: "download",
} as const satisfies MenuItem;

/** Header and menu order: the copy a file offers, then saving it. */
const FILE_ACTION_ORDER: readonly FileActionKind[] = ["imageCopy", "textCopy", "save"];

/** The menu rows for a file's actions, in the order its header draws them. */
export function fileMenuItems(
    actions: FileMenuActions,
    copyShortcut?: KeyboardShortcut,
): MenuItem[] {
    return FILE_ACTION_ORDER.filter((kind) => actions[kind] !== undefined).map((kind) => ({
        kind: "item" as const,
        id: kind,
        label: fileActions()[kind].menuLabel,
        icon: fileActions()[kind].icon,
        ...(copyShortcut && kind !== "save" ? { shortcut: copyShortcut.caps } : {}),
    }));
}

/** A file's menu rows, with Reply, Forward and Share last where the file's message can be. */
export function fileMenuRows(
    actions: FileMenuActions,
    copyShortcut?: KeyboardShortcut,
): MenuItem[] {
    return [
        ...fileMenuItems(actions, copyShortcut),
        ...(actions.reply ? [replyMenuItem()] : []),
        ...(actions.forward ? [forwardMenuItem()] : []),
        ...(actions.share ? [shareMenuItem()] : []),
    ];
}

/** A file's actions as its menu opens: Reply and Forward only where the message allows them now. */
function fileMenuNow({ reply, forward, ...actions }: FileMenuActions): FileMenuActions {
    return {
        ...actions,
        ...(reply?.offered() ? { reply } : {}),
        ...(forward?.offered() ? { forward } : {}),
    };
}

/** The action a menu row chosen from `fileMenuItems` names. */
export function fileMenuItemAction(id: string): FileActionKind | undefined {
    return FILE_ACTION_ORDER.find((kind) => kind === id);
}

type FileActionStatus = "pending" | "done" | "failed";

/** How long a finished or failed action keeps its mark on the button. */
const OUTCOME_MS = 1600;

/**
 * Runs a file's actions and remembers how the last one of each kind went, for
 * the file named by `subject` only: a press on another file starts clean. A
 * surface that also runs them from a key or its own menu shares one runner
 * with its header, so every way in shows the same progress.
 */
export interface FileActionRunner {
    readonly statusOf: (kind: FileActionKind) => FileActionStatus | undefined;
    readonly run: (kind: FileActionKind, work: (() => Promise<void>) | undefined) => void;
}

export function useFileActionRunner(subject: string): FileActionRunner {
    const [states, setStates] = useState<{
        readonly [kind in FileActionKind]?: {
            readonly subject: string;
            readonly status: FileActionStatus;
        };
    }>({});
    const timers = useRef<{ [kind in FileActionKind]?: ReturnType<typeof setTimeout> }>({});
    const statusOf = (kind: FileActionKind) => {
        const state = states[kind];
        return state !== undefined && state.subject === subject ? state.status : undefined;
    };
    return {
        statusOf,
        run: (kind, work) => {
            if (!work || statusOf(kind) === "pending") return;
            clearTimeout(timers.current[kind]);
            // A later press on another file replaces this one's state, so a
            // settling press only writes over the state it set itself.
            const update = (status: FileActionStatus | undefined): void =>
                setStates((current) =>
                    current[kind]?.subject === subject
                        ? { ...current, [kind]: status && { subject, status } }
                        : current,
                );
            setStates((current) => ({ ...current, [kind]: { subject, status: "pending" } }));
            const settle = (status: "done" | "failed"): void => {
                update(status);
                timers.current[kind] = setTimeout(() => update(undefined), OUTCOME_MS);
            };
            work().then(
                () => settle("done"),
                () => settle("failed"),
            );
        },
    };
}

export interface FileHeaderActionsProps {
    readonly actions: FileMenuActions;
    /** Runs the actions; supply the surface's own when a key or menu also runs them. */
    readonly runner: FileActionRunner;
    /** The key that copies, shown on the copy button's tooltip. */
    readonly copyShortcut?: KeyboardShortcut;
    /** Prefix for the buttons' test ids: `<prefix>-copy`, `<prefix>-download`. */
    readonly testIdPrefix?: string;
}

/**
 * The copy, download and forward buttons every file viewer carries in its header, in
 * one order with one look: Copy image for a picture or Copy text for a text
 * file, then Download, then Forward where the file's message can be. The first two show progress, a check once done, and an
 * alert when one failed, which a second press retries.
 */
export function FileHeaderActions(props: FileHeaderActionsProps) {
    const copyKind: FileActionKind | undefined = props.actions.imageCopy
        ? "imageCopy"
        : props.actions.textCopy
          ? "textCopy"
          : undefined;
    const button = (kind: FileActionKind, testId: string, shortcut?: KeyboardShortcut) => {
        const words = fileActions()[kind];
        const status = props.runner.statusOf(kind);
        const label =
            status === "done" ? words.done : status === "failed" ? words.failed : words.label;
        return (
            <Button
                aria-label={label}
                data-testid={props.testIdPrefix ? `${props.testIdPrefix}-${testId}` : undefined}
                icon={status === "done" ? "check" : status === "failed" ? "alert" : words.icon}
                iconOnly
                key={kind}
                loading={status === "pending"}
                onClick={() => props.runner.run(kind, props.actions[kind])}
                {...(shortcut ? { shortcut } : {})}
                size="small"
                title={status === "failed" ? t().shell.fileMenu.failedRetry({ label }) : label}
                variant="ghost"
            />
        );
    };
    return (
        <>
            {copyKind ? button(copyKind, "copy", props.copyShortcut) : null}
            {props.actions.save ? button("save", "download") : null}
            {props.actions.forward ? (
                <Button
                    aria-label={t().conversation.entryView.forward}
                    data-testid={props.testIdPrefix ? `${props.testIdPrefix}-forward` : undefined}
                    icon="forward"
                    iconOnly
                    onClick={props.actions.forward.run}
                    size="small"
                    title={t().conversation.entryView.forward}
                    variant="ghost"
                />
            ) : null}
        </>
    );
}

/**
 * One context menu shared by every file a surface draws: the surface asks for
 * it with the file's own actions, and it opens at the pointer. A file with no
 * actions keeps whatever menu its surroundings offer.
 */
export function useFileMenu(): {
    readonly onContextMenu: (
        actions: FileMenuActions | undefined,
    ) => ((event: MouseEvent<HTMLElement>) => void) | undefined;
    readonly menu: ReactNode;
} {
    const [open, setOpen] = useState<{
        readonly x: number;
        readonly y: number;
        readonly actions: FileMenuActions;
    }>();
    return {
        onContextMenu: (actions) =>
            actions === undefined || fileMenuRows(actions).length === 0
                ? undefined
                : (event) => {
                      const now = fileMenuNow(actions);
                      if (fileMenuRows(now).length === 0) return;
                      event.preventDefault();
                      event.stopPropagation();
                      const bounds = event.currentTarget.getBoundingClientRect();
                      setOpen({
                          x: event.clientX || bounds.left,
                          y: event.clientY || bounds.top,
                          actions: now,
                      });
                  },
        menu:
            open === undefined ? null : (
                <ContextMenu
                    data-testid="file-menu"
                    items={fileMenuRows(open.actions)}
                    onClose={() => setOpen(undefined)}
                    onSelect={(id) => {
                        setOpen(undefined);
                        // The clipboard write starts inside the choice that
                        // asked for it, so it keeps the press's permission.
                        if (id === SHARE_MENU_ID) {
                            void open.actions.share?.().catch(() => undefined);
                            return;
                        }
                        if (id === REPLY_MENU_ID) {
                            open.actions.reply?.run();
                            return;
                        }
                        if (id === FORWARD_MENU_ID) {
                            open.actions.forward?.run();
                            return;
                        }
                        const kind = fileMenuItemAction(id);
                        void (kind ? open.actions[kind] : undefined)?.().catch(() => undefined);
                    }}
                    x={open.x}
                    y={open.y}
                />
            ),
    };
}
