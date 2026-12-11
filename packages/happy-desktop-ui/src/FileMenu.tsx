import { createContext, useState, type MouseEvent, type ReactNode } from "react";
import type { ConversationAttachment, ConversationMediaItem } from "happy-desktop-state";
import { ContextMenu } from "./ContextMenu";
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

const IMAGE_COPY = "image-copy";
const TEXT_COPY = "text-copy";
const SAVE = "save";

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
    const items = (actions: FileMenuActions): MenuItem[] => [
        ...(actions.imageCopy
            ? [
                  {
                      kind: "item" as const,
                      id: IMAGE_COPY,
                      label: "Copy image",
                      icon: "image" as const,
                  },
              ]
            : []),
        ...(actions.textCopy
            ? [{ kind: "item" as const, id: TEXT_COPY, label: "Copy text", icon: "copy" as const }]
            : []),
        ...(actions.save
            ? [{ kind: "item" as const, id: SAVE, label: "Save as…", icon: "arrow-down" as const }]
            : []),
    ];
    return {
        onContextMenu: (actions) =>
            actions === undefined || items(actions).length === 0
                ? undefined
                : (event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      const bounds = event.currentTarget.getBoundingClientRect();
                      setOpen({
                          x: event.clientX || bounds.left,
                          y: event.clientY || bounds.top,
                          actions,
                      });
                  },
        menu:
            open === undefined ? null : (
                <ContextMenu
                    data-testid="file-menu"
                    items={items(open.actions)}
                    onClose={() => setOpen(undefined)}
                    onSelect={(id) => {
                        setOpen(undefined);
                        // The clipboard write starts inside the choice that
                        // asked for it, so it keeps the press's permission.
                        const work =
                            id === IMAGE_COPY
                                ? open.actions.imageCopy
                                : id === TEXT_COPY
                                  ? open.actions.textCopy
                                  : id === SAVE
                                    ? open.actions.save
                                    : undefined;
                        void work?.().catch(() => undefined);
                    }}
                    x={open.x}
                    y={open.y}
                />
            ),
    };
}
