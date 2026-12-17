import type { HappyAgentAutomatonStatus } from "happy-desktop-state";
import type { CSSProperties, ReactNode } from "react";
import { Avatar, type AvatarProps } from "../../Avatar";
import { InfiniteCanvas } from "../../InfiniteCanvas";
import { PanelHeader } from "../../PanelHeader";
import { TaskLayout } from "../../TaskLayout";
import { HappyAgentAutomatonStatusCard } from "./HappyAgentAutomatonStatusCard";

/** The chat panel's width as the canvas first gives it room, as a Surface's chat. */
const CHAT_PANEL_WIDTH = 420;
/** The window's band laid over the canvas's top, which the base stands clear of. */
const PANEL_HEADER_HEIGHT = 56;

/** An automaton as its canvas shows it. */
export interface HappyAgentAutomatonView {
    readonly name: string;
    readonly face: Pick<AvatarProps, "imageUrl" | "placeholderSeed"> & {
        readonly initials?: string;
    };
    readonly status: HappyAgentAutomatonStatus;
    /** How many subtasks its agent delegated to. */
    readonly subtasks: number;
    readonly archived: boolean;
}

export interface HappyAgentAutomatonPageProps {
    automaton: HappyAgentAutomatonView;
    /** The moment "Updated 2m ago" is told against. */
    now: number;
    /**
     * The chat beside the canvas: its root agent's ordinary conversation,
     * transcript and composer, filling the panel with no header of its own.
     */
    chat: ReactNode;
    /** Whether the chat panel is open; it stays mounted while folded away. */
    chatOpen: boolean;
    onChatOpenChange: (open: boolean) => void;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

/**
 * HappyAgentAutomatonPage — one automaton: an endless dotted canvas with its
 * square card at the base (its face, its name, and where it stands), and its chat in the
 * collapsible panel beside it. The canvas is otherwise empty on purpose; what
 * an automaton draws there is for later, and anyone can drag and zoom it. The chat is its agent's own conversation, which the app shows
 * with people's messages and its replies alone.
 *
 * The panel's show and hide control is the split's own, at the canvas's
 * trailing top corner, so opening and closing the chat moves nothing on the
 * canvas but its width. The chat has no header or close control of its own.
 */
export function HappyAgentAutomatonPage(props: HappyAgentAutomatonPageProps) {
    const { automaton } = props;
    const subtasks =
        automaton.subtasks === 0
            ? undefined
            : automaton.subtasks === 1
              ? "1 subtask"
              : `${String(automaton.subtasks)} subtasks`;
    // What it is, then whether it is archived and how many subtasks it has delegated to.
    const kind = ["Automaton", automaton.archived ? "Archived" : undefined, subtasks]
        .filter((part) => part !== undefined)
        .join(" · ");
    const canvas = (
        <div
            className="happy-automaton"
            data-happy-desktop-ui="happy-automaton"
            data-testid={props["data-testid"]}
        >
            <InfiniteCanvas className="happy-automaton__canvas" insetTop={PANEL_HEADER_HEIGHT}>
                <HappyAgentAutomatonStatusCard
                    className="happy-automaton__card"
                    lead={
                        <div className="happy-automaton__identity">
                            <Avatar
                                {...automaton.face}
                                initials={automaton.face.initials ?? ""}
                                size="lg"
                                type="agent"
                            />
                            <div className="happy-automaton__who">
                                <span className="happy-automaton__name">{automaton.name}</span>
                                <span className="happy-automaton__kind">{kind}</span>
                            </div>
                        </div>
                    }
                    now={props.now}
                    status={automaton.status}
                />
            </InfiniteCanvas>
            {/* The window's band, untitled and laid over the canvas: the dots run
                to the window's top edge, and the band stays the window's handle. */}
            <PanelHeader className="happy-automaton__header" />
        </div>
    );
    return (
        <TaskLayout
            className={["happy-automaton-layout", props.className].filter(Boolean).join(" ")}
            defaultSize={{ kind: "fixed", side: CHAT_PANEL_WIDTH }}
            main={canvas}
            onSideCollapsedChange={(collapsed) => props.onChatOpenChange(!collapsed)}
            side={
                <div className="happy-automaton-chat" data-happy-desktop-ui="happy-automaton-chat">
                    {props.chat}
                </div>
            }
            sideCollapsed={!props.chatOpen}
            {...(props.style ? { style: props.style } : {})}
        />
    );
}
