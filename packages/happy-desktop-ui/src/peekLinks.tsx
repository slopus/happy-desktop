import { createContext, useContext, useState, type MouseEvent, type ReactNode } from "react";
import {
    formatHappyFileUrl,
    formatHappyReferenceUrl,
    type HappyAgentFileLineRange,
    type HappyAgentFileLink,
    type HappyReference,
} from "happy-desktop-state";
import { commandModifier } from "./keyboardShortcut";
import { FILE_SAVE_MENU_ITEM } from "./FileMenu";
import { FileDownloadContext, LinkContextMenu } from "./LinkContextMenu";
import type { MenuItem } from "./Menu";
import { t } from "happy-desktop-i18n";

/**
 * Something a transcript shows that opens an artifact or document, a file, or
 * an agent's chat: a link in a message, an inline artifact card, a delegated
 * task's card, a file a tool row names. The one entry point the transcript
 * hands to its host, which decides where each opens.
 */
export type PeekLink =
    /** An artifact (an inline card names its version) or an agent, by its Happy reference. */
    | { readonly kind: "reference"; readonly reference: HappyReference }
    /** A file of the chat's own folder, at the lines it named. */
    | {
          readonly kind: "file";
          readonly path: string;
          readonly selection?: HappyAgentFileLineRange;
      }
    /** A file a `happy://` or `happy-file://` link names in another folder. */
    | { readonly kind: "fileLink"; readonly link: HappyAgentFileLink };

/** How the reader asked to open one: a peek, a tab in the side pane, or for good. */
export type PeekOpenHow = "peek" | "split" | "main";

/**
 * Where a host opens what its transcripts show. Absent, every such thing opens
 * as its own component always did.
 */
export interface PeekLinks {
    /**
     * Whether this host peeks at `link`, and whether it can put it in a side
     * pane and open it as main. Undefined leaves the link to open as it always did.
     */
    offer(link: PeekLink): { readonly split: boolean; readonly main: boolean } | undefined;
    open(link: PeekLink, how: PeekOpenHow): void;
}

export const PeekLinksContext = createContext<PeekLinks | undefined>(undefined);

/**
 * Whether a plain click on `link` peeks (Steve, 2026-12-31): an artifact and
 * an agent do. A file opens for real, and its menu offers no peek. Hosts read
 * this too and answer a "peek" at a file with a real open.
 */
export function peekByDefault(link: PeekLink): boolean {
    return link.kind === "reference";
}

const PEEK_MENU_PEEK = "peek";
const PEEK_MENU_SPLIT = "split";
const PEEK_MENU_MAIN = "main";
function commandClick(): string {
    const words = t().conversation.peekLinks;
    return commandModifier === "Meta" ? words.commandClick : words.ctrlClick;
}

/** What Copy link writes for a link, as the transcript wrote it. */
function peekLinkHref(link: PeekLink): string {
    if (link.kind === "reference") return formatHappyReferenceUrl(link.reference);
    if (link.kind === "fileLink") return formatHappyFileUrl(link.link);
    return link.path;
}

/**
 * The right-click menu's rows: Peek, Open in split, Open as main, each where
 * the host offers it. For what a click does not peek at there is no Peek row,
 * and the row a plain click stands for says so.
 */
function peekMenuItems(peeks: boolean, split: boolean, main: boolean): MenuItem[] {
    const words = t().conversation.peekLinks;
    return [
        ...(peeks
            ? [
                  {
                      kind: "item",
                      id: PEEK_MENU_PEEK,
                      label: words.peek,
                      icon: "eye",
                      detail: words.click,
                  } as const,
              ]
            : []),
        ...(split
            ? [
                  {
                      kind: "item",
                      id: PEEK_MENU_SPLIT,
                      label: words.openInSplit,
                      icon: "panel-expand",
                      detail: peeks ? commandClick() : words.click,
                  } as const,
              ]
            : []),
        ...(main
            ? [
                  {
                      kind: "item",
                      id: PEEK_MENU_MAIN,
                      label: words.openAsMain,
                      icon: "full-screen",
                      // No key: Cmd+O acts on an open peek, not on the link the menu is for.
                      ...(peeks || split ? {} : { detail: words.click }),
                  } as const,
              ]
            : []),
    ];
}

/** What a peekable control spreads on itself, and the menu it draws beside itself. */
export interface PeekLinkBinding {
    /** A plain click peeks; Cmd-click (Ctrl-click) puts it in the side pane where it can go. */
    readonly onClick: (event: MouseEvent) => void;
    readonly onContextMenu: (event: MouseEvent) => void;
    /** The open right-click menu, to be drawn beside the control. */
    readonly menu: ReactNode;
}

/**
 * Binds one transcript control to its host's peek. Undefined where the host
 * does not peek at it, which leaves the control as it was.
 */
export function usePeekLink(link: PeekLink | undefined): PeekLinkBinding | undefined {
    const peek = useContext(PeekLinksContext);
    const download = useContext(FileDownloadContext);
    // The menu's place while it is up: the control's alone.
    const [menuAt, setMenuAt] = useState<{ x: number; y: number }>();
    const offer = link === undefined ? undefined : peek?.offer(link);
    if (link === undefined || peek === undefined || offer === undefined) return undefined;
    // A file also saves, where the host can read it; anything else only opens.
    const save =
        download === undefined || link.kind === "reference"
            ? undefined
            : link.kind === "file"
              ? () => download.path(link.path)
              : () => download.link(link.link);
    const opens = peekMenuItems(peekByDefault(link), offer.split, offer.main);
    const items: MenuItem[] =
        save === undefined
            ? opens
            : [
                  ...opens,
                  ...(opens.length > 0 ? [{ kind: "separator" } as const] : []),
                  FILE_SAVE_MENU_ITEM,
              ];
    return {
        onClick: (event) => {
            event.preventDefault();
            event.stopPropagation();
            const modified = commandModifier === "Meta" ? event.metaKey : event.ctrlKey;
            peek.open(link, modified && offer.split ? "split" : "peek");
        },
        onContextMenu: (event) => {
            event.preventDefault();
            event.stopPropagation();
            setMenuAt({ x: event.clientX, y: event.clientY });
        },
        menu:
            menuAt === undefined ? null : (
                <LinkContextMenu
                    data-testid="peek-link-menu"
                    href={peekLinkHref(link)}
                    items={items}
                    onClose={() => setMenuAt(undefined)}
                    onSelect={(id) => {
                        setMenuAt(undefined);
                        if (id === FILE_SAVE_MENU_ITEM.id) {
                            save?.();
                            return;
                        }
                        peek.open(
                            link,
                            id === PEEK_MENU_SPLIT
                                ? "split"
                                : id === PEEK_MENU_MAIN
                                  ? "main"
                                  : "peek",
                        );
                    }}
                    x={menuAt.x}
                    y={menuAt.y}
                />
            ),
    };
}
