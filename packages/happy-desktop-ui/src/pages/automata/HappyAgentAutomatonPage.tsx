import type { HappyAgentAutomatonLogLine, HappyAgentAutomatonStatus } from "happy-desktop-state";
import { localClockTime } from "../../localTime";
import { ScrollArea } from "../../Scrollbar";
import type { CSSProperties, ReactNode } from "react";
import { Avatar, type AvatarProps } from "../../Avatar";
import { Button } from "../../Button";
import { InfiniteCanvas } from "../../InfiniteCanvas";
import {
    HappyAgentAutomatonCanvasLayer,
    type HappyAgentAutomatonCanvasLayerProps,
} from "./HappyAgentAutomatonCanvasLayer";
import {
    HappyAgentActivityCard,
    type HappyAgentActivityCardProps,
} from "../../HappyAgentActivityCard";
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
    /** Its log, oldest first: the plain lines its agent writes about what is happening. */
    readonly log: readonly HappyAgentAutomatonLogLine[];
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
    /**
     * The model it runs on, as a picker the host composes: one of its
     * settings, chosen here rather than in its chat.
     */
    model?: ReactNode;
    /** Why the last model change was refused, in the server's words. */
    modelError?: string;
    /** Opens its standing instructions in the settings editor bots use. */
    onInstructionsOpen?: () => void;
    /**
     * The open activities of its agent and its agent's subtasks, oldest
     * first, each drawn as the Activity page draws it.
     */
    activities: readonly (HappyAgentActivityCardProps & { readonly id: string })[];
    /** The widgets and arrows its agent placed on the canvas, around its card. */
    canvas?: HappyAgentAutomatonCanvasLayerProps;
    /** Whether the chat panel is open; it stays mounted while folded away. */
    chatOpen: boolean;
    onChatOpenChange: (open: boolean) => void;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

/**
 * HappyAgentAutomatonPage — one automaton: an endless dotted canvas with its
 * square card at the base, a character's: its face with its name beside it,
 * its model, where it stands, and its log, the plain lines its agent writes
 * about what is happening; under it its tree's open activities as their own
 * cards; and its chat in the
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
                {props.canvas ? <HappyAgentAutomatonCanvasLayer {...props.canvas} /> : null}
                <div
                    className="happy-automaton__base"
                    data-canvas-item=""
                    data-happy-desktop-ui="happy-automaton-base"
                >
                    <HappyAgentAutomatonStatusCard
                        className="happy-automaton__card"
                        lead={
                            <>
                                <div className="happy-automaton__identity">
                                    <Avatar
                                        {...automaton.face}
                                        initials={automaton.face.initials ?? ""}
                                        size="lg"
                                        type="agent"
                                    />
                                    <div className="happy-automaton__who">
                                        <span className="happy-automaton__name">
                                            {automaton.name}
                                        </span>
                                        <span className="happy-automaton__kind">{kind}</span>
                                    </div>
                                </div>
                                {props.model === undefined &&
                                props.onInstructionsOpen === undefined ? null : (
                                    <div
                                        className="happy-automaton__model"
                                        data-happy-desktop-ui="happy-automaton-model"
                                    >
                                        {props.model}
                                        {props.onInstructionsOpen === undefined ? null : (
                                            <Button
                                                data-happy-desktop-ui="happy-automaton-instructions"
                                                icon="doc"
                                                onClick={props.onInstructionsOpen}
                                                size="small"
                                                variant="ghost"
                                            >
                                                Instructions
                                            </Button>
                                        )}
                                    </div>
                                )}
                                {props.modelError === undefined ? null : (
                                    <span className="happy-automaton__model-error" role="alert">
                                        {props.modelError}
                                    </span>
                                )}
                            </>
                        }
                        foot={
                            automaton.log.length === 0 ? (
                                <p className="happy-automaton__log-empty">Nothing logged yet</p>
                            ) : (
                                // The scrollport runs bottom up, so it opens on the newest
                                // line and stays there as lines arrive, with no script.
                                <ScrollArea
                                    aria-label="Log"
                                    className="happy-automaton__log"
                                    data-happy-desktop-ui="happy-automaton-log"
                                    viewportClassName="happy-automaton__log-viewport"
                                >
                                    <ol className="happy-automaton__log-lines">
                                        {automaton.log.map((line) => (
                                            <li className="happy-automaton__log-line" key={line.id}>
                                                <time
                                                    className="happy-automaton__log-time"
                                                    dateTime={new Date(line.at).toISOString()}
                                                >
                                                    {localClockTime(line.at)}
                                                </time>
                                                <span className="happy-automaton__log-text">
                                                    {line.text}
                                                </span>
                                            </li>
                                        ))}
                                    </ol>
                                </ScrollArea>
                            )
                        }
                        now={props.now}
                        status={automaton.status}
                    />
                    {props.activities.length === 0 ? null : (
                        // Oldest first, so a new card arrives under the ones there and
                        // nothing above it moves.
                        <div
                            className="happy-automaton__activities"
                            data-happy-desktop-ui="happy-automaton-activities"
                        >
                            {props.activities.map(({ id, ...card }) => (
                                <HappyAgentActivityCard key={id} {...card} />
                            ))}
                        </div>
                    )}
                </div>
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
