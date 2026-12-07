import { createContext, useContext, useState, type MouseEvent, type ReactNode } from "react";
import {
    formatHappyFileUrl,
    formatHappyReferenceUrl,
    type HappyAgentFileLineRange,
    type HappyAgentFileLink,
    type HappyReference,
} from "happy-desktop-state";
import { commandModifier } from "./keyboardShortcut";
import { LinkContextMenu } from "./LinkContextMenu";
import type { MenuItem } from "./Menu";
import { PEEK_MAIN_SHORTCUT } from "./PeekSheet";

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
     * pane. Undefined leaves the link to open as it always did.
     */
    offer(link: PeekLink): { readonly split: boolean } | undefined;
    open(link: PeekLink, how: PeekOpenHow): void;
}

export const PeekLinksContext = createContext<PeekLinks | undefined>(undefined);

const PEEK_MENU_PEEK = "peek";
const PEEK_MENU_SPLIT = "split";
const PEEK_MENU_MAIN = "main";
const COMMAND_CLICK = commandModifier === "Meta" ? "⌘-click" : "Ctrl-click";

/** What Copy link writes for a link, as the transcript wrote it. */
function peekLinkHref(link: PeekLink): string {
    if (link.kind === "reference") return formatHappyReferenceUrl(link.reference);
    if (link.kind === "fileLink") return formatHappyFileUrl(link.link);
    return link.path;
}

/** The right-click menu's rows: Peek, Open in split, Open as main. */
export function peekMenuItems(split: boolean): MenuItem[] {
    return [
        { kind: "item", id: PEEK_MENU_PEEK, label: "Peek", icon: "eye", detail: "Click" },
        ...(split
            ? [
                  {
                      kind: "item",
                      id: PEEK_MENU_SPLIT,
                      label: "Open in split",
                      icon: "panel-expand",
                      detail: COMMAND_CLICK,
                  } as const,
              ]
            : []),
        {
            kind: "item",
            id: PEEK_MENU_MAIN,
            label: "Open as main",
            icon: "full-screen",
            detail: PEEK_MAIN_SHORTCUT.caps,
        },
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
    // The menu's place while it is up: the control's alone.
    const [menuAt, setMenuAt] = useState<{ x: number; y: number }>();
    const offer = link === undefined ? undefined : peek?.offer(link);
    if (link === undefined || peek === undefined || offer === undefined) return undefined;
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
                    items={peekMenuItems(offer.split)}
                    onClose={() => setMenuAt(undefined)}
                    onSelect={(id) => {
                        setMenuAt(undefined);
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
