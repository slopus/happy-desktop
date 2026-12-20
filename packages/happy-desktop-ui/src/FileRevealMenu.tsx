import { t } from "happy-desktop-i18n";
import { useContext, useState, type MouseEvent, type ReactNode } from "react";
import { ContextMenu } from "./ContextMenu";
import { FILE_SAVE_MENU_ITEM } from "./FileMenu";
import { FileDownloadContext, FileRevealContext } from "./LinkContextMenu";

const REVEAL = "reveal";
const PATH_COPY = "path-copy";

/**
 * The context menu a file's name carries wherever it is drawn as a heading:
 * show it in Finder, save it, or copy its path. The path is relative to the
 * workspace the nearest `FileRevealContext` reveals into, or absolute. A
 * surface that already holds the file's bytes supplies `save`; otherwise the
 * nearest `FileDownloadContext` reads them. Without a host that can reveal or
 * save files the name has no menu of its own.
 */
export function useFileRevealMenu(
    path: string | undefined,
    save?: () => void,
): {
    readonly onContextMenu: ((event: MouseEvent<HTMLElement>) => void) | undefined;
    readonly menu: ReactNode;
} {
    const reveal = useContext(FileRevealContext);
    const download = useContext(FileDownloadContext);
    // Where the pointer asked for the menu, while it is up.
    const [menuAt, setMenuAt] = useState<{ x: number; y: number }>();
    if (path === undefined || path.trim().length === 0)
        return { onContextMenu: undefined, menu: null };
    const saveFile = save ?? (download && (() => download.path(path)));
    if (reveal === undefined && saveFile === undefined)
        return { onContextMenu: undefined, menu: null };
    return {
        onContextMenu: (event) => {
            event.preventDefault();
            event.stopPropagation();
            setMenuAt({ x: event.clientX, y: event.clientY });
        },
        menu:
            menuAt === undefined ? null : (
                <ContextMenu
                    data-testid="file-reveal-menu"
                    items={[
                        ...(reveal === undefined
                            ? []
                            : [
                                  {
                                      kind: "item",
                                      id: REVEAL,
                                      label: t().shell.fileView.showInFinder,
                                      icon: "folder-open",
                                  } as const,
                              ]),
                        ...(saveFile === undefined ? [] : [FILE_SAVE_MENU_ITEM]),
                        {
                            kind: "item",
                            id: PATH_COPY,
                            label: t().shell.fileView.copyPath,
                            icon: "copy",
                        },
                    ]}
                    onClose={() => setMenuAt(undefined)}
                    onSelect={(id) => {
                        setMenuAt(undefined);
                        if (id === REVEAL) reveal?.path(path);
                        else if (id === FILE_SAVE_MENU_ITEM.id) saveFile?.();
                        else if (id === PATH_COPY)
                            void navigator.clipboard.writeText(path).catch(() => undefined);
                    }}
                    x={menuAt.x}
                    y={menuAt.y}
                />
            ),
    };
}
